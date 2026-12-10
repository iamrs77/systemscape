import type { CourseModule } from '../withCourse';
import { friday } from './shared';

/**
 * The hard problems, part two: keeping it correct. One ride per driver,
 * where each kind of data lives, surge prices, and charging exactly once.
 * These lessons use the design's own parts.
 */

const matching = [
	'rider-app',
	'api-gateway',
	'dispatch-service',
	'geo-index',
	'realtime-gateway',
	'trip-service',
	'trip-db',
];
const data = [
	'location-service',
	'pricing-service',
	'trip-service',
	'geo-index',
	'surge-cache',
	'trip-db',
	'trip-history',
	'event-stream',
];
const surge = [
	'rider-app',
	'location-service',
	'pricing-service',
	'trip-service',
	'event-stream',
	'surge-worker',
	'surge-cache',
];
const paying = [
	'driver-app',
	'api-gateway',
	'trip-service',
	'trip-db',
	'event-stream',
	'payment-service',
	'payment-provider',
];
/** A Friday night, with the payment company only able to take two fifths of its usual charges. */
const strugglingProvider = { ...friday, bigger: { 'payment-provider': 0.4 } };

export const correct: CourseModule = {
	lessons: [
		{
			id: 'one-driver-one-ride',
			title: 'Never two rides for one driver',
			summary:
				'Two riders, one driver, the same millisecond. Locks, changing it only if it’s still free, one owner per driver, offers that run out, and a trip as a set of stages.',
			steps: [
				{
					title: 'The race',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'realtime-gateway',
					],
					journey: 'request-ride',
					copies: true,
					current: [['dispatch-service', 'geo-index']],
					body: [
						'Rohit and Neha book a second apart, a few streets from each other. Their bookings land on two different copies of **Dispatch**.',
						'Both copies ask the index for free drivers nearby, and both get Arjun. Both decide he’s the best, and both offer him a ride. Arjun’s phone shows two offers, or worse, he accepts one while the other rider is told he’s coming.',
						'Each copy read “Arjun is free” before the other wrote “Arjun is taken”. This is a race, and with 250 bookings a second and many copies, it happens all the time.',
					],
					example: {
						says: 'Two copies, two milliseconds apart.',
						data: {
							'11.400 s': 'copy 1, for Rohit: Arjun is free',
							'11.402 s': 'copy 2, for Neha: Arjun is free',
							'11.410 s': 'copy 1 offers Arjun Rohit’s ride',
							'11.411 s': 'copy 2 offers Arjun Neha’s ride',
						},
					},
					see: ['transactions'],
				},
				{
					title: 'Lock the driver first',
					show: matching,
					journey: 'request-ride',
					current: [['trip-service', 'trip-db']],
					body: [
						'One fix: before offering, take a lock on Arjun’s record in the database. Anyone else who wants him waits until the lock is let go, then sees he’s taken.',
						'It’s safe, but the question is how long the lock is held. Held while the offer waits for Arjun, up to 15 seconds, every other booking that wants him waits too. And if a Dispatch copy crashes holding a lock, Arjun is stuck until the database gives up on it.',
						'Locks are fine when they’re held for a moment. Here, they’d be held for as long as a person takes to decide.',
					],
					see: ['isolation'],
				},
				{
					title: 'Change it only if it’s still free',
					show: matching,
					journey: 'request-ride',
					current: [
						['dispatch-service', 'trip-service'],
						['trip-service', 'trip-db'],
					],
					facts: [{ busy: 'trip-db' }, 'wait'],
					body: [
						'Better: don’t hold anything. Make the change in one step that checks as it writes: “mark Arjun as offered, but only if he’s still free”.',
						'The database does the check and the change together, so only one of the two can win. The winner offers the ride. The loser is told “0 rows changed”, and moves on to the next driver. Nobody waits more than a moment.',
						'Often the check is a version number: “change it only if it’s still version 7”. And the “free” in the location index is only a hint for finding drivers: this check in the database is what decides.',
						'This is optimistic locking, or compare-and-set: assume nobody else is changing it, and check at the last moment.',
					],
					example: {
						says: 'Both copies try, at once.',
						data: {
							'copy 1': 'set Arjun offered, if free → 1 row changed: it’s Rohit’s',
							'copy 2':
								'set Arjun offered, if free → 0 rows changed: try Priya’s next driver',
						},
					},
					see: ['transactions', 'isolation'],
				},
				{
					title: 'One owner for each driver',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'realtime-gateway',
						'driver-app',
					],
					journey: 'request-ride',
					copies: true,
					body: [
						'Another way: make sure only one copy of **Dispatch** ever decides about Arjun. Hash his id to pick his owner, the way a shard key picks a shard. Every offer for Arjun goes through that one copy, which handles them one at a time, in memory. With batched matching, his owner is simply the copy that owns his area.',
						'In 2015, Uber did this kind of splitting with Ringpop: a ring of hashes that its servers agreed on by gossiping with each other.',
						'The hard part is change. When an owner crashes, its drivers move to another copy, and for a moment two copies may both think they own Arjun. So the database check from the last step still guards the final write.',
					],
					see: ['consistent-hashing'],
				},
				{
					title: 'Offers that run out',
					show: [
						'dispatch-service',
						'realtime-gateway',
						'driver-app',
						'trip-service',
						'trip-db',
					],
					journey: 'request-ride',
					current: [['dispatch-service', 'realtime-gateway']],
					body: [
						'An offer holds Arjun while he decides. But the hold must end even if nobody ends it: if Arjun’s phone dies, or the Dispatch copy that made the offer crashes.',
						'So the hold carries a time limit. Arjun is “offered, until 21:02:26”. After that, he’s free again, without anyone having to notice the problem.',
						'A hold that runs out by itself is called a lease. It turns “someone forgot to let go” from a stuck driver into a 15-second delay.',
					],
					example: {
						says: 'Arjun’s record, while the offer is out.',
						data: {
							driver: 'Arjun (D-48213)',
							state: 'offered',
							'for booking': 'R-90311',
							'held until': '21:02:26',
						},
					},
				},
				{
					title: 'A trip moves through stages',
					show: [
						'dispatch-service',
						'trip-service',
						'trip-db',
						'driver-app',
						'rider-app',
					],
					journey: 'request-ride',
					current: [['trip-service', 'trip-db']],
					body: [
						'A trip is created when a driver accepts, and moves through a set of stages with only some moves allowed between them: driver on the way, arrived, on the trip, completed, or cancelled. That’s a state machine. Uber models both a trip and a driver’s working session this way.',
						'Every move is written the same careful way: “move T-88412 to on the trip, only if it’s at arrived”. So two things happening at once, say Rohit cancelling as Arjun starts the trip, can’t both win.',
						'The rules also say who may make each move: only the driver starts a trip, and a completed trip can’t be cancelled.',
					],
					example: {
						says: 'Allowed moves.',
						data: {
							'driver on the way': '→ arrived, or cancelled',
							arrived: '→ on the trip, or cancelled',
							'on the trip': '→ completed',
							completed: '→ nothing',
						},
					},
				},
				{
					title: 'When someone cancels',
					show: [
						'rider-app',
						'api-gateway',
						'trip-service',
						'trip-db',
						'event-stream',
						'dispatch-service',
						'notification-service',
					],
					journey: 'cancel-ride',
					current: [['trip-service', 'trip-db']],
					facts: ['rate', 'wait'],
					body: [
						'Rohit cancels while Arjun is on the way. The **Trip service** moves the trip to cancelled, with the same check as every move: only if it isn’t already on the trip. Then it posts “cancelled” to the **Event stream**, so **Dispatch** frees Arjun and the **Notification service** tells him.',
						'Tapping Cancel twice must not do anything twice. The request carries an id, so a repeat gets the first answer back, the same idea as the booking’s request id.',
						'If Arjun cancels instead, the trip goes back to Dispatch, which offers it to the next driver, and Rohit keeps his place. A rider shouldn’t start again because a driver changed their mind.',
					],
					example: {
						says: 'Two cancels, a second apart.',
						data: {
							'first tap': 'cancel T-88412, request C-5531 → cancelled',
							'second tap':
								'cancel T-88412, request C-5531 → already cancelled: same answer',
						},
					},
				},
				{
					title: 'Why Uber moved trips to Spanner',
					show: matching,
					journey: 'request-ride',
					copies: true,
					facts: ['wait', { busy: 'trip-db' }],
					body: [
						'Uber’s first trip system spread trips over its servers with Ringpop and kept them in Cassandra. It was fast, but only roughly consistent: mismatches between a trip and its driver were found and fixed afterwards.',
						'Its newer platform for trips, which Uber calls its Fulfillment Platform, keeps trips and drivers in Google Cloud Spanner, a database that keeps copies in several places agreeing on every change. “Arjun is taken” and “trip T-88412 exists” are written together, or not at all, even across regions.',
						'The price is a few milliseconds more per write, while the copies agree. For something that involves money and people waiting on a street corner, that’s worth paying.',
					],
					compare: {
						title: 'Ways to give each driver one ride',
						rows: [
							[
								'A lock',
								'Simple and safe, if held for a moment. Not while a person decides.',
							],
							[
								'Change it only if it’s still free',
								'No waiting; the loser tries the next driver. The usual first choice.',
							],
							[
								'One owner per driver',
								'No race inside one copy, but ownership moves when copies change. Keep the database check too.',
							],
							[
								'A hold that runs out',
								'Frees drivers by itself when something crashes. Use with any of the others.',
							],
						],
					},
					see: ['consensus', 'consistency', 'sagas'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following a booking. Take the Trip database down: everything that needs it to be exactly right stops, and the rest carries on.',
				journey: 'request-ride',
				set: { autoscale: true },
			},
		},
		{
			id: 'stored-where',
			title: 'What’s stored where',
			summary:
				'Live locations, prices, trips, past trips and everything that happened each go somewhere different. How to split the trips across servers, and reading from a copy that’s a moment behind.',
			steps: [
				{
					title: 'Each kind of data, in its own place',
					show: data,
					journey: 'request-ride',
					draw: ['share-location', 'check-price', 'see-trips'],
					copies: true,
					body: [
						'There’s no one database here. Each kind of data is kept somewhere that suits how it’s written, how it’s read, and how bad it is to lose it.',
						'The rule of thumb: start from the questions the app asks, and how often, then pick the store that answers them cheaply.',
					],
					compare: {
						title: 'Each kind of data, and where it lives',
						rows: [
							[
								'Where drivers are now',
								'Driver location index: in memory, overwritten constantly. Losing it costs four seconds.',
							],
							[
								'Each area’s price',
								'Surge cache: in memory, worked out again every few seconds.',
							],
							[
								'Trips and drivers’ stages',
								'Trip database: every change checked, copies that agree. Never lost.',
							],
							[
								'Past trips',
								'Trip history: finished trips, copied a moment later and kept by rider, for reading lists.',
							],
							[
								'Everything that happened',
								'Event stream: kept for days, read by many, then saved to cheap storage.',
							],
						],
					},
					see: ['nosql-kinds', 'tables-or-documents'],
				},
				{
					title: 'Splitting the trips across servers',
					show: ['trip-service', 'trip-db', 'trip-history'],
					journey: 'request-ride',
					draw: ['see-trips', 'end-trip'],
					copies: true,
					facts: [
						{ busy: 'trip-db' },
						{
							label: 'Trip database shards',
							value: '3',
							hint: 'each holds about a third of the trips',
						},
					],
					body: [
						'After a few years, four terabytes a year is more than one server should hold, and every change of stage is a write too. So trips are split over several servers: shards. What decides a trip’s shard is the shard key, and each choice makes some questions cheap and others costly.',
						'Spanner, which Uber uses, splits a table into ranges of keys by itself and moves them as they grow. But you still choose the key, and a key that puts all of tonight’s new trips next to each other makes one server do all the writing.',
					],
					compare: {
						title: 'Shard key for trips',
						rows: [
							[
								'Trip id (random)',
								'Spreads evenly. But “my past trips” has to ask every shard.',
							],
							[
								'Rider',
								'“My trips” is one shard. A driver’s trips are scattered, and a very busy rider can’t be split.',
							],
							[
								'City',
								'Most trips stay on one shard. But Mumbai on New Year’s Eve is one very hot shard.',
							],
							[
								'Time',
								'Easy to drop old data. But every new trip lands on the newest shard.',
							],
						],
					},
					see: ['sharding', 'shard-queries'],
				},
				{
					title: 'Past trips come from a copy',
					show: ['rider-app', 'api-gateway', 'trip-service', 'trip-db', 'trip-history'],
					journey: 'see-trips',
					draw: ['end-trip'],
					current: [['trip-service', 'trip-history']],
					facts: ['wait', { busy: 'trip-history' }],
					body: [
						'“My past trips” is a different question from “what stage is this trip at?”. So when a trip ends, it’s copied to the **Trip history**, which keeps each rider’s trips together, newest first.',
						'One store is shaped for writing trips safely; the other for reading a rider’s list quickly. Opening past trips never touches the trip database, so a rider scrolling back through a year can’t slow down a booking.',
					],
					see: ['read-copies'],
				},
				{
					title: 'When the copy is a moment behind',
					show: ['rider-app', 'api-gateway', 'trip-service', 'trip-db', 'trip-history'],
					journey: 'see-trips',
					draw: ['end-trip'],
					body: [
						'Copying takes a moment. Rohit gets out at Indiranagar and opens past trips straight away: the copy hasn’t caught up, and the trip he just took isn’t there. It looks like it was lost.',
						'The fix is cheap: the app already knows about the trip it just finished, so it shows that one itself, on top of the list. Rohit always sees his own latest change; everyone else can be a second behind.',
						'This is called reading your own writes, and it’s usually all that a copy a moment behind needs.',
					],
					example: {
						says: 'Rohit’s list, a second after the trip.',
						data: {
							'from the app': 'T-88412, Koramangala → Indiranagar, ₹212, just now',
							'from the copy': 'T-87104, yesterday · T-86990, Monday · …',
						},
					},
					see: ['replication', 'consistency'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following past trips. Take the Trip history down: past trips stop, and bookings don’t notice.',
				journey: 'see-trips',
				set: { autoscale: true },
			},
		},
		{
			id: 'surge',
			title: 'Surge pricing',
			summary:
				'Why prices go up, why each small area gets its own, how they’re counted from the event stream, and why booking never waits for them.',
			steps: [
				{
					title: 'Not enough cars',
					show: surge,
					journey: 'check-price',
					body: [
						'When it rains, more people want rides than there are drivers nearby. Without a change, riders wait longer and longer, and many get no ride at all.',
						'Surge pricing raises the price in that area for a while. Some riders decide to wait or walk, and drivers nearby head there, because it pays more. Within minutes, riders and drivers are closer to even.',
						'Uber’s own page says its prices follow how many drivers are free and how many people want rides, area by area, and change often.',
					],
				},
				{
					title: 'Each area gets its own price',
					show: surge,
					journey: 'check-price',
					body: [
						'One price for a whole city would be wrong almost everywhere: the rain is over Koramangala, not Whitefield.',
						'So the map is cut into small areas, and each gets its own number. Uber measures supply and demand per H3 hexagon, the cells from the lesson on finding drivers.',
						'Small areas react to local rushes, like a concert ending. But too small, and a handful of bookings swings the price up and down, so each area’s count is blended with its neighbours’.',
					],
					example: {
						says: 'Three areas, at 9:02 pm.',
						data: {
							Koramangala: '143 requests, 38 free drivers: 1.2×',
							Indiranagar: '61 requests, 47 free drivers: 1.1×',
							Whitefield: '22 requests, 40 free drivers: 1.0×',
						},
					},
				},
				{
					title: 'Counting, all the time',
					show: surge,
					journey: 'share-location',
					draw: ['request-ride'],
					current: [
						['event-stream', 'surge-worker'],
						['surge-worker', 'surge-cache'],
					],
					facts: [
						{ rate: 'share-location', label: 'Location events read a second' },
						{ busy: 'surge-worker' },
					],
					body: [
						'The **Surge calculator** reads the **Event stream**: every location update says whether a driver is free and where, and every booking says where a rider wants to be picked up. It counts price checks too: once prices rise, fewer people book, so bookings alone would hide how many still want a ride.',
						'It keeps a running count for each area over the last few minutes, a sliding window, and every few seconds saves each area’s price to the **Surge cache**.',
						'This is stream processing: answers kept up to date as events arrive, instead of worked out from scratch. Uber runs surge pricing as a Flink job reading Kafka, in more than one region at once.',
					],
					see: ['batch-stream', 'event-logs'],
				},
				{
					title: 'Reading a price is quick',
					show: [
						'rider-app',
						'api-gateway',
						'pricing-service',
						'surge-cache',
						'eta-service',
					],
					journey: 'check-price',
					current: [['pricing-service', 'surge-cache']],
					facts: ['wait', { busy: 'surge-cache' }],
					body: [
						'When Rohit checks a price, the **Pricing service** reads his area’s number from the **Surge cache**, in memory, in about a millisecond. All the counting was done before he asked. Most of the 108 ms Rohit waits is the **ETA service** timing the route.',
						'That’s the point of working it out ahead: 1,500 price checks a second each read one number, instead of each one counting bookings and drivers.',
					],
					see: ['caching'],
				},
				{
					title: 'Working it out on every request',
					show: [
						'rider-app',
						'api-gateway',
						'pricing-service',
						'surge-cache',
						'dispatch-service',
						'trip-service',
						'trip-db',
					],
					journey: 'check-price',
					draw: ['request-ride'],
					set: { ...friday, down: ['surge-cache'] },
					facts: [
						{ busy: 'trip-db' },
						'succeed',
						{ succeed: 'request-ride', label: 'Bookings that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'What if prices were worked out when asked? Here the surge cache is empty, on a Friday night, so every price check counts recent bookings itself, from the **Trip database**.',
						'The trip database can’t take it. More than half the price checks fail, and one booking in six fails too, because bookings need the same database. A quick read has dragged down the most important part.',
						'Keep heavy reading away from the trip database. If the cache is ever empty, fall back to the last known prices, or to no surge, rather than counting live.',
					],
					see: ['cache-writes'],
				},
				{
					title: 'When the counting stops',
					show: surge,
					journey: 'request-ride',
					draw: ['share-location', 'check-price'],
					set: { down: ['surge-worker'] },
					facts: ['succeed', { backlog: 'surge-worker' }],
					body: [
						'Say the **Surge calculator** stops. Nobody is waiting for it, so bookings and price checks carry on. Prices just stay where they were, and if it stays stopped for long, they should fall back to normal rather than stay high.',
						'The events it hasn’t read wait in the stream. When it starts again, it picks up where it stopped, catches up, and prices move again.',
						'A frozen price for a few minutes is a small problem. A booking that waits for prices to be counted would be a big one. That’s why surge is in the background.',
					],
					compare: {
						title: 'Ways to work out prices',
						rows: [
							[
								'On every request',
								'Always fresh, but heavy on the database, and slow. Breaks under load.',
							],
							['A batch every 15 minutes', 'Cheap, but too slow for a sudden rush.'],
							[
								'A stream, all the time',
								'Fresh within seconds, and reading is one number. More to run.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens with the surge calculator stopped. Bring it back, then take the Surge cache down on a busy night and see what it drags down with it.',
				journey: 'request-ride',
				set: { down: ['surge-worker'], autoscale: true },
			},
		},
		{
			id: 'charging',
			title: 'Charging exactly once',
			summary:
				'Paying after the ride, in the background. A lost answer, a second charge, and the key that prevents it. A ledger where every rupee is written down twice, and retries that make things worse.',
			steps: [
				{
					title: 'Pay after the ride, in the background',
					show: paying,
					journey: 'end-trip',
					current: [
						['trip-service', 'event-stream'],
						['event-stream', 'payment-service'],
					],
					facts: ['wait', 'background'],
					body: [
						'When Arjun ends the trip, the **Trip service** saves it and answers straight away. Charging Rohit happens a moment later: the **Payment service** reads “trip completed” from the **Event stream**, and charges his card through the **Payment provider**.',
						'Why not charge right then? The payment company takes a quarter of a second and is sometimes down, and Arjun shouldn’t stand there waiting. The fare can change at the end too: tolls, a longer route.',
						'The fare itself is worked out on the server, from the route the driver’s phone recorded, matched to the roads: never from a number the app sends, because phones can be made to lie about where they are.',
						'Many apps also put a hold on the card when you book, to be sure the money is there, and take it after the trip.',
					],
					compare: {
						title: 'When to charge',
						rows: [
							[
								'During the trip-end call',
								'Simple, but the driver waits for the payment company, and its outages stop trips ending.',
							],
							[
								'After, in the background',
								'Trips end at once; charges are retried until they work. Needs keys, so nobody pays twice.',
							],
							[
								'A hold at booking, charge after',
								'Checks the money is there before the ride. Many apps that take cards do this.',
							],
						],
					},
					see: ['message-queues'],
				},
				{
					title: 'When the answer gets lost',
					show: ['payment-service', 'payment-provider'],
					journey: 'end-trip',
					current: [['payment-service', 'payment-provider']],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'The Payment service asks the provider to take ₹212. The provider takes it, but its answer never arrives: the network drops it, or it’s too slow and the call times out.',
						'The payment service can’t tell “it failed” from “it worked, but I didn’t hear”. If it tries again, Rohit may pay twice. If it doesn’t, Rohit may not pay at all.',
						'Any call over a network can end this way, and money is where it hurts most.',
					],
					example: {
						says: 'A retry without a key.',
						data: {
							'21:31:02.000': 'charge ₹212 to Rohit’s card',
							'21:31:02.240': 'provider takes ₹212 (answer lost)',
							'21:31:04.000': 'timed out: try again',
							'21:31:04.260': 'provider takes ₹212 again',
						},
					},
					see: ['timeouts-retries'],
				},
				{
					title: 'One key for each charge',
					show: ['payment-service', 'payment-provider'],
					journey: 'end-trip',
					current: [['payment-service', 'payment-provider']],
					body: [
						'The fix is to name each charge. Every request carries an idempotency key, like “T-88412-fare”. The provider remembers the keys it has seen for a while (Stripe keeps them for at least a day): a repeat gets the first answer back, and no new charge.',
						'Now retrying is always safe. The payment service also writes down “charging T-88412” before it calls, so if it crashes half-way, it knows to try again with the same key when it restarts.',
						'Payment companies like Stripe accept these keys for exactly this reason.',
					],
					example: {
						says: 'The same retry, with a key.',
						data: {
							'first try': 'charge ₹212, key T-88412-fare → taken (answer lost)',
							retry: 'charge ₹212, key T-88412-fare → already done: here’s the first answer',
							'Rohit pays': '₹212, once',
						},
					},
				},
				{
					title: 'An event lost, or read twice',
					show: [
						'trip-service',
						'trip-db',
						'event-stream',
						'payment-service',
						'payment-provider',
					],
					journey: 'end-trip',
					current: [
						['trip-service', 'event-stream'],
						['event-stream', 'payment-service'],
					],
					body: [
						'Two more ways money can go wrong. If the **Trip service** saves the finished trip, then crashes before it posts “trip completed”, Rohit is never charged.',
						'The fix is an outbox: save the event in the trip database, in the same transaction as the trip, so both are saved or neither is. A small relay then posts what’s in the outbox to the **Event stream**, and keeps trying until it’s there.',
						'Streams deliver at least once, not exactly once: after a crash or a retry, the **Payment service** may read “trip completed” twice. The idempotency key makes the second one harmless. Together, they turn “at least once” into “exactly once” where it counts.',
					],
					see: ['message-queues', 'event-logs'],
				},
				{
					title: 'Every rupee written down twice',
					show: ['event-stream', 'payment-service', 'payment-provider'],
					journey: 'end-trip',
					body: [
						'Money is kept in a ledger, the way accountants have for centuries. Every movement is written as entries that add up to zero: what leaves one account arrives in others.',
						'Entries are never changed or deleted. A refund isn’t an edit; it’s new entries that move the money back. So the history explains every balance, and any mistake shows up as totals that don’t add up.',
						'Uber’s payments platform works this way: each event becomes a set of entries that must sum to zero, and it keeps ledgers for more than a billion accounts.',
					],
					example: {
						says: 'Trip T-88412, in the ledger.',
						data: {
							'Rohit’s card': '−₹212',
							'Arjun’s earnings': '+₹170',
							'Platform fee': '+₹42',
							total: '₹0',
						},
					},
				},
				{
					title: 'When the payment company is down',
					show: paying,
					journey: 'end-trip',
					set: { down: ['payment-provider'] },
					facts: ['succeed', 'background'],
					body: [
						'The **Payment provider** has an outage. Every charge fails for now, but trips still end: nobody was waiting on the charge.',
						'The payment service only marks a charge done when it succeeds, so failed ones are tried again later, with the same key, until the provider is back. Riders are charged a little late, and never twice. A few charges still fail for good, like a declined card, and someone has to follow those up.',
					],
					see: ['failing-gracefully'],
				},
				{
					title: 'Retries that make it worse',
					show: ['event-stream', 'payment-service', 'payment-provider'],
					journey: 'end-trip',
					set: strugglingProvider,
					facts: [
						{ busy: 'payment-provider' },
						{ retries: 'payment-provider' },
						'background',
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'On a busy Friday, the payment company is struggling and can only take part of what it usually does. Each failed charge is tried up to three more times, at once.',
						'The retries pile onto a provider that’s already overloaded, but the provider can’t finish more charges, so the extra calls just fail too, and make more retries. That’s a retry storm.',
					],
					see: ['retry-storms'],
				},
				{
					title: 'A budget for retries',
					show: ['event-stream', 'payment-service', 'payment-provider'],
					journey: 'end-trip',
					set: { ...strugglingProvider, retryBudget: 0.1 },
					facts: [
						{ busy: 'payment-provider' },
						{ retries: 'payment-provider' },
						'background',
					],
					body: [
						'A retry budget allows at most one extra call for every ten first tries; past that, failed charges wait for later. The provider’s load drops by more than half.',
						'And the same share of charges fails either way. An overloaded provider completes as many charges as it can, no more: the retries never saved a single one, they only added load. Retries should help with a hiccup, not hammer something that’s struggling.',
						'Real systems also wait longer between each try, with a little randomness, so retries spread out instead of arriving together. A charge can wait a few minutes. A provider pushed over can’t serve anyone.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the Friday night with a struggling payment company. Switch retries off and on, and watch what it does to the provider.',
				journey: 'end-trip',
				set: strugglingProvider,
			},
		},
	],
};
