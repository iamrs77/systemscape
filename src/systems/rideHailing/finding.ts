import type { Conditions } from '@/sim/scenario';
import type { SystemInput } from '@/model/schema';
import type { CourseModule } from '../withCourse';
import { friday } from './shared';

/**
 * The hard problems, part one: finding drivers near a rider, keeping up with
 * every driver and every phone, and choosing who gets the ride. The designs
 * the lessons compare have ids starting nd- (nearby drivers) and lu- (live
 * updates).
 */

const toDrivers = [
	{ from: 'driver-app', to: 'load-balancer', label: 'Send the driver’s location' },
	{ from: 'load-balancer', to: 'realtime-gateway', label: 'Pick the least busy copy' },
	{ from: 'realtime-gateway', to: 'location-service', label: 'Pass it on' },
] satisfies SystemInput['journeys'][number]['hops'];

const toDispatch = [
	{ from: 'rider-app', to: 'load-balancer', label: 'Request a ride' },
	{ from: 'load-balancer', to: 'api-gateway', label: 'Pick the least busy copy' },
	{ from: 'api-gateway', to: 'dispatch-service', label: 'Find a driver' },
] satisfies SystemInput['journeys'][number]['hops'];

/** Three index servers, each holding the cells whose ids hash to it: `shares` is each one's part of the drivers. */
const toShards = (shares: [number, number, number]) =>
	shares.map((share, i) => ({
		from: 'location-service',
		to: `nd-shard-${i + 1}`,
		label: `Save it on index server ${i + 1}`,
		pick: true,
		share,
	}));

/** New Year’s Eve for the locations: two and a half times as many, with enough location service copies. */
const newYear = (journey: string): Conditions => ({
	only: [journey],
	traffic: 2.5,
	copies: { 'location-service': 12 },
	balancing: { 'location-service': 'hash' },
});

/** The journeys on an ordinary evening, with the rider’s map asking again and again instead of being sent updates. */
const polling = [
	'share-location',
	'check-price',
	'request-ride',
	'end-trip',
	'see-trips',
	'cancel-ride',
	'lu-poll',
];
const pushing = [
	'share-location',
	'check-price',
	'request-ride',
	'end-trip',
	'see-trips',
	'cancel-ride',
	'track-driver',
];

