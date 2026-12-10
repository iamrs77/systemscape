import type { CourseModule } from '../withCourse';

/**
 * Running for free, parts going down, and growing past free hosting: busy
 * days, more API servers, a bigger database and a read copy for the lists
 * (gw-replica, read by gw-browse).
 */

const modules = ['web-app', 'api', 'products', 'stock', 'transfers', 'imports', 'postgres'];
const everything = [
	...modules,
	'import-worker',
	'outbox-relay',
	'webhook-sender',
	'redis',
	'webhook-endpoint',
];
const allJourneys = ['browse', 'import', 'receive'];
const tenTimes = { traffic: 10, copies: { api: 3 } };
const withCopy = { ...tenTimes, only: ['gw-browse', 'sell', 'receive', 'import'] };

export const running: CourseModule = {
	parts: [
		{
			id: 'gw-replica',
			name: 'PostgreSQL read copy',
			kind: 'database',
			layer: 'data',
			summary:
				'A read copy of the database that follows every change a moment later, and only answers reads.',
			why: 'Lists are most of the reads. A read copy can answer them, and leave the main database for changes.',
			onFailure: 'Lists go back to the main database.',
			scaling: 'More read copies, for more reads.',
			capacityPerInstance: 300,
			instances: 1,
			latencyMs: 4,
		},
	],
	journeys: [
		{
			id: 'gw-browse',
			name: 'Find what’s running low, from a read copy',
			description:
				'The same low-stock list, with the session still checked in the main database and the page read from a read copy.',
			rps: 20,
			hops: [
				{ from: 'web-app', to: 'api', label: 'Ask for low-stock products' },
				{ from: 'api', to: 'postgres', label: 'Check who’s signed in' },
				{ from: 'api', to: 'products', label: 'List the low-stock products' },
				{ from: 'products', to: 'gw-replica', label: 'Read one page, from the copy' },
			],
		},
	],
	lessons: [
		{
			id: 'running-free',
			title: 'Running for free, and parts going down',
			summary:
				'A server that sleeps, a database that sleeps, and a monthly limit on Redis commands, each with a choice that copes. A sample business for every visitor, and what happens when each part goes down.',
			steps: [
				{
					title: 'Three free plans',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					facts: [
						{
							label: 'Server (Render)',
							value: '512 MB',
							hint: 'sleeps after 15 quiet minutes',
						},
						{
							label: 'PostgreSQL (Neon)',
							value: '1 GB',
							hint: '100 compute-hours a month',
						},
						{ label: 'Redis (Upstash)', value: '500,000', hint: 'commands a month' },
					],
					body: [
						'The real Stockroom runs for nothing, with no card on file, on three free plans: one small server for the whole program, a PostgreSQL database and a Redis.',
						'Each plan was chosen for what it keeps. Render’s own free database is deleted after 30 days, so the database is Neon. Render’s free Redis keeps everything in memory and loses the queues on a restart, so Redis is Upstash, which keeps them on disk. AWS was ruled out: new accounts get a trial that runs out, not a free plan that lasts.',
					],
				},
				{
					title: 'Asleep',
					show: everything,
					journey: 'sell',
					body: [
						'After 15 minutes without a visit, the server goes to sleep. The next visitor waits about a minute while it wakes up. That’s the price of free, and the README says so.',
						'On free hosting, a restart in the middle of something is normal, not rare. Before sleeping, the server stops taking new requests, gives the ones in progress 5 seconds, and the import worker finishes its chunk and hands its import back to the queue. When the server wakes, it carries on from the checkpoint.',
						'And don’t point an uptime checker at it: a service that visits a site every few minutes to see it’s up. It would keep the server awake all month, and the database with it.',
					],
				},
				{
					title: 'Counting Redis commands',
					show: ['import-worker', 'webhook-sender', 'redis'],
					journey: 'import',
					current: [['redis', 'import-worker']],
					facts: [
						{
							label: 'Asking every 5 s',
							value: 'over 1 million',
							hint: 'a month, two workers awake all month',
						},
						{
							label: 'Asking every 60 s',
							value: '≈ 315,000',
							hint: 'a month, the same two workers',
						},
						{ label: 'The limit', value: '500,000', hint: 'commands a month' },
					],
					body: [
						'An idle worker keeps asking Redis whether there’s work. BullMQ asks every 5 seconds by default. Two workers awake all month would ask well over a million times: more than twice the free allowance, on their own.',
						'So the workers ask every 60 seconds, and check for stalled jobs every 2 minutes: about 7 commands a minute. Even awake for all of Render’s 750 hours, that’s 750 × 60 × 7 ≈ 315,000. A waiting worker still gets a new job the moment it arrives: the 60 seconds is only how long it waits before asking again.',
					],
				},
				{
					title: 'Letting the database sleep',
					show: ['api', 'import-worker', 'outbox-relay', 'postgres'],
					journey: 'sell',
					current: [['outbox-relay', 'postgres']],
					body: [
						'Neon’s database sleeps after 5 minutes without a query, and the plan counts the hours it’s awake. The safety nets, the sweeps that rescue lost jobs and the outbox’s slow check, would keep it awake if they ran every 30 seconds.',
						'So on the free plan they run every 30 minutes. Real work makes its own queries straight away, so nothing normally waits for them. An awake but idle server lets the database sleep 25 minutes in every 30. Neon counts compute-hours: hours awake times the database’s size, and Stockroom’s is set to a quarter size. Awake 5 minutes in every 30, for all 750 of Render’s hours, is 125 hours; a quarter of that is about 31 compute-hours a month from the timers, plus whatever real visits use, of the 100 allowed. The cost: a lost job is noticed later.',
					],
				},
				{
					title: 'A sample business for every visitor',
					show: ['web-app', 'api', 'postgres'],
					journey: 'browse',
					body: [
						'Pressing “Try the demo” makes a private sample business, with 136 products, deleted with everything in it after 24 hours. So visitors can’t spoil the demo for each other, and the free database can’t fill up.',
						'It has limits, because someone will script it: 10 demos an hour from one address, and at most 100 at once, then “try again shortly”. Demo spreadsheets are capped at 2,000 rows, and sign-ups are off. Each sample business takes about 0.3 MB.',
					],
				},
				{
					title: 'PostgreSQL is down',
					show: everything,
					journey: 'sell',
					draw: ['browse'],
					set: { down: ['postgres'] },
					facts: ['succeed', { succeed: 'browse', label: 'Lookups that work' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Everything else in this lesson degrades gracefully. This doesn’t: without **PostgreSQL**, nothing works, because it’s the one source of truth.',
						'But nothing is ever half saved. Every change happened completely, or not at all. When the server starts before the database is awake, it keeps trying for 30 seconds before giving up. And when the hosted database drops an idle connection, a new one is opened on the next request instead of the program crashing.',
						'And because it’s the one source of truth, it needs a way back from the worst day: backups that can be restored to any moment, and on paid hosting, a standby database ready to take over. How much could be lost, and how long the way back takes, are choices to write down before that day.',
					],
					see: ['disaster-recovery'],
				},
				{
					title: 'When each part goes down',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'Each part fails differently, and the design decides how. Most failures delay work; only PostgreSQL stops it.',
					],
					compare: {
						title: 'What happens when',
						rows: [
							[
								'Redis is down',
								'Uploads and everything in the shops work. Imports and low-stock alerts wait, saved in PostgreSQL.',
							],
							[
								'The import worker dies',
								'Imports wait, then carry on from their checkpoint. Nothing else notices.',
							],
							[
								'Business’s system is down',
								'Sales work. Messages to it are tried for about 20 minutes, then marked failed.',
							],
							[
								'The server sleeps or restarts',
								'Requests in progress get 5 seconds; imports are handed back and resume.',
							],
							['PostgreSQL is down', 'Nothing works, and nothing is half saved.'],
						],
					},
					see: ['failing-gracefully'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day. Take each part down in turn, Redis, the import worker, Business’s system, PostgreSQL, and see which journeys notice.',
				journey: 'sell',
			},
		},
		{
			id: 'growing-past-free',
			title: 'Busy Saturday, and growing past free',
			summary:
				'Five times the traffic fills the one free server. What to do first, in order: more API servers, workers on their own, a bigger database and a read copy, and history split by month.',
			steps: [
				{
					title: 'Busy Saturday',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					copies: true,
					set: { traffic: 5 },
					facts: [
						{ busy: 'api' },
						'succeed',
						{ succeed: 'browse', label: 'Lookups that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Every store is busy all day: five times the usual sales and lookups. The **API**, on its one small free server, has more than it can do, and about 1 sale or lookup in 5 fails.',
						'Nothing else is near full. On free hosting there’s no second server to add. On paid hosting, there is.',
					],
					see: ['bottleneck'],
				},
				{
					title: 'A second API server',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					copies: true,
					set: { traffic: 5, copies: { api: 2 } },
					facts: [{ busy: 'api' }, 'succeed'],
					body: [
						'Everything works again. Adding a second copy was almost free, because the API remembers nothing between requests. Sessions, retry keys, stock and imports are all in PostgreSQL, so any copy can answer any request.',
						'Almost: the limits on sign-in attempts are counted in each copy’s memory. With two copies, each would allow the limit, so the counters move to Redis first. That’s planned, and left off while there’s one copy, because it would add a trip to Redis to every sign-in for nothing.',
						'And look at **PostgreSQL**: with every request now getting through, it’s busy. It’s next.',
					],
					see: ['stateless', 'rate-limiting'],
				},
				{
					title: 'Workers on their own',
					show: everything,
					journey: 'import',
					draw: ['sell'],
					copies: true,
					set: { traffic: 5, copies: { api: 2 } },
					body: [
						'On one server, a big import and the tills share the same CPU. Chunks pause for the database between them, which gives requests a turn, but a busy server still feels it.',
						'So the next step is the ROLE setting: API servers that only answer requests, and a worker server that only does imports and webhooks. Same code, no changes; each side grows on its own. The sign that it’s time is the event loop’s lag: how late the program is in getting to its next task.',
					],
				},
				{
					title: 'Ten times today',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					copies: true,
					set: tenTimes,
					facts: [{ busy: 'postgres' }, 'succeed', 'wait'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'A year on, twice as many businesses, on their busiest day: ten times today’s traffic, with three API servers. Now **PostgreSQL** is the limit, and about 4 requests in 5 fail.',
						'The first sign is in Stockroom’s metrics: requests waiting for a database connection. Node isn’t the problem any more; the database is.',
					],
				},
				{
					title: 'A bigger database',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					copies: true,
					set: { ...tenTimes, bigger: { postgres: 2 } },
					facts: [{ busy: 'postgres' }, 'succeed'],
					body: [
						'The simplest fix comes first: a database server twice as big. On paid hosting, that’s a setting. Everything works again, but it’s getting busy.',
					],
					see: ['up-or-out'],
				},
				{
					title: 'A read copy for the lists',
					show: [...everything, 'gw-replica'],
					journey: 'gw-browse',
					draw: ['sell'],
					current: [['products', 'gw-replica']],
					copies: true,
					set: { ...withCopy, bigger: { postgres: 2 } },
					facts: [{ busy: 'postgres' }, { busy: 'gw-replica' }, 'succeed'],
					body: [
						'Lists are most of the reads. A **PostgreSQL read copy** follows every change a moment later, and answers them, leaving the main database for changes.',
						'The session is still checked in the main database, so signing out works at once. A list may be a fraction of a second behind, which is fine for a list, but not for deciding a sale: that stays on the main database, with its rule.',
						'After that, the cache from lesson 13: each business’s first page, labelled with a version number. And reports, like sales by day or the value of stock, should read from the read copy too, or from summary tables built in the background, so they never slow the tills.',
					],
					see: ['read-copies'],
				},
				{
					title: 'History that grows forever',
					show: ['stock', 'import-worker', 'postgres'],
					journey: 'sell',
					body: [
						'The history is only ever added to. One big import adds about 300,000 rows. An index on business, product and row keeps reading one product’s history fast however big it gets.',
						'Later, split it into one table per month, and move old months somewhere cheaper. Deleting is slow too: removing a business with 280,000 products took 108 seconds in a test, so anything big should be deleted in batches, in the background. Demo businesses are small, so Stockroom doesn’t need that yet.',
					],
					see: ['sharding'],
				},
				{
					title: 'Search across every business',
					show: ['api', 'products', 'postgres'],
					journey: 'browse',
					body: [
						'The trigram index for search covers every business’s products together. So search gets slower as the whole database grows, not just one business: when the database went from about 200,000 to 400,000 products, a search went from 10–13 ms to 19.',
						'The fix, when it matters: an index that starts with the business, so each search only looks at its own business’s products, or splitting the products table by business.',
					],
				},
				{
					title: 'Splitting by business',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'The end of the road is more than one database. Every query already filters by business, and nothing one business does needs another’s data. So the business is a natural way to split: each database holds some of the businesses, and a small lookup says which one holds which.',
						'And limits for each business, on requests and on import sizes, so one huge business can’t slow down the rest. The search above is that problem, in small.',
					],
					see: ['hot-shards'],
				},
				{
					title: 'What to watch',
					show: everything,
					journey: 'sell',
					draw: allJourneys,
					body: [
						'None of these steps should happen on a guess. Stockroom records metrics for each, and the order above is the order they’re likely to show up.',
					],
					compare: {
						title: 'Pressure, and the first fix',
						rows: [
							[
								'The API is full',
								'More API servers. Move the sign-in limits to Redis first.',
							],
							['Imports slow the tills', 'Workers on their own servers.'],
							[
								'Requests wait for a database connection',
								'A bigger database, then a read copy for lists.',
							],
							[
								'The outbox backlog grows',
								'The relay is stuck: an alert to look at, not a fix to scale.',
							],
							[
								'History in the hundreds of millions',
								'A table per month, old months archived.',
							],
							['Search slows as everyone grows', 'Index search by business first.'],
						],
					},
					see: ['observability'],
				},
			],
			tryIt: {
				text: 'Explore freely opens at ten times today’s traffic, with three API servers. Find what fills first. Adding API copies won’t help now: the database is the limit.',
				journey: 'sell',
				set: tenTimes,
			},
		},
	],
};
