import type { CourseModule } from '../withCourse';

/**
 * Growing the design: one server and a table of counts, where that goes wrong,
 * the design split into modules and background work, many businesses in one
 * database, and one sale through it. The simple version's parts start gr-.
 */

const simple = { only: ['gr-browse', 'gr-sell'] };
const simpleParts = ['web-app', 'gr-server', 'gr-db'];
const modules = ['web-app', 'api', 'products', 'stock', 'transfers', 'imports', 'postgres'];
const background = ['import-worker', 'outbox-relay', 'webhook-sender', 'redis'];
const everything = [...modules, ...background, 'webhook-endpoint'];
const otherJourneys = ['browse', 'import', 'receive'];

export const growing: CourseModule = {
	parts: [
		{
			id: 'gr-server',
			name: 'One server',
			kind: 'service',
			layer: 'services',
			summary:
				'One program that does everything as the request comes in: lists, sales, spreadsheets, and telling the business’s system.',
			why: 'It’s the obvious first design.',
			onFailure: 'Nobody can use it.',
			scaling: 'A bigger server, until that stops being enough.',
			capacityPerInstance: 100,
			instances: 1,
			latencyMs: 10,
		},
		{
			id: 'gr-db',
			name: 'One table of counts',
			kind: 'database',
			layer: 'data',
			summary: 'A database with one number for each product in each store, and nothing else.',
			why: 'It answers “how many are there?”, which is the first question.',
			onFailure: 'Nothing works.',
			scaling: 'A bigger database.',
			capacityPerInstance: 300,
			instances: 1,
			latencyMs: 4,
		},
	],
	journeys: [
		{
			id: 'gr-browse',
			name: 'Look things up, on one server',
			description: 'The server reads the counts and sends back a list.',
			rps: 20,
			hops: [
				{ from: 'web-app', to: 'gr-server', label: 'What’s running low?' },
				{ from: 'gr-server', to: 'gr-db', label: 'Read the counts' },
			],
		},
		{
			id: 'gr-sell',
			name: 'Sell, on one server',
			description:
				'The server reads the count, writes the new one, and tells the business’s system if it’s low, all before answering.',
			rps: 5,
			hops: [
				{ from: 'web-app', to: 'gr-server', label: 'Sell 2 jars of honey' },
				{ from: 'gr-server', to: 'gr-db', label: 'Read the count' },
				{ from: 'gr-server', to: 'gr-db', label: 'Write the new count' },
				{
					from: 'gr-server',
					to: 'webhook-endpoint',
					label: 'Tell Green Basket’s system it’s low',
					// most sales don't take a product down to its reorder point
					share: 0.1,
				},
			],
		},
		{
			id: 'gr-import',
			name: 'Import, inside the request',
			description:
				'The server reads the whole spreadsheet and applies every row before it answers.',
			rps: 0.02,
			hops: [
				{
					from: 'web-app',
					to: 'gr-server',
					label: 'Upload and apply 100,000 rows',
					// about 40 seconds of work, against 10 ms for an ordinary request
					work: 4_000,
				},
				{ from: 'gr-server', to: 'gr-db', label: 'Write every row', work: 50 },
			],
		},
	],
	lessons: [
		{
			id: 'simplest',
			title: 'The simplest version, and where it breaks',
			summary:
				'One server and one table of counts: it works for one shop, until two tills sell at once, nobody can say why a count changed, or a spreadsheet holds everyone up.',
			steps: [
				{
					title: 'One server, one table',
					show: simpleParts,
					journey: 'gr-sell',
					draw: ['gr-browse'],
					set: simple,
					facts: ['succeed', 'wait', { busy: 'gr-server' }],
					body: [
						'The obvious design: **One server** that does everything, and **One table of counts**, with one number for each product in each store.',
						'To sell two jars of honey, the server reads the count, takes 2 off, and writes it back. Lists read the counts too. With 25 requests a second, it’s mostly idle, and everything works.',
					],
				},
				{
					title: 'Two tills, one jar',
					show: simpleParts,
					journey: 'gr-sell',
					current: [['gr-server', 'gr-db']],
					set: simple,
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Sameer sells the last two jars of honey at MG Road. At the same moment, the store’s other till sells two jars as well.',
						'Both read “2”. Both take 2 off and write “0”. Both sales work, and four jars have been sold from a shelf that had two. Neither write was wrong on its own; together, one sale was lost. This is a lost update, and nothing in the numbers shows it.',
					],
					example: {
						says: 'Two sales, a few milliseconds apart.',
						data: {
							'till 1 reads': 'honey: 2',
							'till 2 reads': 'honey: 2',
							'till 1 writes': '2 − 2 = 0',
							'till 2 writes': '2 − 2 = 0',
							sold: '4 jars, from a shelf of 2',
						},
					},
					see: ['transactions'],
				},
				{
					title: 'Why is it 3?',
					show: simpleParts,
					journey: 'gr-sell',
					set: simple,
					body: [
						'On Tuesday Priya notices honey at Edappally went from 12 to 3 since Monday evening. Was it sold? Damaged? Moved to another store? Mistyped?',
						'The table only knows “3”. Every change wrote over the one before it, so nobody can say what happened, or check that the count is right. A stock system needs a history, not just a number.',
					],
				},
				{
					title: 'A spreadsheet inside a request',
					show: simpleParts,
					journey: 'gr-sell',
					draw: ['gr-import'],
					current: [['web-app', 'gr-server']],
					set: { only: ['gr-browse', 'gr-sell', 'gr-import'] },
					facts: [
						{ busy: 'gr-server' },
						{ succeed: 'gr-sell', label: 'Sales that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Most spreadsheets are small, like Priya’s count of 2,000 products. But one can hold 100,000 rows, and the server reads and applies the whole file before it answers: about 40 seconds of work. An ordinary request takes a hundredth of a second.',
						'Now say every spreadsheet were a big one: about one a minute, across all 400 businesses. It’s a worst case, but a design must survive it. The server is applying a spreadsheet most of the time, and has more work than it can do. Some of Sameer’s sales fail, because of someone else’s file.',
						'And the browser that sent it gave up long before 40 seconds. Did the import work? Half of it? If the server restarts in the middle, half a file is applied, and nobody knows which half.',
					],
					see: ['waiting'],
				},
				{
					title: 'Telling the business, inside the sale',
					show: [...simpleParts, 'webhook-endpoint'],
					journey: 'gr-sell',
					current: [['gr-server', 'webhook-endpoint']],
					set: { ...simple, down: ['webhook-endpoint'] },
					facts: ['succeed', 'wait'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'When a sale takes a product low, about 1 sale in 10, the server tells **Business’s system** before it answers. Now that system is down.',
						'Those sales wait 2 seconds for an answer that never comes, then fail. Worse, the count was already written. Sameer sees an error for a sale that happened, and rings it up again.',
						'A slow system belonging to someone else is now slowing down the tills.',
					],
				},
				{
					title: 'What has to change',
					show: simpleParts,
					journey: 'gr-sell',
					set: simple,
					body: [
						'Each problem has its own fix, and each gets a lesson later. Here they are in one place.',
					],
					compare: {
						title: 'What broke, and what fixes it',
						rows: [
							[
								'Two tills, one jar',
								'Let the database do the sum, with a rule that stock can’t go below zero.',
							],
							[
								'Why is it 3?',
								'Keep every change, in the same transaction as the count.',
							],
							['A sale sent twice', 'A key for each sale, so a retry counts once.'],
							[
								'A spreadsheet inside a request',
								'Answer at once, and apply it in the background.',
							],
							[
								'Telling the business',
								'Save the message with the sale, and send it from the background.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the one-server design, with a big spreadsheet arriving about once a minute. Push the traffic up or down, and watch how the sales depend on it.',
				journey: 'gr-sell',
				set: { only: ['gr-browse', 'gr-sell', 'gr-import'] },
			},
		},
		{
			id: 'modules',
			title: 'One program, split into modules',
			summary:
				'Microservices, one big program, or one program split into modules: why Stockroom chose modules, what runs in the background, and how one setting can split it later.',
			steps: [
				{
					title: 'The modules',
					show: modules,
					journey: 'browse',
					draw: ['sell', 'receive', 'import'],
					copies: true,
					facts: ['succeed', 'wait'],
					body: [
						'Behind the **API** are four modules: **Products**, **Stock**, **Transfers** and **Imports**. Each owns its own routes and its own tables. The real code has a few more, like sign-in, stores, low-stock alerts and webhooks, built the same way.',
						'They aren’t separate services. They run in one Node program and call each other as plain functions, and they share one database, **PostgreSQL**.',
					],
					see: ['monolith-microservices'],
				},
				{
					title: 'Why not microservices?',
					show: modules,
					journey: 'sell',
					current: [
						['api', 'stock'],
						['stock', 'postgres'],
					],
					body: [
						'A sale changes the count, adds a line to the history, and may save a low-stock alert. All three must happen together, or not at all. In one database, that’s one transaction.',
						'Split stock, history and low-stock alerts into three services with three databases, and that one transaction becomes three network calls, any of which can fail after the others worked. Fixing that needs sagas and compensating steps: real work, for a problem a small app doesn’t have to have.',
						'Microservices pay off when many teams need to ship and scale their parts separately. Stockroom has one team, and runs on one free server.',
					],
					compare: {
						title: 'How to split a program',
						rows: [
							[
								'One big program',
								'Simplest to start. Anything can call anything, so it gets hard to change safely as it grows.',
							],
							[
								'One program, split into modules',
								'Each module owns its code and data, but changes can still share a transaction, and there’s one thing to deploy. The lines between modules are kept by review, not by the network.',
							],
							[
								'Microservices',
								'Each service is deployed and scaled by its own team. Calls go over the network, and a change across services needs sagas. Worth it when many teams get in each other’s way.',
							],
						],
					},
					see: ['sagas'],
				},
				{
					title: 'Work nobody waits for',
					show: [...modules, ...background, 'webhook-endpoint'],
					journey: 'import',
					draw: ['sell'],
					current: [
						['redis', 'import-worker'],
						['redis', 'webhook-sender'],
					],
					body: [
						'Some work is too slow, or too unreliable, to do while someone waits. The **Import worker** applies spreadsheets. The **Outbox relay** picks up events saved with a change, like a low-stock alert, and the **Webhook sender** delivers them to **Business’s system**, trying again if it doesn’t answer.',
						'**Redis** carries their jobs: a queue the workers take from. It also carries an import’s progress back to the browser.',
					],
					see: ['message-queues'],
				},
				{
					title: 'PostgreSQL remembers, Redis delivers',
					show: ['api', 'imports', 'import-worker', 'outbox-relay', 'postgres', 'redis'],
					journey: 'import',
					current: [
						['imports', 'postgres'],
						['imports', 'redis'],
					],
					body: [
						'One rule runs through the whole design: **PostgreSQL** is the one source of truth. Stock, its history, sessions, imports and events waiting to be sent all live there.',
						'**Redis** only delivers work and passes on progress. If it loses a job, PostgreSQL still has the import or the event, and a sweep, a check that runs every couple of minutes, queues it again. Losing Redis delays work, but loses nothing.',
					],
				},
				{
					title: 'One program, three roles',
					show: everything,
					journey: 'sell',
					draw: otherJourneys,
					copies: true,
					body: [
						'The workers run in the same program as the API too. One setting, ROLE, picks what a copy of the program runs: “all” runs everything, “api” only answers requests, and “worker” only does the background work.',
						'On free hosting, there’s one small server, so it runs “all”. With paid hosting, the same code can run as separate API and worker servers, each scaled on its own, with no code changes. PostgreSQL and Redis are the only things between them.',
					],
					compare: {
						title: 'Where the background work runs',
						rows: [
							[
								'ROLE=all',
								'Everything in one program. Cheapest, but a big import competes with requests for the CPU.',
							],
							[
								'ROLE=api and ROLE=worker',
								'Separate servers. Imports can’t slow down the tills, and each side grows on its own.',
							],
						],
					},
				},
				{
					title: 'The whole design',
					show: everything,
					journey: 'sell',
					draw: otherJourneys,
					copies: true,
					facts: ['succeed', 'wait', { busy: 'api' }],
					body: [
						'Here’s the whole design on an ordinary day. Every journey works, and nothing is close to full.',
						'Next, the business itself: many of them share this one program and this one database. Then we follow one sale through it.',
					],
					compare: {
						title: 'Each part, in a line',
						rows: [
							['Web app', 'Where Priya and Sameer work, in a browser.'],
							[
								'API',
								'The front door: who’s asking, is the input right, has this been sent before?',
							],
							[
								'Products, Stock, Transfers, Imports',
								'Modules, each owning its own data.',
							],
							['Import worker', 'Applies spreadsheets in the background, in chunks.'],
							[
								'Outbox relay, Webhook sender',
								'Send events on, without holding up a sale.',
							],
							['PostgreSQL', 'The one source of truth.'],
							['Redis', 'Delivers jobs and progress. Losing it loses nothing.'],
							[
								'Business’s system',
								'Green Basket’s own system, told about low stock.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on this design, on an ordinary day. Follow each journey, and notice which ones Sameer waits for and which happen in the background.',
				journey: 'sell',
			},
		},
		{
			id: 'many-businesses',
			title: 'Many businesses, one database',
			summary:
				'Keeping hundreds of businesses apart in one database: the three ways to do it, why the session decides the business, sessions instead of JWTs, and owners and staff.',
			steps: [
				{
					title: 'How far apart to keep them',
					show: ['web-app', 'api', 'products', 'stock', 'postgres'],
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'Green Basket is one of 400 businesses using Stockroom. Each is a tenant: its stores, products, stock, history and staff belong to it, and no one else may see them.',
						'There are three ways to keep tenants apart in a database. Stockroom uses the cheapest: one set of tables for everyone, with a business id on every row.',
					],
					compare: {
						title: 'How far apart to keep tenants',
						rows: [
							[
								'A database for each',
								'The strongest wall, and easy to move or delete one. But hundreds of databases to run and update: far past a free plan.',
							],
							[
								'A schema for each',
								'One database, with its own set of tables for each business. Every change to the tables runs hundreds of times.',
							],
							[
								'Shared tables, a business id on every row',
								'One set of tables, cheap to run. Every query must filter by business, and one that forgets leaks data. Stockroom’s choice.',
							],
						],
					},
					see: ['authorization'],
				},
				{
					title: 'The session decides',
					show: ['web-app', 'api', 'postgres'],
					journey: 'browse',
					current: [['api', 'postgres']],
					body: [
						'No request ever says which business it’s for. The API looks up the person’s session, and the session says: Priya, of Green Basket, an owner.',
						'If a request could name its business, anyone could change the name and read someone else’s stock. So the one thing a request can’t choose is whose data it gets.',
					],
					example: {
						says: 'What the API finds from Priya’s session cookie.',
						data: { user: 'Priya', business: 'Green Basket', role: 'owner' },
					},
				},
				{
					title: 'Someone else’s product looks like nothing',
					show: ['web-app', 'api', 'products', 'postgres'],
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'Every query filters by the session’s business, even a lookup of one product by its id. So a product id from another business gets “not found”, exactly like an id that doesn’t exist.',
						'Not “forbidden”: that would tell a curious user the id is real. And tests try to cross the line: one business tries to read, edit, archive and change the stock of another’s product, and to use another’s store.',
					],
					example: {
						says: 'Priya asks for a product that belongs to another business.',
						data: {
							request: 'GET /api/products/9c1e…',
							query: '… WHERE id = 9c1e… AND business = Green Basket',
							answer: '404 not found',
						},
					},
				},
				{
					title: 'A wall in the database itself',
					show: ['api', 'postgres'],
					journey: 'browse',
					body: [
						'Filtering in every query works only if no query ever forgets. PostgreSQL can add a second wall, row-level security: the database itself hides other businesses’ rows, whatever the query says.',
						'It’s on Stockroom’s list, not built yet. It needs every request to run in a transaction that first tells the database which business it is, which touches every query in the app. Until then, the filter and the tests are the wall.',
					],
				},
				{
					title: 'Sessions, kept in the database',
					show: ['web-app', 'api', 'postgres'],
					journey: 'browse',
					current: [['api', 'postgres']],
					body: [
						'Signing in makes 32 random bytes, sent to the browser in a cookie that scripts can’t read. The database keeps only their fingerprint, a SHA-256 hash, so someone who steals the database can’t use it to sign in.',
						'Every request looks the session up: one quick read. The pay-off is that signing out, or an owner removing a staff member, works on the very next request. A session lasts 14 days, and is extended for active users no more than once a day, so it isn’t rewritten on every request.',
					],
					compare: {
						title: 'Staying signed in',
						rows: [
							[
								'A session in the database',
								'One read per request. Signing out and removing access work at once. Stockroom’s choice.',
							],
							[
								'A signed token (JWT)',
								'No read: the server checks a signature. But it can’t be taken back before it expires, without a list of revoked tokens, which is a session lookup again.',
							],
						],
					},
					see: ['authentication'],
				},
				{
					title: 'Owners and staff',
					show: ['web-app', 'api'],
					journey: 'sell',
					current: [['web-app', 'api']],
					body: [
						'Priya is an owner: she can do everything. Sameer is staff: he can see everything, change stock and handle transfers, but can’t edit products, run imports, or change stores, the team or webhooks.',
						'The **API** enforces it. The **Web app** only hides buttons the API would refuse anyway. When Priya removes someone, their sessions are deleted, so access ends on their next request, and their name stays on the history they made.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following the low-stock list. Every lookup and sale starts with the session lookup: find it on the diagram.',
				journey: 'browse',
			},
		},
		{
			id: 'one-sale',
			title: 'Follow one sale',
			summary:
				'Sameer sells the last two jars of honey: a key so it counts once, the session, the count and its history together, the other till refused, and a low-stock alert that goes out in the background.',
			steps: [
				{
					title: 'Two jars of honey',
					show: ['web-app', 'api'],
					journey: 'sell',
					current: [['web-app', 'api']],
					body: [
						'It’s Tuesday afternoon at MG Road. Sameer rings up two jars of honey, product HNY-500. When he opened the sale form, his screen made a key for this sale, and the key goes with it.',
						'If the network drops and the screen sends the sale again, the key says it’s the same sale.',
					],
					example: {
						says: 'What Sameer’s screen sends.',
						data: {
							request: 'POST /api/products/4e2a…/stock-adjustments',
							product: 'HNY-500, honey',
							store: 'MG Road',
							change: '−2, sold',
							'Idempotency-Key': '7f3c-9a1e',
						},
					},
				},
				{
					title: 'Who’s asking, and is it new?',
					show: ['web-app', 'api', 'postgres'],
					journey: 'sell',
					current: [['api', 'postgres']],
					body: [
						'The **API** looks up Sameer’s session: Sameer, of Green Basket, staff. Staff can change stock in any store.',
						'Then it claims the key in **PostgreSQL**. Nobody has used 7f3c-9a1e before, so this is a new sale, not a retry. If it had been used, the API would send back the first answer instead of selling again.',
					],
				},
				{
					title: 'The count and its history, together',
					show: ['api', 'stock', 'postgres'],
					journey: 'sell',
					current: [
						['api', 'stock'],
						['stock', 'postgres'],
					],
					tags: [{ text: 'Sameer waits for this', tone: 'wait' }],
					body: [
						'The **Stock** module never reads the count and writes it back. It asks the database to take 2 off, and the database does the sum while it holds the row: 2 becomes 0. In the same transaction, the sale goes into the history, with the count after it.',
						'At that moment the other till sells honey too. Its change waits for the row, then finds 0 left. A rule in the database says stock can’t go below zero, so its sale is refused, and nothing of it is saved.',
					],
					example: {
						says: 'One transaction.',
						data: {
							count: '2 → 0',
							history: 'sold −2, count after: 0, by Sameer',
							'other till': 'refused: not enough stock',
						},
					},
				},
				{
					title: 'Running low: an alert, saved with the sale',
					show: ['stock', 'postgres'],
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Honey’s reorder point is 6. Before this sale, Green Basket had 8 jars on its shelves across its three stores; now it has 6. So, still inside the same transaction, Stockroom opens a low-stock alert, and writes an event, “stock.low”, into a table called the outbox.',
						'Because it’s the same transaction, the low-stock alert exists exactly when the sale does. If the sale had been refused, there’d be none either.',
					],
				},
				{
					title: 'Telling Green Basket’s system',
					show: [
						'stock',
						'outbox-relay',
						'postgres',
						'redis',
						'webhook-sender',
						'webhook-endpoint',
					],
					journey: 'sell',
					current: [
						['stock', 'outbox-relay'],
						['outbox-relay', 'redis'],
						['webhook-sender', 'webhook-endpoint'],
					],
					facts: ['background'],
					body: [
						'Sameer already has his answer. Now the **Stock** module nudges the **Outbox relay**, which takes the new event from the outbox and queues one delivery in **Redis**.',
						'The **Webhook sender** sends it to **Business’s system**, signed so it can check it came from Stockroom. Green Basket’s system can now reorder honey.',
					],
				},
				{
					title: 'Where the time goes',
					show: everything,
					journey: 'sell',
					timeline: true,
					facts: ['wait'],
					body: [
						'Sameer waits for the session, the key, and the transaction: about two hundredths of a second here. In Stockroom’s load tests on a laptop, the middle stock change took 12 milliseconds.',
						'Everything slow or unreliable, like Green Basket’s own system, happens after he has his answer.',
					],
					see: ['latency'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following this sale. Take Business’s system down: the sale still works, and only the message about it waits.',
				journey: 'sell',
			},
		},
	],
};
