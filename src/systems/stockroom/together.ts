import type { CourseModule } from '../withCourse';

/** Putting it together: the whole design as a 45-minute interview answer. */

const everything = [
	'web-app',
	'api',
	'products',
	'stock',
	'transfers',
	'imports',
	'postgres',
	'import-worker',
	'outbox-relay',
	'webhook-sender',
	'redis',
	'webhook-endpoint',
];
const allJourneys = ['browse', 'import', 'receive'];

export const together: CourseModule = {
	lessons: [
		{
			id: 'interview',
			title: 'The interview answer',
			summary:
				'“Design an inventory system for small shops”, in 45 minutes: the promises and numbers, the API, the data, the design, two deep dives, failures and growth, and the questions you’ll be asked.',
			steps: [
				{
					title: 'Start with the promises (5 minutes)',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'Ask who uses it and what they do: look up stock, sell, receive deliveries, move stock between stores, import spreadsheets, and tell the shop’s own systems about low stock. Then say what must always be true, before any boxes.',
						'Do the napkin maths out loud: 400 businesses, 500 changes a day each, 12 hours open: about 5 changes a second, 20 lookups, 40 MB of history a day. Then say what it means: traffic is small; correctness and cost are the problem.',
					],
					compare: {
						title: 'The promises',
						rows: [
							['Never below zero', 'Even with two tills at once.'],
							['Every change explained', 'A history beside every count.'],
							['A retry counts once', 'Keys on every change.'],
							['Each business sees only its own', 'The session decides.'],
							['Big files don’t hold anyone up', 'Background work, in chunks.'],
							['Nothing lost in a crash', 'Saved with the change, sent later.'],
						],
					},
				},
				{
					title: 'The API (5 minutes)',
					show: ['web-app', 'api'],
					journey: 'sell',
					current: [['web-app', 'api']],
					body: [
						'Name the calls, and say what makes each one safe. Stock changes carry a key, so a retry counts once. An upload answers “accepted”, not “done”, and progress comes back as server-sent events. Lists page by cursor.',
					],
					example: {
						says: 'The main calls.',
						data: {
							'GET /api/products?lowStock=true':
								'a page of products, and a cursor for the next',
							'POST /api/products/:id/stock-adjustments':
								'store, change, reason; Idempotency-Key header',
							'POST /api/transfers': 'send stock: out of one store, into the van',
							'POST /api/transfers/:id/receive': 'what arrived; works once',
							'POST /api/imports': 'the file → 202 Accepted, with an import id',
							'GET /api/imports/:id/events': 'progress, as server-sent events',
						},
					},
					see: ['apis'],
				},
				{
					title: 'The data (5 minutes)',
					show: ['api', 'stock', 'postgres'],
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Draw the tables that matter, and point at the rules that live in them: the count that can’t go below zero, the history that’s only added to, the unique indexes that make things happen once.',
					],
					example: {
						says: 'The tables, in one PostgreSQL database.',
						data: {
							'businesses, users, sessions':
								'users tagged with their business; each session belongs to a user',
							products: 'with a stored total, and a “low stock” column',
							'stock counts': 'one per product and store, never below zero',
							'stock history': 'only added to, with the count after each change',
							'retry keys': 'one per business and key, kept 24 hours',
							'imports, problems': 'one running per business; a checkpoint each',
							'transfers, lines': 'in transit, received or cancelled',
							'outbox, deliveries': 'events saved with their change, and each try',
						},
					},
				},
				{
					title: 'The design, drawn (10 minutes)',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					copies: true,
					facts: ['succeed', 'wait'],
					body: [
						'Draw one program split into modules, with workers beside it, one PostgreSQL and one Redis. Explain why one program: a sale, its history and its low-stock alert share one transaction, and there’s one team and one free server.',
						'Then walk one sale through it, and one import. Say which parts Sameer waits for, and which work happens after he has his answer.',
					],
				},
				{
					title: 'Two deep dives (15 minutes)',
					show: everything,
					journey: 'sell',
					draw: ['import'],
					body: [
						'Have two ready. Never below zero: the lost update, the three ways to stop it, and why one statement with a rule in the database wins. Add the lock order, and the low-stock race it also fixes.',
						'Imports: save the work before queuing it, chunks that commit with their checkpoint, the checkpoint as a fencing token, and counts instead of changes so a repeat is harmless. Quote the test: killed at 32,000 of 100,000 rows, resumed, every change matched.',
					],
				},
				{
					title: 'Failures and growth (5 minutes)',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'Go part by part: what if Redis, a worker, the shop’s system or the database goes down? Then growth, in order: more API servers, workers on their own, a bigger database, a read copy for lists, a cache, and in the end, databases split by business.',
						'End with what you’d watch: requests waiting for a database connection, the outbox backlog, waiting jobs.',
					],
				},
				{
					title: 'Questions you’ll be asked',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'Short answers to the follow-ups an interviewer is likely to ask. Each one is a lesson in this course if you want the long version.',
					],
					compare: {
						title: 'Questions, and short answers',
						rows: [
							[
								'Two tills sell the last jar. What happens?',
								'One statement does the sum while holding the row; a rule refuses below zero. One works, one is refused.',
							],
							[
								'Why not microservices?',
								'A sale, its history and its low-stock alert need one transaction. One team, one server.',
							],
							[
								'The network drops after a sale. Does a retry sell twice?',
								'No: the key is claimed first, and the first answer is sent back.',
							],
							[
								'Why not just send the webhook after saving?',
								'A crash in between loses it. The outbox saves it with the sale.',
							],
							[
								'A worker dies mid-import?',
								'The next one carries on from the last checkpoint. Nothing applied twice.',
							],
							[
								'How do you keep businesses apart?',
								'The session decides; every query filters; tests try to cross.',
							],
							[
								'Why no cache?',
								'Lists take milliseconds. A cache would add a way to show wrong stock.',
							],
							[
								'What breaks first as it grows?',
								'On the free plan, probably its one small server. Past that, the database: Stockroom’s own notes say the database, not Node, is the limit.',
							],
							[
								'A customer has the last jar, but Stockroom says 0?',
								'The sale is refused: record a correction, then sell. Some systems allow below zero instead, and flag it for a check.',
							],
							[
								'How would you hold stock for an online order?',
								'A reservation with an expiry. What can be sold is what’s on hand minus what’s held, guarded by a rule in the database the same way.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on Stockroom as it runs. Practise the answer: follow each journey out loud, then break a part and explain what happens.',
				journey: 'sell',
			},
		},
	],
};
