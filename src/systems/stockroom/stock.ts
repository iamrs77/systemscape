import type { CourseModule } from '../withCourse';

/**
 * Stock that's always right: two tills at once, a history beside the count,
 * a retry that counts once, and locks taken in one order, with transfers.
 * Sending a transfer is a lesson-only journey, st-send.
 */

const sale = ['web-app', 'api', 'stock', 'postgres'];
const transfer = ['web-app', 'api', 'transfers', 'postgres'];

export const stock: CourseModule = {
	journeys: [
		{
			id: 'st-send',
			name: 'Send a transfer',
			description:
				'A store sends stock to another. It leaves the sending store straight away, and is in the van until it’s received.',
			rps: 0.05,
			hops: [
				{ from: 'web-app', to: 'api', label: 'Send 20 bags of rice to MG Road' },
				{ from: 'api', to: 'transfers', label: 'Check every line first' },
				{ from: 'transfers', to: 'postgres', label: 'Out of Fort Kochi, into the van' },
			],
		},
	],
	lessons: [
		{
			id: 'two-tills',
			title: 'Two tills, one jar',
			summary:
				'The lost update, and the ways to stop it: lock the row first, check a version at the end, or let the database do the sum. Why Stockroom lets the database do it, with a rule that stock can’t go below zero.',
			steps: [
				{
					title: 'The lost update',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Lesson 2 showed two tills both reading “2” and both writing “0”. The problem is the gap between reading the count and writing it: anything that happens in the gap is lost.',
						'There are three common ways to close it.',
					],
					see: ['transactions'],
				},
				{
					title: 'Lock the row first',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Read the count with a lock: in PostgreSQL, SELECT … FOR UPDATE. The other till’s read now waits until the first sale has written its count and finished. Then it reads “0”, and refuses.',
						'It works, and it’s easy to understand. But the row stays locked while the program thinks, across a trip to the database and back, and every place that changes stock must remember to lock. One that forgets brings the bug back.',
					],
				},
				{
					title: 'Check at the end',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Keep a version number beside the count. Read the count and its version, say 7. Write the new count only if the version is still 7, and make it 8. If someone else wrote in between, the write changes nothing, and the program reads again and retries.',
						'Nothing waits while the program thinks. It’s good when clashes are rare, but when many people change the same row, most of the work is retries.',
					],
				},
				{
					title: 'Let the database do the sum',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					facts: [
						{
							label: 'One-jar sales racing for 5 jars',
							value: '12',
							hint: 'all at once, in a test',
						},
						{ label: 'Sales that worked', value: '5', hint: 'exactly' },
					],
					body: [
						'Stockroom never reads the count to change it. It sends one statement: take 2 off this count. PostgreSQL locks the row, does the sum, writes it, and returns the new count, all in one step. There’s no gap for anything to fall into.',
						'And a rule on the table says the count can’t go below zero. If a sale would take it there, the database refuses, and the whole transaction is undone. Stockroom’s tests fire 12 one-jar sales at once at 5 jars: exactly 5 work. And 25 deliveries at once all land.',
						'Stockroom does lock the product’s row first as well, for reasons lesson 9 explains. But the rule against going below zero doesn’t depend on that lock.',
					],
					example: {
						says: 'What the database is asked.',
						data: {
							add: 'quantity = quantity + 24',
							remove: 'quantity = quantity − 2',
							rule: 'quantity ≥ 0, or the change is refused',
						},
					},
				},
				{
					title: 'The rule is the guard',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					facts: ['succeed', 'wait'],
					body: [
						'The rule lives in the database, not in the program. So no code path can sell what isn’t there: not a sale, a transfer, an import, or code written next year. A refused sale gets “not enough stock”, and nothing reaches the history.',
						'One PostgreSQL detail surprised Stockroom’s tests. Adding stock uses insert-or-update, because a store’s first delivery of a product has no row yet. Removing stock can’t use it. PostgreSQL first checks the row it would insert, which for a sale has a negative count, and the rule refuses it, even though the row already exists. So removing uses a plain update.',
						'The rule has a cost too. If the count is wrong, after a miscount or a theft, a customer can bring the last jar to the till while Stockroom says 0, and the sale is refused. In Stockroom, someone records a correction first, then the sale. Some systems allow stock below zero instead, and flag it for someone to check.',
					],
				},
				{
					title: 'A product everyone buys',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Every change to one product takes its turn. For a small shop that costs nothing you could measure. For a product selling thousands of times a second, its row would be the limit, and you’d split the count into several rows and add them up.',
						'In Stockroom, every change also locks the product (lesson 9) and updates its total (lesson 13), so those would need splitting too. For a small shop, correct and simple wins.',
					],
					compare: {
						title: 'Which one when',
						rows: [
							[
								'Lock the row first',
								'Simple. Holds the lock while the program works, and every writer must remember.',
							],
							[
								'A version number',
								'Nothing waits. Good when clashes are rare; lots of retries when they aren’t.',
							],
							[
								'One statement, and a rule in the database',
								'No gap between reading and writing, and a rule no code can forget. Stockroom’s choice.',
							],
							[
								'Split a busy count',
								'Only for a row changed thousands of times a second.',
							],
						],
					},
					see: ['isolation'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following a sale. Push the traffic up and see what fills first: the API, on its one small server, long before the database.',
				journey: 'sell',
			},
		},
		{
			id: 'ledger',
			title: 'Stock as a ledger',
			summary:
				'Only a count, only a history, or both: why Stockroom keeps both in one transaction, and how the history can check itself.',
			steps: [
				{
					title: 'Three ways to keep stock',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Priya wants two things: how much honey there is now, and why it changed. There are three ways to keep stock, and they answer those questions differently.',
					],
					compare: {
						title: 'Three ways to keep stock',
						rows: [
							[
								'Only a count',
								'Simple and fast. But no history: nobody can say why it’s 3, or check it.',
							],
							[
								'Only a history',
								'Every change kept, so the count is their sum. But every read adds up more rows as time goes on, and checking “is there enough?” means locking many rows.',
							],
							[
								'Both, in one transaction',
								'A count to read, and a history to explain it, always in step. Stockroom’s choice.',
							],
						],
					},
					see: ['transactions'],
				},
				{
					title: 'Both, saved together',
					show: sale,
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Stockroom keeps a count for each product in each store, with the rule that it can’t go below zero. Beside it is the history, a ledger: one row for every change, with how much, why, who, when, and the count after it.',
						'Both are written in one transaction. The history is only ever added to, never changed. So Priya’s question has an answer.',
					],
					example: {
						says: 'Honey at Edappally, Monday to Tuesday.',
						data: {
							'Mon 18:40': 'received +12, count after 12',
							'Tue 09:15': 'sold −2, count after 10',
							'Tue 10:30': 'damaged −1, count after 9',
							'Tue 11:05': 'sent to MG Road −6, count after 3 (TR-0041)',
						},
					},
				},
				{
					title: 'A history that checks itself',
					show: ['stock', 'postgres'],
					journey: 'sell',
					body: [
						'Each history row keeps the count after it. So each row’s count should be the row before’s count plus its own change, and the last one should match the count itself.',
						'That makes the history self-checking: a scheduled job could walk it and flag any count where it doesn’t add up. And when a test killed an import partway, the history is what proved nothing went wrong: every change had exactly one history row, and no count was changed twice.',
					],
				},
				{
					title: 'Every reason a count changes',
					show: [
						'web-app',
						'api',
						'stock',
						'transfers',
						'imports',
						'import-worker',
						'postgres',
					],
					journey: 'sell',
					draw: ['receive', 'import'],
					body: [
						'People record four reasons by hand: received, sold, damaged and correction. Stockroom records three more itself: an import, stock sent to another store, and stock received from one.',
						'So whether a change came from Sameer’s till, Priya’s spreadsheet or a van, it lands in the same history, the same way.',
					],
				},
				{
					title: 'Archived, not deleted',
					show: ['web-app', 'api', 'products', 'postgres'],
					journey: 'browse',
					current: [['products', 'postgres']],
					body: [
						'If Green Basket stops selling a product, deleting it would delete its history too. So products are archived instead: hidden from the lists, with every change still there.',
						'A product code, like HNY-500, must be unique within a business. But only among products that aren’t archived, so an old code can be used again.',
					],
				},
				{
					title: 'Reading it back',
					show: ['web-app', 'api', 'stock', 'postgres'],
					journey: 'browse',
					body: [
						'The count of one product in one store is a single lookup by its key. Its history is read through an index, a page at a time.',
						'The history never stops growing. One big import can add 300,000 rows. That’s fine for years with the right index, and the last part of the course comes back to it.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following a sale. Each sale writes two things at once: the count and a history row. Find the call that does both.',
				journey: 'sell',
			},
		},
		{
			id: 'sent-twice',
			title: 'Sent twice, counted once',
			summary:
				'A timeout isn’t a failure. Keys that make a retried change count once, every way a retry can arrive, and the other ways Stockroom says “only once”.',
			steps: [
				{
					title: 'Did it work?',
					show: ['web-app', 'api', 'stock', 'postgres'],
					journey: 'sell',
					current: [['web-app', 'api']],
					body: [
						'A delivery of 24 jars arrives. Sameer records “received +24”. The shop’s Wi-Fi drops, and his screen never hears back.',
						'Did it fail, or did it work and only the answer got lost? The screen can’t tell. Sending it again could make 48. Not sending it could make 0. Repeats also come from a double-click, or a library that retries by itself.',
					],
					see: ['timeouts-retries'],
				},
				{
					title: 'A key for each change',
					show: ['web-app', 'api', 'postgres'],
					journey: 'sell',
					current: [
						['web-app', 'api'],
						['api', 'postgres'],
					],
					body: [
						'Every change carries a key, made by the screen and sent as an Idempotency-Key header. Stripe’s API works this way, and there’s a proposed web standard for it. Keys are kept for each business, with a fingerprint of the request.',
						'The first request claims the key with an insert that does nothing if the key is already there. Only one request can ever win that. When it finishes, its answer is saved against the key before it’s sent back.',
					],
				},
				{
					title: 'Every way a retry can arrive',
					show: ['web-app', 'api', 'postgres'],
					journey: 'sell',
					current: [['api', 'postgres']],
					body: [
						'Most of the work is in the cases. A retry after the first one finished gets the first answer again, marked as a replay. A retry while the first is still running is told to try again shortly.',
						'If the first request crashed the server halfway, its key is left “in progress”. After 60 seconds, a retry may take it over and run.',
					],
					compare: {
						title: 'A key arrives again',
						rows: [
							[
								'The first one finished',
								'Send back its answer. Nothing changes twice.',
							],
							['The first one is still running', 'Busy: try again shortly.'],
							[
								'Same key, different request',
								'Refused: the client has a bug, so fail loudly.',
							],
							[
								'The first one hit a server error',
								'Free the key, so the retry can run.',
							],
							[
								'The first one was refused',
								'Refused again. Not enough stock stays “not enough” under that key.',
							],
							[
								'The server crashed mid-request',
								'After 60 seconds, a retry takes over.',
							],
						],
					},
				},
				{
					title: 'One key for each intention',
					show: ['web-app', 'api'],
					journey: 'sell',
					current: [['web-app', 'api']],
					body: [
						'The web app makes a key when the form opens, and uses it for every retry of that submission. When stock arrives and Sameer tries a refused sale again, that’s a new intention, so it’s a new form and a new key.',
					],
					note: {
						title: 'Tills that work offline',
						text: 'Stockroom’s tills are web pages that need the network. Tills that keep selling offline and send their sales later would need keys too, so a replay counts once, and a choice about the zero rule: a sale that already happened can’t be refused.',
					},
					example: {
						says: 'The delivery, sent three times.',
						data: {
							'first try': 'received +24, key 3b81 → done, answer lost',
							'second try': 'received +24, key 3b81 → the first answer, replayed',
							'double-click': 'received +24, key 3b81 → the first answer, replayed',
							'jars added': '24',
						},
					},
				},
				{
					title: 'Pressing Receive twice',
					show: ['web-app', 'api', 'transfers', 'postgres'],
					journey: 'receive',
					current: [
						['api', 'transfers'],
						['transfers', 'postgres'],
					],
					facts: ['succeed'],
					body: [
						'Some things are “once” by nature. A transfer is received once. So receiving only changes the status if it’s still “in transit”. If two people press Receive at once, the second waits for the first, finds it already received, and changes nothing. A test does it three at a time: one works, and stock is added once.',
						'A unique index is another way: the same spreadsheet uploaded again while the first is still waiting or running gets the same import, and two people creating the same product code at once get one product and one “already taken”.',
					],
					compare: {
						title: 'Ways to say “only once”',
						rows: [
							[
								'A key per request',
								'Any change a client might send twice. Stock changes.',
							],
							[
								'A status that only moves forward',
								'Things with steps: received once, cancelled once.',
							],
							[
								'A unique index',
								'Things that must not exist twice: a product code, a running file.',
							],
						],
					},
				},
				{
					title: 'What it costs',
					show: ['api', 'postgres'],
					journey: 'sell',
					current: [['api', 'postgres']],
					body: [
						'One more write for each change, and a table of keys that grows. A cleaning job deletes keys older than 24 hours: long after any retry would come. At 200,000 changes a day, that’s about 200,000 keys at any moment.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following a sale. Make the API flaky: every failed sale you see is one the screen will send again, and the key is what makes that safe.',
				journey: 'sell',
			},
		},
		{
			id: 'lock-order',
			title: 'Locks in one order',
			summary:
				'Transfers in two steps, because stock in a van belongs to neither store. Deadlocks, why every writer locks in the same order, and a second race that locking the product fixes.',
			steps: [
				{
					title: 'Stock in a van',
					show: transfer,
					journey: 'st-send',
					set: { only: ['st-send', 'receive', 'sell', 'browse'] },
					body: [
						'Fort Kochi sends 20 bags of rice to MG Road. They leave Fort Kochi’s count straight away, and for the next hour they’re in a van, in neither store.',
						'So a transfer has two steps. Sending takes the stock out and marks it “in transit”. Every line is checked first, so if three products are short, the error names all three. Receiving counts what arrived, adds that, and notes anything missing. Cancelling puts it back. The status only moves forward.',
					],
					example: {
						says: 'Transfer TR-0042.',
						data: {
							sent: '20 bags of rice, from Fort Kochi',
							status: 'in transit',
							received: '18 bags, at MG Road',
							missing: '2',
						},
					},
				},
				{
					title: 'Low stock counts the shelf',
					show: transfer,
					journey: 'receive',
					current: [['transfers', 'postgres']],
					body: [
						'Stock in a van can’t be sold in any store. So it doesn’t count towards low stock: sending a big transfer can open a low-stock alert, which closes when the transfer is received.',
						'That’s on purpose. It’s the same rule the product list uses, and the product page shows “20 in transit” beside the counts.',
						'And honey’s own transfer, 6 jars from Edappally to MG Road, is in transit too: on the van, and in neither store’s count.',
					],
				},
				{
					title: 'Deadlocks',
					show: ['api', 'stock', 'transfers', 'import-worker', 'postgres'],
					journey: 'receive',
					draw: ['sell', 'import'],
					body: [
						'Many changes lock several rows. A transfer locks its products and both stores’ counts. One chunk of an import locks up to 1,000 products and their counts.',
						'Say a transfer locks honey, then rice, while an import locks rice, then honey. Each now holds what the other wants, and waits for it. Neither can ever finish. PostgreSQL notices after a moment, and cancels one of them.',
					],
					see: ['transactions'],
				},
				{
					title: 'One order for everyone',
					show: ['api', 'stock', 'transfers', 'import-worker', 'postgres'],
					journey: 'receive',
					draw: ['sell', 'import'],
					body: [
						'The fix is simple, and strict: every writer takes its locks in the same order. If everyone locks honey before rice, nobody can hold rice while waiting for honey, and a cycle can’t form.',
						'Stockroom’s imports once locked products by their code, while transfers locked them by id. They now all use the same order, and it’s written at the top of the transfers code for whoever writes the next one.',
					],
					compare: {
						title: 'Stockroom’s lock order',
						rows: [
							['1. The transfer', 'When receiving or cancelling one.'],
							['2. Products', 'In order of id.'],
							['3. Stock counts', 'In order of product, then store.'],
							['4. Low-stock alerts', 'Last.'],
						],
					},
				},
				{
					title: 'Two stores, one alert',
					show: ['api', 'stock', 'postgres'],
					journey: 'sell',
					current: [['stock', 'postgres']],
					body: [
						'Locking the product first fixes a second race. Honey’s reorder point is 6, and there are 8 jars on the shelves: 2 at MG Road, 3 at Fort Kochi and 3 at Edappally. Fort Kochi and Edappally each sell one at the same moment. Different stores, so different count rows: neither waits for the other.',
						'Each checks the total before the other’s sale is saved, and sees 7. So neither opens a low-stock alert, and honey ends at 6 with nobody told. Lock the product first, and the second sale waits, then sees 7 become 6.',
						'A test holds both sales open just before they’re saved. With the product lock it passes; without it, it fails every time.',
						'The price: changes to one product take turns, even across stores. At a small shop’s pace that costs nothing you can measure.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with transfers being sent and received beside sales and imports. Every one of them writes to the same database, which is why they all share one lock order.',
				journey: 'st-send',
				set: { only: ['st-send', 'receive', 'sell', 'browse', 'import'] },
			},
		},
	],
};