export const finding: CourseModule = {
	parts: [
		{
			id: 'nd-list',
			name: 'Driver list',
			kind: 'database',
			layer: 'data',
			summary:
				'Every driver’s latest location, in memory, in no particular order: to find who’s near, you check them all.',
			why: 'It’s the simplest way to keep locations: one entry per driver.',
			onFailure: 'Nobody can be matched until it’s back.',
			scaling: 'More copies, but every search still checks every driver.',
			capacityPerInstance: 15_000,
			instances: 6,
			latencyMs: 2,
		},
		{
			id: 'nd-geo-db',
			name: 'Location database',
			kind: 'database',
			layer: 'data',
			summary:
				'A database on disk with a map index, like PostgreSQL with PostGIS. It finds drivers inside a circle quickly, but each update has to change the index too.',
			why: 'A ready-made, well-known way to ask “who is near here?”.',
			onFailure: 'Nobody can be matched until it’s back.',
			scaling: 'Copies help with reading, not writing: every copy has to apply every update.',
			capacityPerInstance: 4_000,
			instances: 3,
			latencyMs: 6,
		},
		...[1, 2, 3].map((n) => ({
			id: `nd-shard-${n}`,
			name: `Index server ${n}`,
			kind: 'database' as const,
			layer: 'data' as const,
			summary: `One of three servers sharing the driver location index: it keeps the drivers in the cells whose ids hash to it.`,
			why: 'Splitting the cells over servers lets the index grow past one machine.',
			onFailure:
				'Its cells are empty until it restarts, then it fills up again within seconds.',
			scaling: 'Move some of its cells to a new server.',
			capacityPerInstance: 30_000,
			instances: 1,
			latencyMs: 2,
		})),
	],
	journeys: [
		{
			id: 'nd-share-list',
			name: 'Drivers share their location, into a list',
			description: 'Each update overwrites the driver’s entry in the list.',
			rps: 25_000,
			hops: [
				...toDrivers,
				{ from: 'location-service', to: 'nd-list', label: 'Save the latest location' },
			],
		},
		{
			id: 'nd-scan',
			name: 'Request a ride, checking every driver',
			description: 'Dispatch works out the distance to every driver, and keeps the closest.',
			rps: 250,
			hops: [
				...toDispatch,
				{
					from: 'dispatch-service',
					to: 'nd-list',
					label: 'Check every driver’s distance',
					work: 400,
				},
			],
		},
		{
			id: 'nd-share-db',
			name: 'Drivers share their location, into a database',
			description: 'Each update changes the driver’s row and the map index, on disk.',
			rps: 25_000,
			hops: [
				...toDrivers,
				{
					from: 'location-service',
					to: 'nd-geo-db',
					label: 'Update the row and the map index',
					everyCopy: true,
				},
			],
		},
		{
			id: 'nd-query-db',
			name: 'Request a ride, asking the database',
			description: 'Dispatch asks the database for drivers within 2 km.',
			rps: 250,
			hops: [
				...toDispatch,
				{
					from: 'dispatch-service',
					to: 'nd-geo-db',
					label: 'Find drivers within 2 km',
					work: 2,
				},
			],
		},
		{
			id: 'nd-even',
			name: 'Drivers share their location, spread evenly',
			description:
				'The cells are shared out so each index server gets about a third of the drivers.',
			rps: 25_000,
			hops: [...toDrivers, ...toShards([0.34, 0.33, 0.33])],
		},
		{
			id: 'nd-crowd',
			name: 'Drivers share their location, crowded into the centre',
			description:
				'At midnight most drivers are in a few city-centre cells, and those cells live on one server.',
			rps: 25_000,
			hops: [...toDrivers, ...toShards([0.7, 0.15, 0.15])],
		},
		{
			id: 'mt-straight',
			name: 'Request a ride, nearest in a straight line',
			description:
				'Dispatch offers the ride to the closest free driver, without asking how long each would take by road.',
			rps: 250,
			hops: [
				...toDispatch,
				{ from: 'dispatch-service', to: 'geo-index', label: 'Look in nearby map cells' },
				{
					from: 'dispatch-service',
					to: 'realtime-gateway',
					label: 'Offer the ride to a driver',
					calls: 1.4,
				},
				{ from: 'dispatch-service', to: 'trip-service', label: 'Create the trip' },
				{ from: 'trip-service', to: 'trip-db', label: 'Save the trip', retries: 2 },
			],
		},
		{
			id: 'lu-poll',
			name: 'Watch the driver arrive, by asking',
			description:
				'The rider’s app asks “anything new?” every two seconds, through the API gateway.',
			rps: 12_000,
			hops: [
				{ from: 'rider-app', to: 'load-balancer', label: 'Anything new about my driver?' },
				{ from: 'load-balancer', to: 'api-gateway', label: 'Pick the least busy copy' },
				{ from: 'api-gateway', to: 'geo-index', label: 'Read the driver’s location' },
			],
		},
	],
	lessons: [
		{
			id: 'nearby-drivers',
			title: 'Finding drivers near you',
			summary:
				'Checking every driver, a database with a map index, and cutting the map into cells: geohash, quadtrees, S2 and H3. How big a cell should be, and what happens when one gets crowded.',
			steps: [
				{
					title: 'Check every driver',
					show: [
						'rider-app',
						'driver-app',
						'location-service',
						'dispatch-service',
						'nd-list',
					],
					journey: 'nd-scan',
					draw: ['nd-share-list'],
					current: [['dispatch-service', 'nd-list']],
					set: { only: ['nd-scan', 'nd-share-list'] },
					facts: ['succeed', 'wait', { busy: 'nd-list' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'The question is “which free drivers are near Rohit?”, 250 times a second.',
						'The simplest answer: keep every driver’s latest location in a list, and for each booking, work out the distance to all of them and keep the closest. With 100 drivers that’s nothing. With 100,000, it’s 25 million distance sums a second.',
						'The list is in memory and the sums are quick, but there are far too many of them. Most of the work is checking drivers in other cities. About three bookings in ten fail, and the rest wait two seconds.',
					],
				},
				{
					title: 'A database that understands maps',
					show: ['rider-app', 'dispatch-service', 'nd-geo-db'],
					journey: 'nd-query-db',
					current: [['dispatch-service', 'nd-geo-db']],
					set: { only: ['nd-query-db'] },
					facts: ['succeed', 'wait', { busy: 'nd-geo-db' }],
					body: [
						'Databases can index places. PostgreSQL with PostGIS, or MySQL, keeps a map index (usually an R-tree): boxes inside boxes, so a search only looks in the boxes near the rider.',
						'Asking “drivers within 2 km of Rohit” now reads a few dozen entries, not 100,000. On its own, the database answers every booking easily.',
					],
					see: ['indexes'],
				},
				{
					title: 'But every update rewrites the index',
					show: [
						'rider-app',
						'driver-app',
						'location-service',
						'dispatch-service',
						'nd-geo-db',
					],
					journey: 'nd-query-db',
					draw: ['nd-share-db'],
					current: [['location-service', 'nd-geo-db']],
					set: { only: ['nd-query-db', 'nd-share-db'] },
					facts: [{ busy: 'nd-geo-db' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now add the drivers. Every update moves a driver in the index: take them out of one box, put them in another, and write it all to disk safely. 25,000 times a second.',
						'An index makes reading cheap by making writing costly. That’s the right trade for shops and restaurants, which never move. For drivers, who all move every four seconds, it’s the wrong one.',
						'Copies of the database don’t help: each copy has to apply every update too. Most bookings fail.',
					],
					see: ['reading-or-writing', 'replication'],
				},
				{
					title: 'Cut the map into cells',
					show: [
						'rider-app',
						'driver-app',
						'location-service',
						'dispatch-service',
						'geo-index',
					],
					journey: 'request-ride',
					draw: ['share-location'],
					current: [
						['location-service', 'geo-index'],
						['dispatch-service', 'geo-index'],
					],
					facts: ['succeed', 'wait', { busy: 'geo-index' }],
					body: [
						'Instead, cut the map into cells, each with a name. Keep, in memory, a list of the drivers in each cell.',
						'An update is now cheap: work out the driver’s cell from their location, and if it changed, move them from one cell’s list to the other. Finding drivers is cheap too: read Rohit’s cell and the cells around it.',
						'Nothing is sorted and nothing goes to disk, so the **Driver location index** takes every update with plenty of room. The rest of this lesson is about how to cut the cells.',
					],
					example: {
						says: 'The index: drivers by cell.',
						data: {
							'cell tdr1w6': 'Arjun, Sanjay, Kiran, + 14 more',
							'cell tdr1w7': 'Priya, + 9 more',
							'cell tdr1w3': 'Farhan, + 22 more',
						},
					},
				},
				{
					title: 'Geohash: squares with names',
					show: ['dispatch-service', 'geo-index'],
					journey: 'request-ride',
					current: [['dispatch-service', 'geo-index']],
					body: [
						'A geohash cuts the world into 32 boxes, each named by a letter or digit, then cuts each box into 32 again, and so on. Every extra character makes a smaller box: 5 characters is about 5 km across, 6 is about 1.2 by 0.6 km, and 7 is about 150 metres.',
						'Rohit in Koramangala is in tdr1w6; Indiranagar, 4 km away, is tdr1yc. Places close together usually share the start of their name, so a cell is just a short string: any database or key-value store can look it up. Redis’s location commands use geohashes underneath.',
						'The catch is the edges. Two drivers a few metres apart, on either side of a border, can have different names. So you always search the 8 cells around Rohit’s too.',
					],
					example: {
						says: 'Three places in Bengaluru, as geohashes.',
						data: {
							Koramangala: 'tdr1w6',
							Indiranagar: 'tdr1yc',
							Whitefield: 'tdr3c1',
						},
					},
				},
				{
					title: 'Quadtrees: split where it’s crowded',
					show: ['dispatch-service', 'geo-index'],
					journey: 'request-ride',
					current: [['dispatch-service', 'geo-index']],
					body: [
						'Geohash cells are all the same size, but drivers aren’t spread evenly: thousands in a city centre, a handful in the countryside.',
						'A quadtree starts with one big square. When a square holds more than, say, 100 drivers, it splits into four smaller ones, and so on. Crowded places end up with tiny squares, empty places with huge ones, and no square holds more than about 100 drivers.',
						'That’s ideal for things that stay put, like restaurants on a food app. For drivers it’s awkward: they move every four seconds, so squares keep splitting and joining, and the whole tree lives in one server’s memory, which makes it hard to spread over many.',
					],
				},
				{
					title: 'S2 and H3: cells for the whole globe',
					show: ['dispatch-service', 'geo-index'],
					journey: 'request-ride',
					current: [['dispatch-service', 'geo-index']],
					body: [
						'Google’s S2 wraps the globe in a cube, and cuts each face into squares, 30 levels deep. Each cell gets a number, and numbers close together are cells close together, so a range of numbers is one patch of the map. It doesn’t always work the other way round: two cells side by side can have very different numbers. In 2015, Uber’s index used S2 cells of about 3 to 6 square km, spread over servers by cell number.',
						'Uber later built H3, now open source, which cuts the globe into hexagons. Each level’s hexagons are a seventh of the area of the level above, over 16 levels.',
						'Why hexagons? A square has four neighbours across its sides and four more, farther away, at its corners. Every neighbour of a hexagon is the same distance away, so “this cell and the ring around it” is close to a circle. Uber measures supply and demand for surge pricing per hexagon.',
					],
					compare: {
						title: 'Ways to find what’s nearby',
						rows: [
							[
								'Check everything',
								'Fine for a few hundred drivers. Too slow beyond that.',
							],
							[
								'A database map index (R-tree)',
								'Great when places rarely move, like shops. Too many writes when they move every few seconds.',
							],
							[
								'Geohash',
								'Simple strings any store can look up. Search the neighbouring cells too, because of the edges.',
							],
							[
								'Quadtree',
								'Cells follow how crowded it is. Best for places that don’t move, like restaurants.',
							],
							[
								'S2',
								'Cells for the whole globe; a range of numbers is one patch of the map. Good for spreading over servers.',
							],
							[
								'H3',
								'Hexagons: every neighbour the same distance away. Good for areas, like prices per area.',
							],
						],
					},
				},
				{
					title: 'How big should a cell be?',
					show: ['dispatch-service', 'geo-index', 'eta-service'],
					journey: 'request-ride',
					current: [
						['dispatch-service', 'geo-index'],
						['dispatch-service', 'eta-service'],
					],
					body: [
						'Too big, and Rohit’s cell and its neighbours hold hundreds of drivers, most of them too far away to be useful: each one is more to check, and more arrival times to ask the **ETA service** for.',
						'Too small, and the nearest drivers are several rings of cells away, so each search reads dozens of cells.',
						'The sweet spot gives a few dozen free drivers in the rider’s cell and the ring around it. An H3 hexagon at level 8 is about 0.74 square km; at level 7, about 5 square km. Dispatch can start with the inner ring, and only look further out when it finds too few drivers.',
						'This design files drivers under 6-character geohashes, about 0.7 square km, close to an H3 level-8 hexagon. Surge prices use H3 hexagons.',
					],
				},
				{
					title: 'Spread over servers by cell',
					show: [
						'driver-app',
						'location-service',
						'nd-shard-1',
						'nd-shard-2',
						'nd-shard-3',
					],
					journey: 'nd-even',
					set: newYear('nd-even'),
					facts: [
						{ rate: 'nd-even', label: 'Locations a second' },
						{
							busyEach: ['nd-shard-1', 'nd-shard-2', 'nd-shard-3'],
							label: 'How busy, each index server',
						},
					],
					body: [
						'The index is tiny, about 5 MB, but there are too many updates for one server, so it’s split over several, by cell. Here, three servers keep the picture simple, on New Year’s Eve, with over 60,000 updates a second.',
						'Hash each cell’s name to pick its server, and the cells, with their drivers, spread out about evenly. Each server takes its third.',
						'Hashing has a cost: neighbouring cells land on different servers, so one search for Rohit’s cell and the ring around it can ask every server. Keeping ranges of S2 numbers together avoids that, but puts busy neighbours on the same server.',
					],
					see: ['sharding', 'consistent-hashing'],
				},
				{
					title: 'Midnight in the city centre',
					show: [
						'driver-app',
						'location-service',
						'nd-shard-1',
						'nd-shard-2',
						'nd-shard-3',
					],
					journey: 'nd-crowd',
					set: newYear('nd-crowd'),
					facts: [
						{
							busyEach: ['nd-shard-1', 'nd-shard-2', 'nd-shard-3'],
							label: 'How busy, each index server',
						},
						'succeed',
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'But drivers aren’t spread evenly. At midnight, most of them crowd into a few city-centre cells, and those cells happen to live on **Index server 1**. It gets more than it can take, while the other two have little to do.',
						'This is a hot spot. The fixes: cut busy places into smaller cells, so they spread over more servers; move hot cells to their own servers before a big night; and keep copies of hot cells for reading.',
						'Hot spots come and go: a stadium after a match, an airport when flights land. The index has to be easy to re-split, which is why it’s in memory and refills itself in four seconds.',
					],
					see: ['hot-shards'],
				},
			],
			tryIt: {
				text: 'Explore freely opens at midnight in the city centre. Give Index server 1 more copies: here that stands in for splitting its busy cells over more servers.',
				journey: 'nd-crowd',
				set: newYear('nd-crowd'),
			},
		},
		{
			id: 'live-updates',
			title: 'Keeping up with every driver and every phone',
			summary:
				'Tens of thousands of location updates a second, and every rider’s map: keeping only what’s needed, forgetting drivers who vanish, and why asking again and again costs so much more than being told.',
			steps: [
				{
					title: 'Keep the latest, not the history',
					show: ['driver-app', 'location-service', 'geo-index', 'event-stream'],
					journey: 'share-location',
					current: [['location-service', 'geo-index']],
					facts: ['rate', { busy: 'location-service' }, { busy: 'geo-index' }],
					body: [
						'The **Location service** does as little as it can with each update. It works out the driver’s cell, overwrites the driver’s entry in the **Driver location index**, and posts the update to the **Event stream**.',
						'Overwriting is the trick: the index holds 100,000 entries, not a growing pile, so it stays small and fast.',
						'The full history isn’t lost: it goes through the event stream to cheap storage, for later. It’s used to settle disputes about a route, to improve the maps, and to forecast demand.',
					],
					example: {
						says: 'Arjun’s entry, overwritten every four seconds.',
						data: {
							driver: 'Arjun (D-48213)',
							cell: 'tdr1w6',
							where: '12.9352, 77.6245',
							state: 'free',
							'last heard': '21:02:11',
						},
					},
					see: ['event-logs'],
				},
				{
					title: 'Drivers who disappear',
					show: ['driver-app', 'location-service', 'geo-index'],
					journey: 'share-location',
					current: [['location-service', 'geo-index']],
					body: [
						'Phones lose signal, run out of battery, or are switched off without going offline. A driver whose last location is two minutes old must not be offered a ride.',
						'So every entry has a time to live. If no update arrives for, say, 30 seconds, seven or eight missed updates, the entry is dropped. When the phone comes back, its next update puts the driver back.',
						'Nothing has to clean up after a crash: drivers who stop talking simply fade out.',
					],
					example: {
						says: 'The index, a minute later.',
						data: {
							Arjun: 'heard 2 seconds ago: kept',
							Sanjay: 'heard 4 seconds ago: kept',
							Kiran: 'heard 41 seconds ago: dropped',
						},
					},
				},
				{
					title: 'The rider’s map, asking again and again',
					show: ['rider-app', 'load-balancer', 'api-gateway', 'geo-index'],
					journey: 'lu-poll',
					current: [['load-balancer', 'api-gateway']],
					set: { only: polling },
					copies: true,
					facts: [
						{ rate: 'lu-poll', label: '“Anything new?” a second' },
						{ busy: 'api-gateway' },
					],
					body: [
						'Rohit’s map has to move Arjun’s car. The simplest way: the app asks “anything new?” every two seconds. That’s called polling.',
						'Each ask is a whole request: through the **Load balancer** and the **API gateway**, which checks who Rohit is, then a read from the index. Half the answers are “nothing new”: the driver only sends a new place every four seconds, so every other ask finds nothing.',
						'Here, asking is four in five of all the API gateway’s requests. Uber said the same in 2020: before it moved to pushing, polling was 80% of the requests to its API gateway.',
					],
					see: ['real-time'],
				},
				{
					title: 'A Friday night, still asking',
					show: [
						'rider-app',
						'load-balancer',
						'api-gateway',
						'dispatch-service',
						'pricing-service',
						'geo-index',
					],
					journey: 'request-ride',
					draw: ['lu-poll', 'check-price'],
					set: { only: polling, ...friday },
					copies: true,
					facts: [
						{ busy: 'api-gateway' },
						'succeed',
						{ succeed: 'check-price', label: 'Price checks that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'On a Friday night, two and a half times as many people are out. Every other part has the copies it needs, but the asking alone overloads the **API gateway**.',
						'And it’s the same gateway that bookings and prices come through. Maps asking “anything new?” crowd out the requests that actually matter.',
					],
				},
				{
					title: 'Pushing instead',
					show: [
						'rider-app',
						'load-balancer',
						'api-gateway',
						'realtime-gateway',
						'dispatch-service',
						'pricing-service',
						'geo-index',
					],
					journey: 'request-ride',
					draw: ['track-driver', 'check-price'],
					set: { only: pushing, ...friday },
					copies: true,
					facts: [
						{ busy: 'api-gateway' },
						'succeed',
						{ succeed: 'check-price', label: 'Price checks that work' },
					],
					body: [
						'Instead, Rohit’s app opens one connection to the **Real-time gateway** and keeps it. When Arjun moves, the gateway sends the new place down. No asking, no empty answers, and Rohit is checked once, when the connection opens.',
						'Same Friday night, same servers: the API gateway has room to spare again, and bookings work.',
						'The cost is holding a connection open for every rider and driver: hundreds of thousands at once. Uber’s push platform holds over 1.5 million, sending more than 250,000 messages a second.',
					],
				},
				{
					title: 'Ways to keep a phone up to date',
					show: ['rider-app', 'driver-app', 'load-balancer', 'realtime-gateway'],
					journey: 'track-driver',
					draw: ['share-location'],
					copies: true,
					body: [
						'There are several ways to hold a line open to a phone. Uber went from polling to server-sent events, and in 2020 began moving to gRPC streams, which carry messages both ways.',
						'Whichever you use, a gateway that holds connections is a different job from one that answers requests. Each copy holds tens of thousands of quiet connections, and its load is counted in connections and messages, not requests.',
					],
					compare: {
						title: 'Keeping a phone up to date',
						rows: [
							[
								'Polling',
								'Ask every few seconds. Simple, works everywhere, but most answers are empty, and news waits until the next ask.',
							],
							[
								'Long polling',
								'Ask, and the server holds the answer until there’s news. Fewer empty answers, but a new request after every message.',
							],
							[
								'Server-sent events',
								'One long answer the server keeps writing to. Server to phone only; plain HTTP, so it passes through most networks.',
							],
							[
								'WebSockets',
								'One connection, both ways. Load balancers and proxies have to be set up for it.',
							],
							[
								'gRPC streams',
								'Both ways, with messages of a fixed shape, over HTTP/2. What Uber began moving its push platform to in 2020.',
							],
						],
					},
					see: ['rpc-graphql'],
				},
				{
					title: 'When everyone reconnects at once',
					show: ['rider-app', 'driver-app', 'load-balancer', 'realtime-gateway'],
					journey: 'track-driver',
					draw: ['share-location'],
					copies: true,
					facts: [{ busy: 'realtime-gateway' }, { copies: 'realtime-gateway' }],
					body: [
						'Open connections bring a problem polling doesn’t have. When a copy of the **Real-time gateway** restarts, say for an update, every phone connected to it reconnects at the same moment.',
						'That’s a thundering herd. If one of the four copies restarts, its phones land on the other three at once: from 39% busy to over 50%, plus checking and setting up every connection again.',
						'The fixes: phones wait a random moment before reconnecting, so they spread out; updates restart one copy at a time, and each first tells its phones to reconnect elsewhere, a few at a time; and there are always copies to spare.',
					],
					see: ['retry-storms'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the Friday night with the rider’s map asking again and again. Add copies of the API gateway: how many does asking cost, compared with pushing?',
				journey: 'request-ride',
				set: { only: polling, ...friday },
			},
		},
		{
			id: 'matching',
			title: 'Who gets the ride',
			summary:
				'The nearest driver in a straight line, the quickest by road, one offer at a time, and matching in small batches. What each one costs, and what happens when the maps go down.',
			steps: [
				{
					title: 'The nearest, in a straight line',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'realtime-gateway',
					],
					journey: 'mt-straight',
					set: { only: ['mt-straight'] },
					facts: ['succeed', 'wait'],
					body: [
						'The cheapest rule: offer the ride to the free driver closest to Rohit, as the crow flies. The index already has everyone’s location, so it takes no extra calls, and booking is quick.',
						'But cities aren’t flat and open. Sanjay is 0.7 km away, across a main road with no U-turn for a kilometre: 6 minutes. Arjun is 0.9 km away, on the right side: 3 minutes. The straight-line rule picks Sanjay.',
						'Rohit is matched about a tenth of a second sooner, then waits three minutes longer for his car.',
					],
				},
				{
					title: 'The quickest, by road',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'eta-service',
						'realtime-gateway',
					],
					journey: 'request-ride',
					current: [['dispatch-service', 'eta-service']],
					facts: ['wait', { load: 'eta-service' }],
					body: [
						'So **Dispatch** takes the closest five or so, and asks the **ETA service** how long each would take by road, using live traffic. Then it offers the ride to the quickest.',
						'That’s better for Rohit, and better for drivers too: less time driving with nobody in the car.',
						'The ETA service keeps the roads as a graph, with live traffic on each one, and works much of the route maths out ahead of time. Dispatch asks about all five drivers in one call.',
						'Bookings ask 1,250 arrival-time questions a second. Price checks and moving maps ask too: about 4,300 in all. That’s why the ETA service has more copies than Dispatch.',
					],
					example: {
						says: 'Straight line against road.',
						data: {
							Sanjay: '0.7 km away, 6 min by road',
							Arjun: '0.9 km away, 3 min by road',
							'offered to': 'Arjun',
						},
					},
				},
				{
					title: 'One offer at a time',
					show: ['dispatch-service', 'realtime-gateway', 'driver-app'],
					journey: 'request-ride',
					current: [['dispatch-service', 'realtime-gateway']],
					facts: [
						{ label: 'Offers per booking', value: '1.4', hint: 'some drivers say no' },
					],
					body: [
						'The offer goes to one driver, who has about 15 seconds to accept. If they decline or don’t answer, it goes to the next. On average, it takes about one and a half offers.',
						'Why not offer to several at once, and give it to whoever accepts first? It’s faster for the rider, but drivers keep losing rides they tried to take, and stop bothering. It also makes it far more likely that one driver gets two rides, which is the next lesson.',
					],
					example: {
						says: 'Neha’s booking, offer by offer.',
						data: {
							'21:05:40': 'offered to Kiran',
							'21:05:55': 'no answer: offered to Farhan',
							'21:05:58': 'Farhan accepts',
						},
					},
				},
				{
					title: 'Waiting a moment to match better',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'eta-service',
					],
					journey: 'request-ride',
					body: [
						'Matching each rider the moment they book is greedy: it’s best for that rider, but not always for everyone.',
						'Say Rohit books, and a second later Kavya does, nearby. One at a time, Rohit gets the driver closest to him, and Kavya gets whoever is left, nine minutes away. Matched together, each waits four minutes: 8 minutes in all, not 11.',
						'So some systems collect the bookings in an area for a second or two, and match them all at once, to keep everyone’s wait down. This is called batched matching. It needs one place to see every rider and driver in the area, so Dispatch is split by area too.',
					],
					example: {
						says: 'Two riders, two drivers: minutes to pick up.',
						data: {
							'Arjun to Rohit': '2 min',
							'Arjun to Kavya': '4 min',
							'Kiran to Rohit': '4 min',
							'Kiran to Kavya': '9 min',
							'one at a time': 'Rohit gets Arjun, Kavya gets Kiran: 2 + 9 = 11 min',
							together: 'Rohit gets Kiran, Kavya gets Arjun: 4 + 4 = 8 min',
						},
					},
					compare: {
						title: 'Ways to match',
						rows: [
							[
								'Nearest in a straight line',
								'Instant and cheap. Fine where roads go everywhere; poor across rivers and big roads.',
							],
							[
								'Quickest by road',
								'Better pickups, for an extra call to the maps. The usual choice.',
							],
							[
								'Batched',
								'Lower waits overall, for a second or two of delay. Worth it in busy areas.',
							],
						],
					},
				},
				{
					title: 'When the maps go down',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'eta-service',
						'realtime-gateway',
						'trip-service',
					],
					journey: 'request-ride',
					current: [['dispatch-service', 'eta-service']],
					set: { down: ['eta-service'] },
					facts: ['succeed', 'degraded', 'wait'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					warn: 'If Dispatch had to have arrival times, a maps outage would stop every booking.',
					body: [
						'Arrival times are a nice extra, not a must. When the **ETA service** doesn’t answer, **Dispatch** ranks by straight-line distance instead. Every booking still works. This is graceful degradation: deciding ahead of time what the system can do without.',
						'But look at the wait. Each booking first waits for the ETA service until its timeout, two seconds, and only then falls back. A broken extra has made every booking slow.',
					],
					see: ['failing-gracefully', 'timeouts-retries'],
				},
				{
					title: 'Stop asking a broken part',
					show: [
						'rider-app',
						'api-gateway',
						'dispatch-service',
						'geo-index',
						'eta-service',
						'realtime-gateway',
						'trip-service',
					],
					journey: 'request-ride',
					current: [['dispatch-service', 'eta-service']],
					set: { down: ['eta-service'], circuitBreakers: true },
					facts: ['succeed', 'degraded', 'wait'],
					body: [
						'A circuit breaker fixes that. Once most calls to the ETA service fail, Dispatch stops calling it, and falls back to straight lines at once. Every few seconds, it lets one call through to see whether the maps are back.',
						'Now bookings are quick again: matched by distance, a little worse, until the maps return, and then everything goes back to normal by itself.',
					],
					see: ['failing-gracefully'],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the maps down and circuit breakers on. Switch the breakers off and watch the wait; bring the ETA service back, then push the traffic up: what fails first?',
				journey: 'request-ride',
				set: { down: ['eta-service'], circuitBreakers: true, autoscale: true },
			},
		},
	],
};
