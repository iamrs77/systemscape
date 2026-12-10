import type { CourseModule } from '../withCourse';

/** Putting it together: the whole design, the way you'd present it in a 45-minute interview. */

const everything = [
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
];
const others = [
	'share-location',
	'check-price',
	'track-driver',
	'end-trip',
	'see-trips',
	'cancel-ride',
];

export const together: CourseModule = {
	lessons: [
		{
			id: 'interview',
			title: 'The whole design in 45 minutes',
			summary:
				'How to present a ride-hailing app in a design interview: the questions to ask, the numbers, the API and the data, the diagram, two deep dives, what breaks, and the questions you’ll be asked.',
			steps: [
				{
					title: 'Minutes 0–5: what it must do',
					show: ['rider-app', 'driver-app'],
					journey: 'request-ride',
					body: [
						'Don’t start drawing. Start by agreeing what you’re building, and say what you’re leaving out.',
						'The features: riders see a price, book, watch the car and pay; drivers go online, share their location, accept rides and end trips. The promises: match in seconds, one ride per driver, never lose a trip, never charge twice, keep booking when parts fail.',
						'Ask about scale and place: one city or a country? How many drivers? It changes the design.',
					],
					example: {
						says: 'Questions worth asking.',
						data: {
							'How big?': '100,000 drivers at work at the peak, one country',
							'Which features?':
								'Price, book, match, track, pay. Not shared rides or food',
							'What matters most?':
								'Fast matching, and never two rides for one driver',
						},
					},
					see: ['design-approach'],
				},
				{
					title: 'Minutes 5–10: the numbers',
					show: ['rider-app', 'driver-app'],
					journey: 'request-ride',
					facts: [
						{
							label: 'Location updates',
							value: '25,000/s',
							hint: '100,000 drivers, every 4 s',
						},
						{ label: 'Bookings', value: '250/s', hint: 'at the evening peak' },
						{ label: 'Live locations', value: '5 MB', hint: 'fits in memory' },
					],
					body: [
						'Work out a few numbers out loud, rounding freely. 100,000 drivers sending a location every four seconds is 25,000 writes a second. Bookings are about a hundredth of that. Price checks and map updates are in between.',
						'Then say what they mean: the locations are the heaviest load, but tiny and short-lived, so they belong in memory; trips are few, but must be exactly right.',
						'That one observation shapes the rest of the design. Interviewers want to see the numbers lead to the choices.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'Minutes 10–15: the API',
					show: [
						'rider-app',
						'driver-app',
						'load-balancer',
						'api-gateway',
						'realtime-gateway',
					],
					journey: 'request-ride',
					draw: ['share-location', 'track-driver'],
					body: [
						'Name the few calls the apps make. Short requests go through the API gateway; the steady flows of locations and map updates go over a live connection.',
						'Point out the details that matter: a booking carries the quote it was given, so the price can’t change under the rider, and a request id, so tapping twice doesn’t book twice. And the fare at the end is worked out on the server, from the recorded route, not sent by the driver’s app.',
					],
					example: {
						says: 'The apps’ calls.',
						data: {
							'POST /prices': 'from, to → fare, quote id, good until',
							'POST /offers/{id}/accept': 'or /decline: the driver answers an offer',
							'POST /rides/{id}/cancel': 'rider or driver; safe to repeat',
							'POST /rides': 'quote id, request id → ride id',
							'live connection':
								'driver: location every 4 s, ride offers · rider: the driver’s place',
							'POST /rides/{id}/end': 'the server works out the fare from the route',
							'GET /me/rides':
								'newest first, a page at a time, from the trip history',
						},
					},
					see: ['apis', 'real-time'],
				},
				{
					title: 'Minutes 15–20: the data',
					show: [
						'location-service',
						'pricing-service',
						'trip-service',
						'payment-service',
						'geo-index',
						'surge-cache',
						'trip-db',
						'trip-history',
					],
					journey: 'request-ride',
					draw: ['share-location', 'check-price', 'see-trips'],
					body: [
						'Say what’s stored, and where each kind lives: live locations in memory by cell; area prices in a cache; trips and drivers’ stages in a database where every change is checked; past trips in a copy kept by rider; money in a ledger.',
						'Name the shard key for trips, here the trip id, and what it costs. And mention the version or stage check on every write: it’s how one driver gets one ride.',
					],
					example: {
						says: 'What’s kept.',
						data: {
							trip: 'id, rider, driver, stage, fare, version',
							driver: 'id, stage, held until, version',
							'cell (in memory)': 'cell id → drivers and their latest places',
							'area price (cache)': 'hexagon → multiplier, updated every few seconds',
							'ledger entry':
								'trip, account, amount: each trip’s entries add up to zero',
						},
					},
					see: ['sharding'],
				},
				{
					title: 'Minutes 20–30: draw it',
					show: everything,
					journey: 'request-ride',
					draw: others,
					copies: true,
					facts: ['succeed', 'wait'],
					body: [
						'Now draw it, and walk one booking through it as you go: the gateway, Dispatch, the location index, the arrival times, the offer, the trip saved, the event posted.',
						'Then show the two paths that aren’t a booking: locations flowing in through the real-time gateway, and everything in the background reading the event stream.',
						'Keep saying why. “The index is in memory because…” is worth more than any box.',
					],
				},
				{
					title: 'Minutes 30–40: go deep on two things',
					show: [
						'driver-app',
						'location-service',
						'dispatch-service',
						'geo-index',
						'trip-service',
						'trip-db',
					],
					journey: 'request-ride',
					draw: ['share-location'],
					body: [
						'The interviewer will usually pick, but have two ready. Finding drivers: cells, geohash against H3, cell size, splitting by cell, hot spots. And one driver per ride: the race, changing it only if it’s still free, holds that run out, and trip stages.',
						'Compare options before choosing, and say when you’d choose differently: “a quadtree, if these were restaurants that don’t move”.',
					],
				},
				{
					title: 'Minutes 40–45: what breaks, and what’s next',
					show: everything,
					journey: 'request-ride',
					draw: others,
					copies: true,
					body: [
						'Finish with failure and growth. A sudden rush: say no quickly, let surge cut demand, scale ahead for nights you can see. A part breaking: the ETA service is optional with a circuit breaker; the trip database has copies in several places; the location index refills itself.',
						'And how it grows ten times: more cells and index servers, Dispatch split by area, trips split by key, more regions.',
					],
					see: ['failing-gracefully', 'disaster-recovery'],
				},
				{
					title: 'Questions you might be asked',
					show: everything,
					journey: 'request-ride',
					draw: others,
					body: [
						'Short answers to the questions that come up most. Each one has a lesson of its own earlier in this course.',
					],
					compare: {
						title: 'Questions, and short answers',
						rows: [
							[
								'Why not keep locations in the database?',
								'25,000 writes a second, each stale in four seconds. Memory, by cell; it refills itself.',
							],
							[
								'How do you find nearby drivers?',
								'Cut the map into cells. Read the rider’s cell and the ring around it.',
							],
							[
								'How do you stop a driver getting two rides?',
								'Write “offered” only if they’re still free, with a hold that runs out.',
							],
							[
								'How do riders see the car move?',
								'Push over a live connection, not polling: polling was 80% of Uber’s gateway traffic.',
							],
							[
								'How is the price worked out?',
								'A stream job counts supply and demand per area, every few seconds, into a cache.',
							],
							[
								'How do you avoid charging twice?',
								'Charge in the background, with an idempotency key, into a ledger.',
							],
							[
								'What if the maps service is down?',
								'It’s optional: rank by distance, with a circuit breaker so nobody waits.',
							],
							[
								'What about New Year’s Eve?',
								'Scale ahead, shed what you can’t take, and let surge cut demand.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the whole design. Pick a night, break something, and explain out loud what happens and why, as you would in an interview.',
				journey: 'request-ride',
				set: { autoscale: true },
			},
		},
	],
};
