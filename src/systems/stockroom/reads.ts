import type { CourseModule } from '../withCourse';

/**
 * Fast lists at 100,000 products: the old list that added up every product's
 * stock (fl-browse-old), and each change that made it fast, with what it cost.
 */

const list = ['web-app', 'api', 'products', 'postgres'];
const before = { only: ['browse', 'fl-browse-old', 'sell', 'receive', 'import'] };

export const reads: CourseModule = {
	journeys: [
		{
			id: 'fl-browse-old',
			name: 'The old low-stock list',
			description:
				'The list before it was made fast: the database adds up every product’s stock, then filters, for each page.',
			rps: 1,
			hops: [
				{ from: 'web-app', to: 'api', label: 'What’s running low?' },
				{ from: 'api', to: 'postgres', label: 'Check who’s signed in' },
				{ from: 'api', to: 'products', label: 'List the low-stock products' },
				{
					from: 'products',
					to: 'postgres',
					label: 'Add up every product’s stock, then filter',
					// on a laptop, about 5 a second against 1,474 once it was fast
					work: 300,
				},
			],
		},
	],
	lessons: [
		{
			id: 'fast-lists',
			title: 'Fast lists at 100,000 products',
			summary:
				'The low-stock list went from 1.6 seconds to 6 milliseconds: a total kept by the database, a column the planner understands, pages by cursor, capped counts and trigram search. Why there’s no cache, and what it cost.',
			steps: [
				{
					title: 'The list, before',
					show: list,
					journey: 'fl-browse-old',
					current: [['products', 'postgres']],
					set: before,
					facts: [{ busy: 'postgres' }, { succeed: 'sell', label: 'Sales that work' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Stockroom’s performance work started from a business with 100,000 products. Its low-stock list took 1.6 seconds, with 10 people asking. For every page, the database added up the stock of all 100,000 products, then threw away all but the low ones.',
						'On a laptop, the database could answer about 5 of these a second, against 1,474 once it was fixed: each was about 300 times the work. Here, one big business asks once a second, and that alone fills **PostgreSQL**. Sameer’s sales, at a different business, start failing too: about 3 in 10.',
					],
					see: ['indexes'],
				},
				{
					title: 'A total, kept by the database',
					show: list,
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'So each product now keeps its total stock, in a column of its own, with an index on it. Sorting and filtering by stock read the index instead of adding anything up.',
						'Who keeps the total right? A trigger in the database: whenever counts change, it adds the changes up per product and updates the totals, in the same transaction. It runs once per statement, not once per row, so an import chunk touching 3,000 counts fires it once. And because it’s in the database, no code path can forget it. A test makes every kind of change and checks every product’s total.',
					],
					compare: {
						title: 'Keeping a total',
						rows: [
							[
								'In the program',
								'Every writer must remember. One forgotten path means wrong totals, silently.',
							],
							[
								'A summary table rebuilt now and then',
								'Out of date between refreshes, and refreshes all 100,000 to change one.',
							],
							[
								'A trigger for each row',
								'Always right, but runs 3,000 times for one import chunk.',
							],
							[
								'A trigger for each statement',
								'Always right, and runs once per change. Stockroom’s choice.',
							],
						],
					},
				},
				{
					title: 'The planner’s blind spot',
					show: ['products', 'postgres'],
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'The first try was an index on “total at or below reorder point”. The list still took 35 ms. PostgreSQL walked the list in name order and threw away 96,559 products to fill one page.',
						'Why? Before running a query, PostgreSQL’s query planner guesses how many rows will match, and picks a plan. It keeps no statistics for a comparison between two columns, so it guessed a third of them: 33,000. The truth was 27. With that many expected, walking the name order looked cheaper than the small index.',
						'The fix: a yes-or-no column, “low stock”, worked out by the database from the other two, with an index on just the rows where it’s yes. PostgreSQL keeps statistics for a yes-or-no column: how often each answer comes up. So it expects only a handful of rows, and reads only those: 0.15 ms inside the database.',
					],
				},
				{
					title: 'Pages by cursor',
					show: list,
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'Page 2,000 of a list, by number, means skipping 49,975 rows: the database reads every one and throws it away. It took 477 ms.',
						'Instead, each page ends with a cursor: the sort value and id of its last row. The next page asks for rows after that, and the database jumps straight there through the sort’s index. The id makes the order exact, even when many products share a value. The same page now takes 7 ms. A test walks every page forwards and backwards, and checks that no product is missed or shown twice.',
					],
					see: ['apis'],
				},
				{
					title: 'Counting, and searching',
					show: list,
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'“Showing 1 to 25 of 100,000” meant counting 100,000 rows for every page. Now it counts at most 10,001, and shows “10,000+” past that, the way a web search says “about”. Small shops, which is most of them, still see an exact number.',
						'Search used “contains this text”, which no ordinary index can help with, so every search read every product. Now each product has a lower-cased search text, its name, code and category, with a trigram index: an index of every three-letter piece. Searching for a product code went from 93 ms to 19.',
					],
				},
				{
					title: 'The list, after',
					show: list,
					journey: 'browse',
					current: [['products', 'postgres']],
					facts: [{ busy: 'postgres' }, 'succeed', 'wait'],
					body: [
						'Here’s the list as it runs now. Every list query runs in under 3 ms inside the database; the rest of a request’s time is the network, the session check and turning rows into JSON.',
						'Measured end to end with 100,000 products and 10 people asking at once, the middle request of each kind:',
					],
					compare: {
						title: 'Before and after, on a laptop',
						rows: [
							['Low-stock list', '1,651 ms → 6 ms'],
							['Sorted by stock', '902 ms → 6 ms'],
							['Page 2,000', '477 ms → 7 ms by cursor'],
							['First page', '13 ms → 6 ms'],
							['Search for a product code', '93 ms → 19 ms'],
						],
					},
				},
				{
					title: 'Why there’s no cache',
					show: ['api', 'products', 'postgres', 'redis'],
					journey: 'browse',
					body: [
						'A cache in Redis was on the plan. But every list now takes 6 to 19 ms end to end. A cache would save a few milliseconds, and it would have to be cleared on every sale, every import chunk and every transfer. Miss one, and Sameer sees stock that isn’t there.',
						'It becomes worth it when the database’s CPU is the limit. The first thing to cache would be each business’s first page, labelled with a version number that every stock change for that business increases, so an old page is never used.',
					],
					see: ['caching'],
				},
				{
					title: 'What it cost',
					show: ['import-worker', 'products', 'postgres'],
					journey: 'import',
					body: [
						'Reads happen all the time; imports now and then. So the trade was made on purpose, and written down. Products now have 9 indexes instead of 3, and every change to a total now updates an index too. A fresh 100,000-row import went from 27 seconds to about 40: about 46% slower. Stock changes got slightly slower too.',
						'And one mistake, caught by measuring. The first trigger matched old and new rows against each other: 16 million comparisons for a chunk of 4,000 counts, 144 ms each time. Adding up the new counts and taking away the old ones, without matching, did the same job in 38 ms.',
						'The rule throughout: measure, change one thing, measure again, and explain every number before trusting it.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the old list running beside everything else. Push the traffic down until PostgreSQL recovers: you have to cut everyone’s requests, where the fix changed one query.',
				journey: 'fl-browse-old',
				set: before,
			},
		},
	],
};
