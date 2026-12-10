import type { CourseModule } from '../withCourse';

/**
 * The problem: what Stockroom must do, and how big the job is. Everything
 * behind the browser is one box here, so the work can be counted before any
 * design exists. Ids start pr-.
 */

const all = ['pr-browse', 'pr-sell', 'pr-receive', 'pr-import'];
const everything = { only: all };
const asks = (id: string, name: string, rps: number, label: string) => ({
	id,
	name,
	description: name,
	rps,
	hops: [{ from: 'web-app', to: 'pr-stockroom', label }],
});

export const problem: CourseModule = {
	parts: [
		{
			id: 'pr-stockroom',
			name: 'Stockroom, end to end',
			kind: 'service',
			layer: 'services',
			summary:
				'Everything behind the browser, drawn as one box for now: the server, the database and the work done in the background. The rest of the course opens it up.',
			why: 'Before choosing any parts, count what has to happen, and what must never go wrong.',
			onFailure: 'Nobody can see or change their stock.',
			scaling: 'That’s what the rest of the course is about.',
			capacityPerInstance: 100_000,
			instances: 1,
			latencyMs: 10,
		},
	],
	journeys: [
		asks('pr-browse', 'Look things up', 20, 'What’s running low?'),
		asks('pr-sell', 'Change stock', 5, 'Sold 2 jars of honey'),
		asks('pr-receive', 'Receive a transfer', 0.05, '18 of 20 jars arrived'),
		asks('pr-import', 'Import a spreadsheet', 0.02, 'Here’s this week’s count'),
	],
	lessons: [
		{
			id: 'what-and-how-big',
			title: 'What it must do, and how big',
			summary:
				'What a stock app for small shops must do, the promises it makes, and the napkin maths: a few changes a second, and a free database that fills up.',
			steps: [
				{
					title: 'What people do',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-sell',
					draw: ['pr-browse', 'pr-receive', 'pr-import'],
					set: everything,
					body: [
						'Priya owns Green Basket, three grocery stores in Kochi: MG Road, Fort Kochi and Edappally. Sameer is a cashier at the MG Road store. They both use Stockroom, in a browser.',
						'Priya looks up what’s in stock in every store, and what’s running low. Sameer records sales, and the deliveries that come in. Stock moves between stores in a van. Once in a while, Priya uploads a spreadsheet: new prices, or a count of every shelf. And when something runs low, Stockroom tells Green Basket’s own system, which can reorder it.',
					],
					note: {
						title: 'What we leave out',
						text: 'Taking payments, the till’s own hardware, online orders and ordering from suppliers. Stockroom keeps the stock right; other systems do the rest.',
					},
				},
				{
					title: 'The promises',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-sell',
					set: everything,
					body: [
						'Stock is a number people act on. If Stockroom says there are two jars of honey and there are none, a customer is let down. If it says none and there are two, Priya orders more she doesn’t need.',
						'So before any design, write down what must always be true, even when two things happen at once, a message is lost, or a server crashes halfway.',
					],
					compare: {
						title: 'The promises',
						rows: [
							[
								'Never below zero',
								'Two tills selling the last jar at once: one sale works, the other is refused.',
							],
							[
								'Every change explained',
								'Not just “3 jars”, but every sale, delivery and count that led there.',
							],
							[
								'A retry counts once',
								'A sale sent twice, because the network dropped, is one sale.',
							],
							[
								'Each business sees only its own',
								'Many businesses share Stockroom. None can see another’s stock.',
							],
							[
								'Big files don’t hold anyone up',
								'A 100,000-row spreadsheet mustn’t slow down the tills.',
							],
							[
								'Nothing lost in a crash',
								'Half a spreadsheet applied, or a low-stock alert never sent: neither is allowed.',
							],
							[
								'Free to run',
								'The real Stockroom runs on free hosting, and must stay there.',
							],
						],
					},
				},
				{
					title: 'A few changes a second',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-sell',
					set: everything,
					facts: [
						{
							label: 'Businesses',
							value: '400',
							hint: '3 stores and 2,000 products each',
						},
						{
							label: 'Stock changes a day',
							value: '200,000',
							hint: '500 for each business',
						},
						{ rate: 'pr-sell', label: 'Stock changes, opening hours' },
					],
					body: [
						'Say 400 small businesses use Stockroom, each like Green Basket: 3 stores and about 2,000 products. Stockroom’s own design notes guess that a shop like that makes about 500 stock changes a day: sales, deliveries, damage and corrections.',
						'That’s 200,000 changes a day. Shops are open about 12 hours, which is 43,200 seconds, so about 5 changes a second. In Stockroom’s load tests, one laptop handled 600 to 800 a second. The free server is far smaller than a laptop, but 5 a second is still not much.',
					],
					see: ['napkin-math', 'throughput'],
				},
				{
					title: 'More looking than changing',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-browse',
					draw: ['pr-sell', 'pr-receive', 'pr-import'],
					set: everything,
					facts: [
						{ rate: 'pr-browse', label: 'Lookups' },
						{ rate: 'pr-receive', label: 'Transfers received' },
						{ rate: 'pr-import', label: 'Spreadsheets' },
					],
					body: [
						'People look things up far more than they change them: product lists, what’s running low, the stock in each store. Say four lookups for every change: 20 a second.',
						'Transfers and spreadsheets are rare. Say each business receives about five vans a day across its stores, and uploads about two spreadsheets a day, mostly price changes, with a full count of every shelf about once a week: 3 transfers a minute, and about one spreadsheet a minute, across all 400 businesses.',
						'But a spreadsheet is a different kind of request. Most are small, like a count of Green Basket’s 2,000 products. But one file can hold up to 100,000 rows, and touch every product in every store.',
					],
				},
				{
					title: 'How much there is to keep',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-sell',
					set: everything,
					facts: [
						{
							label: 'Stock counts',
							value: '2.4 million',
							hint: '400 × 2,000 products × 3 stores',
						},
						{
							label: 'History, a day',
							value: 'about 40 MB',
							hint: 'about 257,000 changes × 150 bytes',
						},
						{
							label: 'History, a year',
							value: 'about 14 GB',
							hint: 'and it’s never deleted',
						},
					],
					body: [
						'Every product has a count in every store: 2.4 million counts. Small, and they don’t grow much.',
						'Every change is also kept, so it can be explained later. Stockroom’s notes put one change, with its indexes, at about 150 bytes. The tills’ 200,000 changes are 30 MB a day. Counts add more: if a weekly count changes 1,000 numbers for each business, that’s about 57,000 more rows a day. Call it 40 MB a day, and about 14 GB a year. The history is what grows.',
						'The real Stockroom runs on a free database of 1 GB. That holds a few dozen real businesses for a year, not 400. So its live demo is small on purpose: each visitor gets a sample business, about 0.3 MB, deleted after a day.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'What the numbers tell us',
					show: ['web-app', 'pr-stockroom'],
					journey: 'pr-sell',
					draw: ['pr-browse', 'pr-receive', 'pr-import'],
					set: everything,
					facts: ['succeed', 'wait'],
					body: [
						'Unlike a ride-hailing app or a video service, Stockroom isn’t hard because of its traffic. Five changes a second fits on one small server.',
						'It’s hard because of what happens at the same moment: two tills selling the last jar, a sale sent twice, a server restarting halfway through a spreadsheet, a low-stock alert that must go out exactly when its sale happened. And because it must do all that for free.',
						'So this course is mostly about being correct, and the next lessons start with the simplest design that isn’t.',
					],
					compare: {
						title: 'Each kind of request, and what it needs',
						rows: [
							['Lookups: 20 a second', 'Fast lists, even with 100,000 products.'],
							[
								'Stock changes: 5 a second',
								'Never below zero, explained, and counted once.',
							],
							['Transfers: 3 a minute', 'Stock in a van belongs to neither store.'],
							[
								'Spreadsheets: about 1 a minute',
								'Up to 100,000 rows. Can’t hold anyone up, and can’t be half applied.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on Stockroom as it runs, on an ordinary day. Every journey is there: notice how few requests a second it really gets.',
				journey: 'sell',
				set: {},
			},
		},
	],
};
