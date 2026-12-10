import type { Conditions } from '@/sim/scenario';
import type { CourseModule } from '../withCourse';

/**
 * Growing the design: the simplest version, where it breaks, how it's split
 * up, and one ride through the result. The simple version's parts start gr-.
 */

const simple = ['gr-share', 'gr-book'];
/** An ordinary evening on the simple design, with enough copies of the server that only the database struggles. */
const evening: Conditions = { only: simple, copies: { 'gr-server': 15 } };

export const growing: CourseModule = {
	parts: [
		{
			id: 'gr-server',
			name: 'App server',
			kind: 'service',
			layer: 'services',
			summary:
				'Does everything: takes locations, works out prices, finds drivers, saves trips. One copy handles about 2,000 requests a second.',
			why: 'It’s the simplest thing that works: one program, easy to build and change.',
			onFailure: 'Nothing works until it’s back.',
			scaling:
				'It keeps nothing between requests, so you can run as many copies as you like behind a load balancer.',
			capacityPerInstance: 2_000,
			instances: 1,
			latencyMs: 10,
		},
		{
			id: 'gr-db',
			name: 'Database',
			kind: 'database',
			layer: 'data',
			summary:
				'One database for everything: drivers, their locations, trips and payments. It can take about 5,000 writes a second.',
			why: 'One place for all the data keeps it simple and consistent.',
			onFailure: 'Everything stops: no locations, no bookings, no trips.',
			scaling:
				'A bigger machine helps, up to a point. After that, the data has to be split up.',
			capacityPerInstance: 5_000,
			instances: 1,
			latencyMs: 5,
		},
	],
	journeys: [
		{
			id: 'gr-share',
			name: 'Drivers share their location',
			description: 'Every working driver’s phone saves its location in the database.',
			rps: 25_000,
			hops: [
				{ from: 'driver-app', to: 'gr-server', label: 'Here I am' },
				{ from: 'gr-server', to: 'gr-db', label: 'Save the location', everyCopy: true },
			],
		},
		{
			id: 'gr-book',
			name: 'Book a ride',
			description:
				'The server asks the database for drivers near the rider, picks one, and saves the trip.',
			rps: 250,
			hops: [
				{ from: 'rider-app', to: 'gr-server', label: 'Book a ride' },
				{
					from: 'gr-server',
					to: 'gr-db',
					label: 'Find drivers nearby, and save the trip',
					work: 8,
				},
			],
		},
	],
	lessons: [
		{
			id: 'simplest',
			title: 'The simplest version, and where it breaks',
			summary:
				'One server and one database: fine for a small town, swamped by a country’s evening. Where it breaks tells us how to split it.',
			steps: [
				{
					title: 'One server, one database',
					show: ['rider-app', 'driver-app', 'gr-server', 'gr-db'],
					journey: 'gr-book',
					draw: ['gr-share'],
					set: { only: simple, traffic: 0.02 },
					facts: ['succeed', 'wait', { busy: 'gr-db' }],
					body: [
						'Most apps start like this. One **App server** does everything, and one **Database** keeps everything: drivers, where they are, trips and payments.',
						'Drivers’ phones save their location in the database. When a rider books, the server asks the database for drivers nearby, picks one, and saves the trip.',
						'In a small town, with 2,000 drivers, it works well. The database is barely busy, and every booking takes well under a tenth of a second.',
					],
					example: {
						says: 'The database’s drivers table.',
						data: {
							'D-48213': 'Arjun · free · 12.9352, 77.6245 · 21:02:11',
							'D-51177': 'Meera · on a trip · 12.9410, 77.6198 · 21:02:09',
							'D-30942': 'Sanjay · free · 12.9288, 77.6301 · 21:02:12',
						},
					},
				},
				{
					title: 'A busy evening, across the country',
					show: ['rider-app', 'driver-app', 'gr-server', 'gr-db'],
					journey: 'gr-book',
					draw: ['gr-share'],
					set: evening,
					copies: true,
					facts: [
						{ rate: 'gr-share', label: 'Locations saved a second' },
						{ busy: 'gr-db' },
						'succeed',
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now 100,000 drivers, each saving a location every four seconds: 25,000 writes a second.',
						'The server is easy to grow. It keeps nothing between requests, so 15 copies share the work. The database is the problem: it gets more than five times what it can take.',
						'About four bookings in five fail, because they wait behind a flood of location updates that will be out of date in four seconds anyway.',
					],
					see: ['stateless', 'overload', 'bottleneck'],
				},
				{
					title: 'A bigger database',
					show: ['rider-app', 'driver-app', 'gr-server', 'gr-db'],
					journey: 'gr-book',
					draw: ['gr-share'],
					set: { ...evening, bigger: { 'gr-db': 4 } },
					facts: [{ busy: 'gr-db' }, 'succeed'],
					tags: [{ text: 'Still breaks', tone: 'warn' }],
					body: [
						'So buy a database server four times as big. It helps, but it’s still not enough: about one booking in four still fails.',
						'There’s a limit to how big one machine gets. And on New Year’s Eve there are two and a half times as many drivers out. No single machine can keep up with that.',
					],
					see: ['up-or-out'],
				},
				{
					title: 'Where the load comes from',
					show: ['rider-app', 'gr-server', 'gr-db'],
					journey: 'gr-book',
					set: { only: ['gr-book'], copies: { 'gr-server': 15 } },
					facts: [{ busy: 'gr-db' }, 'succeed', 'wait'],
					body: [
						'Take the location updates away, and the same small database copes with every booking, with room to spare.',
						'So bookings aren’t the problem. More than nine tenths of the database’s work is saving locations, and each location matters for four seconds.',
						'Two very different kinds of data share one place: a flood of tiny writes that can be thrown away, and a trickle of precious ones that must never be lost.',
					],
					see: ['reading-or-writing'],
				},
				{
					title: 'Two kinds of data, two places',
					show: ['rider-app', 'driver-app', 'gr-server', 'gr-db'],
					journey: 'gr-book',
					draw: ['gr-share'],
					set: { ...evening, bigger: { 'gr-db': 4 } },
					body: [
						'The fix isn’t a bigger database. It’s not putting locations in the database at all.',
						'Locations go somewhere fast that keeps only the latest one for each driver, in memory. Trips go into a careful database, which now has far less to do.',
						'The next lesson splits the design up that way, and adds the few other parts a real system needs.',
					],
					compare: {
						title: 'The two kinds of data',
						rows: [
							[
								'Driver locations',
								'25,000 writes a second, each useful for four seconds, fine to lose. Needs speed, not safety.',
							],
							[
								'Trips',
								'250 a second, each kept for years, and each involves money. Needs safety, not raw speed.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the simple design, on an ordinary evening. Try more copies of the database: they don’t help, because each copy has to save every location. Then try a bigger one: how far can it go?',
				journey: 'gr-book',
				set: evening,
			},
		},
		{
			id: 'splitting-up',
			title: 'Splitting it up',
			summary:
				'Locations in memory, trips in a careful database, an event stream for everything else, and the front doors the apps come in through.',
			steps: [
				{
					title: 'Locations go into memory',
					show: [
						'driver-app',
						'load-balancer',
						'realtime-gateway',
						'location-service',
						'geo-index',
					],
					journey: 'share-location',
					current: [['location-service', 'geo-index']],
					copies: true,
					facts: ['rate', { busy: 'geo-index' }, 'wait'],
					body: [
						'Each driver’s phone keeps a connection open, and sends its location every four seconds. The **Location service** takes each one and writes it into the **Driver location index**.',
						'The index keeps only each driver’s latest place, in memory, overwriting the last one. It’s split over six servers, each holding part of the map, so 25,000 writes a second still leave it with plenty of room.',
						'If an index server restarts, it’s empty. That’s fine: within four seconds every driver has sent a new location, and it’s full again.',
					],
					see: ['caching', 'sharding'],
				},
				{
					title: 'Trips go into a careful database',
					show: [
						'rider-app',
						'load-balancer',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'trip-service',
						'trip-db',
					],
					journey: 'request-ride',
					current: [['trip-service', 'trip-db']],
					copies: true,
					facts: ['succeed', 'wait', { busy: 'trip-db' }],
					body: [
						'When Rohit books, **Dispatch** finds drivers in the index, and the **Trip service** saves the trip in the **Trip database**.',
						'The trip database only sees trips now: a few hundred writes a second, not tens of thousands. It can be careful: check every change, keep copies, and never lose a trip.',
						'Each part has one job. Dispatch matches, the trip service owns the trip, and each grows on its own.',
					],
					see: ['transactions', 'monolith-microservices'],
				},
				{
					title: 'Everything else reads the event stream',
					show: [
						'location-service',
						'trip-service',
						'event-stream',
						'surge-worker',
						'payment-service',
					],
					journey: 'request-ride',
					draw: ['share-location', 'end-trip'],
					current: [
						['trip-service', 'event-stream'],
						['location-service', 'event-stream'],
					],
					body: [
						'Lots of other work needs to know what happened: surge prices need the bookings and the free drivers, payments need the finished trips, and the record of every route needs every location.',
						'Instead of calling each of them, the location and trip services post what happened to the **Event stream**, and move on. The **Surge calculator** and the **Payment service** read it when they’re ready. Uber uses Kafka for this.',
						'Nobody waits for them, so if one is slow or broken, booking carries on. And adding a new reader, like fraud checks, changes nothing else.',
					],
					see: ['event-logs', 'pub-sub'],
				},
				{
					title: 'The front doors',
					show: [
						'rider-app',
						'driver-app',
						'load-balancer',
						'api-gateway',
						'realtime-gateway',
					],
					journey: 'request-ride',
					draw: ['share-location', 'track-driver'],
					copies: true,
					facts: [{ busy: 'api-gateway' }, { busy: 'realtime-gateway' }],
					body: [
						'Every request from the apps first reaches the **Load balancer**, which passes it to a copy of a gateway that isn’t busy.',
						'There are two gateways, for two kinds of traffic. The **API gateway** takes short requests, like “what will it cost?” or “book a ride”: it checks who’s asking, limits anyone sending too many, and sends each to the right service.',
						'The **Real-time gateway** keeps a connection open to every phone, for the steady flow of locations and map updates in both directions. Holding hundreds of thousands of open connections is a different job from answering short requests, so it gets its own servers.',
					],
					see: ['load-balancing', 'real-time', 'rate-limiting'],
				},
				{
					title: 'The whole design',
					show: [
						'rider-app',
						'driver-app',
						'load-balancer',
						'api-gateway',
						'realtime-gateway',
						'location-service',
						'pricing-service',
						'dispatch-service',
						'eta-service',
						'trip-service',
						'payment-service',
						'event-stream',
						'surge-worker',
						'notification-service',
						'geo-index',
						'surge-cache',
						'trip-db',
						'trip-history',
						'payment-provider',
						'push-provider',
					],
					journey: 'request-ride',
					draw: [
						'share-location',
						'check-price',
						'track-driver',
						'end-trip',
						'see-trips',
						'cancel-ride',
					],
					copies: true,
					facts: [
						'succeed',
						'wait',
						{ rate: 'share-location', label: 'Locations a second' },
					],
					body: [
						'Here’s the whole design on an ordinary evening. Every journey works, and nothing is overloaded.',
						'A few more parts appear: the **Pricing service** and **Surge cache** for prices, the **ETA service** for arrival times by road, the **Trip history** for past trips, and the **Notification service**, which sends messages through Apple and Google.',
						'The lessons after the next one open up the hard problems inside it, one at a time.',
					],
					compare: {
						title: 'Each part, in a line',
						rows: [
							['Load balancer, API gateway, Real-time gateway', 'The front doors.'],
							[
								'Location service, Driver location index',
								'Where every driver is, now.',
							],
							['Dispatch, ETA service', 'Who gets each ride.'],
							[
								'Pricing service, Surge cache, Surge calculator',
								'What each ride costs.',
							],
							[
								'Trip service, Trip database, Trip history',
								'Every trip, safely kept.',
							],
							['Event stream', 'What happened, for everything that needs to know.'],
							[
								'Payment service, Notification service',
								'Money and messages, in the background.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on this design, on an ordinary evening. Follow each journey to see which parts it uses.',
				journey: 'request-ride',
				set: { autoscale: true },
			},
		},
		{
			id: 'one-ride',
			title: 'Follow one ride, from tap to drop-off',
			summary:
				'Rohit checks a price, books, and watches Arjun arrive; the trip ends and the money moves later. Every call, and where the time goes.',
			steps: [
				{
					title: 'Rohit checks the price',
					show: [
						'rider-app',
						'load-balancer',
						'api-gateway',
						'pricing-service',
						'surge-cache',
						'eta-service',
					],
					journey: 'check-price',
					current: [['pricing-service', 'surge-cache']],
					facts: ['wait', 'rate'],
					body: [
						'It’s 9:02 pm in Bengaluru. Rohit types where he’s going: from Koramangala to Indiranagar.',
						'The **Pricing service** works out the fare from the distance and the time. It reads how busy the area is from the **Surge cache**, where prices for every area are kept ready, and asks the **ETA service** how long the trip takes by road.',
						'He sees ₹212 almost at once. The price is promised for a few minutes, so it can’t change while he decides.',
					],
					example: {
						says: 'What comes back.',
						data: {
							fare: '₹212',
							surge: '1.2×, Koramangala is busy',
							'price good until': '21:07',
							'quote id': 'Q-7731',
						},
					},
				},
				{
					title: 'He taps Book',
					show: ['rider-app', 'load-balancer', 'api-gateway', 'dispatch-service'],
					journey: 'request-ride',
					current: [['api-gateway', 'dispatch-service']],
					body: [
						'The **Rider app** sends the booking, with the quote it was given. The **Load balancer** passes it to an **API gateway**, which checks that Rohit is signed in and sends it to **Dispatch**.',
						'From here, Rohit waits. Everything until he sees “Finding your driver” has to be quick.',
					],
					example: {
						says: 'What the app sends.',
						data: {
							rider: 'Rohit',
							pickup: 'Koramangala 5th Block',
							drop: '100 Feet Road, Indiranagar',
							'quote id': 'Q-7731',
							'request id': 'R-90311',
						},
					},
				},
				{
					title: 'Dispatch looks nearby',
					show: ['api-gateway', 'dispatch-service', 'geo-index', 'eta-service'],
					journey: 'request-ride',
					current: [
						['dispatch-service', 'geo-index'],
						['dispatch-service', 'eta-service'],
					],
					tags: [{ text: 'Rohit waits for this', tone: 'wait' }],
					body: [
						'**Dispatch** asks the **Driver location index** for free drivers in the map cells around Rohit, and gets a handful back.',
						'The closest in a straight line isn’t always the quickest: a river or a one-way street can be in the way. So it asks the **ETA service** how long each of the best five would take by road, all five in one go, and ranks them.',
						'Asking for arrival times is the slowest part of the whole booking. But it’s optional: if the ETA service is slow or down, Dispatch ranks by straight-line distance instead.',
					],
					example: {
						says: 'Five drivers, by road.',
						data: {
							'Arjun, 0.9 km': '3 min',
							'Sanjay, 0.7 km': '6 min, across the main road',
							'Priya, 1.4 km': '5 min',
							'Kiran, 1.6 km': '6 min',
							'Farhan, 2.1 km': '8 min',
						},
					},
				},
				{
					title: 'Arjun gets the offer',
					show: ['dispatch-service', 'realtime-gateway', 'driver-app'],
					journey: 'request-ride',
					current: [['dispatch-service', 'realtime-gateway']],
					body: [
						'**Dispatch** offers the ride to Arjun, the quickest, through the **Real-time gateway**, which already has a connection open to his phone. The offer appears at once.',
						'Arjun has 15 seconds to accept. If he declines, or doesn’t answer, the offer goes to the next driver. On average, it takes about one and a half offers to find someone.',
						'While the offer is out, Arjun is held for this ride, so nobody else can offer him one. How that hold works is a lesson of its own.',
					],
				},
				{
					title: 'The trip is saved',
					show: [
						'dispatch-service',
						'trip-service',
						'trip-db',
						'event-stream',
						'surge-worker',
					],
					journey: 'request-ride',
					current: [
						['dispatch-service', 'trip-service'],
						['trip-service', 'trip-db'],
					],
					body: [
						'Arjun accepts. **Dispatch** asks the **Trip service** to create the trip, and it saves it in the **Trip database**: Rohit, Arjun, the pickup, the drop-off, the quoted fare, and its stage, “driver on the way”.',
						'Then the trip service posts “driver assigned” to the **Event stream** and answers. The **Surge calculator** will count this booking for Koramangala, but nobody waits for that.',
						'Rohit’s app shows Arjun’s name, his car and “3 min”.',
					],
					example: {
						says: 'The new trip.',
						data: {
							trip: 'T-88412',
							rider: 'Rohit',
							driver: 'Arjun (D-48213)',
							stage: 'driver on the way',
							fare: '₹212, quoted',
						},
					},
				},
				{
					title: 'Rohit watches the car come',
					show: [
						'rider-app',
						'load-balancer',
						'realtime-gateway',
						'trip-service',
						'geo-index',
						'eta-service',
						'notification-service',
						'push-provider',
					],
					journey: 'track-driver',
					current: [['realtime-gateway', 'geo-index']],
					facts: ['rate', 'wait'],
					body: [
						'Now Rohit’s app keeps its connection open. Every four seconds, as Arjun’s phone reports in, the **Real-time gateway** reads his latest place from the **Driver location index** and sends it down. The app glides the car smoothly between updates.',
						'From time to time it checks with the **Trip service** which driver is on Rohit’s trip, and asks the **ETA service** for a fresh arrival time. When Arjun is outside, the **Notification service** sends “Your driver has arrived” through Apple’s or Google’s push service, in case Rohit’s app is closed.',
						'Six thousand of these a second, all evening: far more than bookings.',
					],
				},
				{
					title: 'The trip ends, and the money moves later',
					show: [
						'driver-app',
						'load-balancer',
						'api-gateway',
						'trip-service',
						'trip-db',
						'event-stream',
						'payment-service',
						'payment-provider',
						'trip-history',
					],
					journey: 'end-trip',
					current: [['trip-service', 'trip-db']],
					facts: ['wait', 'background'],
					body: [
						'At Indiranagar, Arjun taps End trip. The **Trip service** saves the final fare and the stage “completed”, and answers at once.',
						'Charging Rohit happens in the background. The trip service posts “trip completed” to the **Event stream**, and the **Payment service** charges his card through the **Payment provider** a moment later. If that’s slow or down, the trip still ends; the charge just waits.',
						'The trip is also copied to the **Trip history**, where Rohit’s past trips are read from later.',
					],
					see: ['message-queues'],
				},
				{
					title: 'Where the time goes',
					show: [
						'rider-app',
						'load-balancer',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'eta-service',
						'realtime-gateway',
						'trip-service',
						'trip-db',
						'event-stream',
						'surge-worker',
					],
					journey: 'request-ride',
					timeline: true,
					facts: ['wait'],
					body: [
						'From Book to “Finding your driver”, Rohit waits about a fifth of a second. The arrival times are the biggest share: five questions to the ETA service, sent together, so he waits for one answer, not five.',
						'Arjun’s 15 seconds to accept aren’t counted here: the app shows a moving search screen while it waits.',
						'The dashed calls happen in the background, and add nothing to the wait.',
					],
					see: ['latency'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following this booking. Take the ETA service down and watch the wait: rides still work, just ranked by distance.',
				journey: 'request-ride',
				set: { autoscale: true },
			},
		},
	],
};
