import type { CourseModule } from '../withCourse';

/**
 * Work in the background: a spreadsheet answered at once and applied later,
 * an import that survives a crash halfway, and alerts that leave through an
 * outbox. These lessons use the design's own journeys.
 */

const upload = ['web-app', 'api', 'imports', 'postgres', 'redis'];
const pipeline = ['web-app', 'api', 'imports', 'import-worker', 'postgres', 'redis'];
const delivery = [
	'web-app',
	'api',
	'stock',
	'outbox-relay',
	'postgres',
	'redis',
	'webhook-sender',
	'webhook-endpoint',
];

export const background: CourseModule = {
	lessons: [
		{
			id: 'imports',
			title: 'A big spreadsheet, in the background',
			summary:
				'Answer the upload at once and do the work later. PostgreSQL records the work and Redis only delivers it, progress reaches the browser live, and one business’s file can’t starve another’s.',
			steps: [
				{
					title: 'What’s in a spreadsheet',
					show: ['web-app', 'api', 'imports'],
					journey: 'import',
					current: [['web-app', 'api']],
					body: [
						'Shops keep their products and counts in spreadsheets, so Stockroom takes them in: a CSV or Excel file, up to 100,000 rows and 20 MB. Each row is one product: its code, name, category, price and reorder point, and a column for its count in each store.',
						'An empty entry means “leave it as it is”. A count is what’s on the shelf, not a change. Priya’s weekly count of all three stores is 2,000 rows, one for each product.',
					],
					example: {
						says: 'One row of Priya’s file.',
						data: {
							sku: 'HNY-500',
							name: 'Wild honey, 500 g',
							reorder_point: '6',
							'stock:MGR': '6',
							'stock:FTK': '3',
							'stock:EDP': '3',
						},
					},
				},
				{
					title: 'Answer now, work later',
					show: upload,
					journey: 'import',
					current: [
						['imports', 'postgres'],
						['imports', 'redis'],
					],
					facts: ['wait'],
					body: [
						'The upload does only three quick things. It takes a fingerprint of the file. It saves the file and an import record in **PostgreSQL**, in one transaction. And it puts a job on the queue in **Redis**, named after the import. Then it answers “accepted”: the work hasn’t happened yet.',
						'Here, Priya’s small file gets its answer in about 50 milliseconds. In Stockroom’s tests, even a 6 MB file of 100,000 rows was answered in about 280 milliseconds. Reading the rows happens later, in the worker.',
					],
					compare: {
						title: 'Where slow work can run',
						rows: [
							[
								'Inside the request',
								'Simplest. The browser waits and gives up, and a restart leaves half a file applied.',
							],
							[
								'In the server, after answering',
								'Quick answer, but a restart loses the work, and nobody knows it was lost.',
							],
							[
								'A queue and a worker, with the work recorded first',
								'Quick answer, nothing lost, workers can grow separately. Stockroom’s choice.',
							],
						],
					},
					see: ['waiting', 'message-queues'],
				},
				{
					title: 'A sweep for lost jobs',
					show: pipeline,
					journey: 'import',
					current: [
						['imports', 'postgres'],
						['redis', 'import-worker'],
					],
					body: [
						'The import lives in PostgreSQL; Redis only hands the job to a worker. So a sweep, a check that runs every couple of minutes in every worker, looks for unfinished imports that haven’t moved for two minutes, and queues them again. Because the job is named after the import, queuing it again does nothing while it’s still there. It only rescues jobs the queue really lost.',
						'The import record is doing the job of an outbox: saved in the same transaction as the work it describes, and delivered later.',
					],
				},
				{
					title: 'Redis is down',
					show: upload,
					journey: 'import',
					current: [['imports', 'redis']],
					set: { down: ['redis'] },
					facts: ['succeed', { degraded: 'import', label: 'Saved, waiting for Redis' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now Redis is down. The upload waits at most 3 seconds for the queue, then answers anyway: the file and the import are safe in PostgreSQL. When Redis is back, the sweep queues the job.',
						'Uploads still work, and so does everything else in the shop. Imports wait, and their progress bar falls back to asking every few seconds.',
					],
					see: ['failing-gracefully'],
				},
				{
					title: 'Watching it move',
					show: pipeline,
					journey: 'import',
					current: [
						['import-worker', 'redis'],
						['redis', 'imports'],
					],
					body: [
						'After each chunk, the worker publishes how far it has got on one Redis channel. Each API server listens to that channel once, and passes each update to every browser watching that import, through server-sent events: a response that stays open and gets a line of news now and then.',
						'Each update is the whole summary, not just what changed, so a browser that misses one loses nothing. A browser that reconnects starts from the state in PostgreSQL. And the page also asks slowly by itself, as a safety net.',
					],
					compare: {
						title: 'Getting progress to the browser',
						rows: [
							[
								'Asking every few seconds',
								'Simplest. Late by up to the interval, and many empty answers.',
							],
							[
								'Server-sent events',
								'One open response, news flows one way. Works through ordinary proxies, reconnects by itself, and carries the session cookie. Stockroom’s choice.',
							],
							['WebSockets', 'Both ways at once. More than progress needs.'],
						],
					},
					see: ['real-time'],
				},
				{
					title: 'One at a time, for each business',
					show: pipeline,
					journey: 'import',
					current: [['redis', 'import-worker']],
					body: [
						'If one business uploads ten big files, the others shouldn’t wait behind all ten. So each business gets one running import at a time. A unique index in PostgreSQL allows only one import “processing” for each business.',
						'When a worker picks up a second import for a business that already has one running, it puts the job back with a short delay, without counting it as a failed try, and moves on to another business’s work.',
					],
				},
				{
					title: 'Bad rows, and bad files',
					show: pipeline,
					journey: 'import',
					body: [
						'A row with a bad price or a negative count is skipped, and reported with its row number and column. The rest of the file still imports. Priya downloads the problems as a spreadsheet, fixes them, and uploads again.',
						'A problem with the file itself, like no product code column or a store code that doesn’t exist, fails the import before anything is written. And the same file uploaded again while the first is still waiting or running, from a double-click, gets the same import, not a second one.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following an import. Take Redis down: uploads still work, and only the background work waits.',
				journey: 'import',
			},
		},
		{
			id: 'crash-halfway',
			title: 'Surviving a crash halfway',
			summary:
				'Chunks of 1,000 rows, each saved with its checkpoint. A worker killed at 32,000 rows, two workers on one import, and why counts, not changes, make running a row twice harmless.',
			steps: [
				{
					title: 'Halfway through',
					show: pipeline,
					journey: 'import',
					current: [['import-worker', 'postgres']],
					body: [
						'A 100,000-row file takes the worker about 40 seconds. In that time a lot can happen: a deploy, a crash, running out of memory. On free hosting, the server even goes to sleep when nobody’s using it.',
						'Two things must never happen. A row applied twice, so stock is counted twice. Or a row skipped, so the count is wrong and nobody knows.',
					],
				},
				{
					title: 'Chunks, each with its checkpoint',
					show: pipeline,
					journey: 'import',
					current: [['import-worker', 'postgres']],
					body: [
						'The worker applies the file 1,000 rows at a time. Each chunk’s products, counts, history rows and problems are saved in one transaction, together with the checkpoint: how many rows are done.',
						'So the checkpoint is never ahead of the work, or behind it. After a crash, the next try reads the checkpoint and skips exactly the rows that were saved.',
					],
					example: {
						says: 'One chunk of a 100,000-row file, in one transaction.',
						data: {
							rows: '32,001 to 33,000',
							'stock changes': '2,961',
							'history rows': '2,961',
							problems: '2 rows skipped',
							checkpoint: '32,000 → 33,000',
						},
					},
					see: ['batch-stream'],
				},
				{
					title: 'Killed at 32,000',
					show: pipeline,
					journey: 'import',
					current: [['redis', 'import-worker']],
					set: { down: ['import-worker'] },
					facts: ['succeed', { backlog: 'import-worker' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Here the worker is gone. Uploads still work, and the jobs wait in the queue. Nothing in the shops notices.',
						'Stockroom tested exactly this: the server was killed outright at 32,000 of 100,000 rows. It was restarted, the import carried on from its checkpoint about a minute later, and it finished. In that run, its 197,463 stock changes matched its history rows exactly, and no count was changed twice.',
					],
				},
				{
					title: 'Why about a minute',
					show: ['import-worker', 'redis'],
					journey: 'import',
					current: [['redis', 'import-worker']],
					body: [
						'The queue, BullMQ, can’t tell a dead worker from a slow one straight away. It waits for the worker’s hold on the job, 30 seconds, to run out, and looks for stalled jobs every 30 seconds. Shorter would be faster, but costs more Redis commands, and the free Redis has a monthly limit. On the free plan, it looks every 2 minutes instead.',
						'A deploy is kinder than a crash. On the signal to stop, the worker finishes its chunk and hands the import straight back to the queue, so another worker carries on at once.',
					],
				},
				{
					title: 'Two workers, one import',
					show: pipeline,
					journey: 'import',
					current: [['import-worker', 'postgres']],
					body: [
						'What if the queue thinks a worker is dead, hands its job to another, and the first was only slow? Now two workers run the same import.',
						'The checkpoint guards against it. Before saving a chunk, a worker checks that the checkpoint still says what it read at the start. If another worker has moved it on, this one stops without writing anything. A checkpoint used like this is a fencing token. Stockroom tested it with two workers on one import.',
					],
					see: ['leader-failover'],
				},
				{
					title: 'Counts, not changes',
					show: pipeline,
					journey: 'import',
					body: [
						'A count says what’s on the shelf. So the import sets the count, and writes the difference to the history. Run the same row again, and the difference is zero: nothing is written. Products are only updated when a field really changed.',
						'So even running a chunk twice is harmless. In Stockroom’s tests, importing the same 100,000-row file a second time made 0 changes, in about 6 seconds.',
						'There’s one catch, and it’s on purpose: a count overwrites sales made after the count was taken. That’s what a count means, and the history shows the correction. A more careful design would record when the count was taken, and apply later sales on top of it.',
					],
				},
				{
					title: 'A thousand rows in a few statements',
					show: pipeline,
					journey: 'import',
					current: [['import-worker', 'postgres']],
					body: [
						'A chunk isn’t 1,000 separate updates. Its rows go to PostgreSQL as one JSON value, unpacked inside the database, and a fixed handful of statements apply them all. Locks are taken in the same order as everyone else’s.',
						'Measured on a laptop, on a fresh database: a 100,000-row import takes about 40 seconds, about 2,500 rows a second, and makes 296,761 stock changes. Each try reads the file from the start, which is cheap next to writing.',
					],
					compare: {
						title: 'Making a long job safe to stop',
						rows: [
							[
								'One big transaction',
								'All or nothing. But a crash near the end throws away everything, and it holds locks for the whole run.',
							],
							[
								'Row by row',
								'Easy to resume, but very slow: one trip to the database per row.',
							],
							[
								'Chunks, each saved with a checkpoint',
								'Resumes exactly, holds locks briefly, and fast. Stockroom’s choice.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens with the import worker down: uploads still work, and imports pile up in the queue. Bring the worker back, and the pile stops growing.',
				journey: 'import',
				set: { down: ['import-worker'] },
			},
		},
		{
			id: 'telling-the-shop',
			title: 'Telling the business’s system',
			summary:
				'Why “save, then send” loses or invents events, and the outbox that fixes it. A relay that never queues an event twice, webhooks that arrive at least once and in any order, signed, and kept off private networks.',
			steps: [
				{
					title: 'Save, then send',
					show: delivery,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'When a sale takes honey low, Green Basket’s system should hear about it. The obvious way: save the sale, then send the message. It goes wrong in two ways.',
						'Save, then crash before sending: the message is lost. Or send first, then the save fails: the business is told about a sale that never happened. No transaction can cover PostgreSQL and someone else’s server.',
					],
					see: ['sagas'],
				},
				{
					title: 'The outbox',
					show: ['api', 'stock', 'postgres'],
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Instead, the event is saved as a row in an outbox table, in the same transaction as the sale. If the sale is saved, so is the event. If it’s undone, so is the event. Stockroom’s tests check both.',
						'Sending is somebody else’s job, later. Stock running low and recovering, transfers sent and received, and imports finishing all go out this way.',
					],
					example: {
						says: 'The sale’s transaction.',
						data: {
							count: 'honey at MG Road: 2 → 0; on all shelves: 8 → 6',
							history: 'sold −2',
							'low-stock alert': 'honey: opened',
							outbox: 'stock.low: honey, 6 left in all stores',
						},
					},
					compare: {
						title: 'Ways to send an event with a change',
						rows: [
							['Save, then send', 'Simple, and loses or invents events.'],
							[
								'An outbox table, and a relay',
								'The event is saved with the change, and sent later. Stockroom’s choice.',
							],
							[
								'Read the database’s own change log',
								'Change data capture, with a tool like Debezium. No outbox table, but another system to run.',
							],
						],
					},
				},
				{
					title: 'Alerts look at the state',
					show: ['stock', 'postgres'],
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'After any change to stock, one SQL statement compares each changed product’s total, across all its stores, with its reorder point. It opens a low-stock alert for anything at or below it, and closes the ones that recovered, writing “stock.low” or “stock.restocked” as it goes.',
						'Only one low-stock alert can be open for a product at a time. So while honey stays low, each further sale doesn’t open another: Green Basket hears once that it’s low, and once that it’s back.',
					],
				},
				{
					title: 'The relay',
					show: delivery,
					journey: 'sell',
					current: [
						['stock', 'outbox-relay'],
						['outbox-relay', 'postgres'],
						['outbox-relay', 'redis'],
					],
					body: [
						'After every stock change, the **Outbox relay** is nudged. It takes a batch of unsent events, makes one delivery for each business system that wants them, and marks the events sent, all in one transaction.',
						'It takes the batch with FOR UPDATE SKIP LOCKED: rows another relay has already taken are skipped, not waited for. So several relays can run at once, and each delivery can exist only once.',
						'If a nudge is lost, a slow sweep finds the events anyway: every 30 seconds, or every 30 minutes on free hosting, so the free database can sleep.',
					],
					see: ['message-queues'],
				},
				{
					title: 'At least once, in any order',
					show: ['webhook-sender', 'webhook-endpoint'],
					journey: 'sell',
					current: [['webhook-sender', 'webhook-endpoint']],
					body: [
						'Green Basket’s system may get an event twice: if it answered just after Stockroom stopped waiting, it gets it again. So every event carries an id, and the receiver ignores ids it has seen.',
						'Events can also arrive out of order, because a retry can overtake. So each one says the state, “honey: 6 left”, not the change, “−2”, and the time it was made. The receiver keeps only the newest, so a late event can’t undo a newer one.',
					],
					see: ['webhooks'],
				},
				{
					title: 'Signed, and kept off private networks',
					show: ['webhook-sender', 'webhook-endpoint'],
					journey: 'sell',
					current: [['webhook-sender', 'webhook-endpoint']],
					body: [
						'Each request is signed, the way Stripe signs its webhooks: an HMAC of the time and the body, made with a secret only Stockroom and the business know. The receiver checks it, and refuses old times, so a recorded request can’t be replayed.',
						'And the address is chosen by a user, but called by Stockroom’s server. Pointed at a private address, it could reach things inside the hosting network. So the address must be public https, checked when it’s saved and again at the moment of connecting, and redirects aren’t followed.',
					],
					example: {
						says: 'What arrives at Green Basket’s system.',
						data: {
							'Stockroom-Event-Id': 'a 36-character id',
							'Stockroom-Signature': 't=1796896800,v1=5f2b…',
							body: 'stock.low: honey, 6 left in all stores',
						},
					},
					see: ['encryption-secrets'],
				},
				{
					title: 'Green Basket’s system is down',
					show: delivery,
					journey: 'sell',
					current: [['webhook-sender', 'webhook-endpoint']],
					set: { down: ['webhook-endpoint'] },
					facts: ['succeed', 'background'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now **Business’s system** is down. Every sale still works: none of them waits for it. Only the messages to it fail.',
						'Each delivery is tried 8 times over about 20 minutes, waiting longer each time, and every try is recorded for Priya to see. After that, it’s marked failed. A broken system at one business holds up no one else’s.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with Business’s system down. Sales are untouched: follow one, then bring the system back.',
				journey: 'sell',
				set: { down: ['webhook-endpoint'] },
			},
		},
	],
};
