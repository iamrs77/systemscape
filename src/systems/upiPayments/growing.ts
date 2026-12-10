import type { CourseModule } from '../withCourse';

/**
 * Growing the design: an app that calls both banks itself, where that goes
 * wrong, the design split into our side, a partner bank, NPCI and the banks,
 * and one payment through it. The simple version's parts start ug-.
 */

const simple = { only: ['ug-pay'] };
const ours = [
	'payer-app',
	'load-balancer',
	'api-gateway',
	'payment-service',
	'fraud-check',
	'payments-db',
	'notification-service',
];
const everything = [
	'payer-app',
	'load-balancer',
	'api-gateway',
	'payment-service',
	'fraud-check',
	'notification-service',
	'payments-db',
	'partner-bank',
	'npci',
	'payer-bank',
	'payee-bank',
];
const otherJourneys = ['check-name', 'check-balance', 'check-status', 'refund', 'autopay'];

export const growing: CourseModule = {
	parts: [
		{
			id: 'ug-server',
			name: 'App server',
			kind: 'service',
			layer: 'services',
			summary:
				'Our server, connected straight to each bank: it asks one bank to take the money, then the other to add it.',
			why: 'It’s the obvious first design: the app talks to the banks itself.',
			onFailure: 'Nobody can pay.',
			scaling: 'More copies, each connected to every bank.',
			capacityPerInstance: 2_000,
			instances: 3,
			latencyMs: 15,
		},
		{
			id: 'ug-bank-a',
			name: 'Ananya’s bank, directly',
			kind: 'external',
			layer: 'external',
			summary: 'Ananya’s bank, reached by our own connection, in its own format.',
			why: 'It holds Ananya’s money.',
			onFailure: 'Nobody at this bank can pay.',
			scaling: 'It’s the bank’s to run.',
			capacityPerInstance: 40_000,
			instances: 1,
			latencyMs: 250,
		},
		{
			id: 'ug-bank-b',
			name: 'Raju’s bank, directly',
			kind: 'external',
			layer: 'external',
			summary: 'Raju’s bank, reached by another connection of our own, in another format.',
			why: 'It holds Raju’s account, where the money has to arrive.',
			onFailure: 'Nobody can pay anyone who banks here.',
			scaling: 'It’s the bank’s to run.',
			capacityPerInstance: 50_000,
			instances: 1,
			latencyMs: 200,
		},
	],
	journeys: [
		{
			id: 'ug-pay',
			name: 'Pay, bank to bank',
			description:
				'Our server asks Ananya’s bank to take the money, then Raju’s bank to add it.',
			rps: 4_000,
			hops: [
				{ from: 'payer-app', to: 'ug-server', label: 'Pay ₹20' },
				{ from: 'ug-server', to: 'ug-bank-a', label: 'Take ₹20 from Ananya' },
				{ from: 'ug-server', to: 'ug-bank-b', label: 'Give ₹20 to Raju', retries: 2 },
			],
		},
	],
	lessons: [
		{
			id: 'simplest',
			title: 'The simplest version, and where it breaks',
			summary:
				'An app that calls both banks itself: it works until a credit goes unanswered, a retry pays twice, or the hundredth bank needs connecting.',
			steps: [
				{
					title: 'One server, two banks',
					show: ['payer-app', 'ug-server', 'ug-bank-a', 'ug-bank-b'],
					journey: 'ug-pay',
					set: { ...simple, traffic: 0.01 },
					facts: ['succeed', 'wait'],
					body: [
						'The obvious design: our **App server** asks Ananya’s bank to take ₹20, waits for “done”, then asks Raju’s bank to add ₹20.',
						'With a few dozen payments a second and two friendly banks, it works. Every payment succeeds in about half a second.',
					],
				},
				{
					title: 'A credit that never arrives',
					show: ['payer-app', 'ug-server', 'ug-bank-a', 'ug-bank-b'],
					journey: 'ug-pay',
					current: [['ug-server', 'ug-bank-b']],
					set: { ...simple, flaky: { 'ug-bank-b': 0.01 }, retries: false },
					facts: ['succeed', 'rate'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now a busy evening, 4,000 payments a second, and Raju’s bank drops one request in a hundred: a network blip, a restart.',
						'One payment in a hundred fails after Ananya’s money has already left. That’s 40 a second where money was taken and never delivered, and our server didn’t even write down that it tried.',
						'Taking the money and adding it are two separate steps, at two separate places. Anything can fail between them.',
					],
					see: ['transactions', 'sagas'],
				},
				{
					title: 'Try again, and pay twice',
					show: ['payer-app', 'ug-server', 'ug-bank-a', 'ug-bank-b'],
					journey: 'ug-pay',
					current: [['ug-server', 'ug-bank-b']],
					set: { ...simple, flaky: { 'ug-bank-b': 0.01 }, retries: true },
					facts: ['succeed'],
					body: [
						'So try the credit again when it fails. Now every payment seems to succeed.',
						'But some of those “failures” weren’t failures: Raju’s bank added the ₹20, and only its answer was lost. Trying again adds it a second time. Without a way to say “this is the same payment”, a retry can’t tell a lost request from a lost answer.',
					],
					example: {
						says: 'One payment, retried.',
						data: {
							'7:40:02': 'give Raju ₹20 → added (answer lost)',
							'7:40:04': 'timed out: give Raju ₹20 again → added',
							'Raju gets': '₹40 for a ₹20 tea',
						},
					},
					see: ['timeouts-retries'],
				},
				{
					title: 'Hundreds of banks',
					show: ['payer-app', 'ug-server', 'ug-bank-a', 'ug-bank-b'],
					journey: 'ug-pay',
					set: { ...simple, retries: true },
					body: [
						'Ananya and Raju happen to bank at two banks. India has hundreds that offer UPI, each with its own systems. An app that talks to every bank itself needs hundreds of connections, each built and tested separately, and every other app would have to do the same.',
						'And should an app ever hold people’s money, even for a moment? That needs a licence from the RBI, and it’s one more place for money to get lost.',
					],
					compare: {
						title: 'Connecting payers to payees',
						rows: [
							[
								'Every app to every bank',
								'Hundreds of connections each. Every app rebuilds the same thing.',
							],
							[
								'One switch in the middle',
								'Every bank connects once, to one switch, with one set of rules. That’s NPCI.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the bank-to-bank design, with retries on. Take Raju’s bank down, and think about where Ananya’s money is now.',
				journey: 'ug-pay',
				set: { ...simple, retries: true },
			},
		},
		{
			id: 'splitting-up',
			title: 'Splitting it up',
			summary:
				'Our side, a partner bank, NPCI’s switch, and the two banks that hold the money. Who does what, and why the app never touches the money.',
			steps: [
				{
					title: 'Our side',
					show: ours,
					journey: 'pay',
					current: [
						['payment-service', 'payments-db'],
						['payment-service', 'fraud-check'],
					],
					copies: true,
					facts: ['succeed', { busy: 'payment-service' }],
					body: [
						'Our backend is small. The **API gateway** checks who’s asking. The **Payment service** gives each payment an ID and saves it in the **Payments database** before anything is sent. The **Fraud check** looks for anything odd, and the **Notification service** tells both sides how it went.',
						'The **Load balancer** shares requests between copies of the gateway. None of these parts ever holds money. They decide whether to ask, remember what was asked, and report the answer.',
					],
				},
				{
					title: 'A partner bank, because only banks connect',
					show: [...ours, 'partner-bank'],
					journey: 'pay',
					current: [['payment-service', 'partner-bank']],
					copies: true,
					body: [
						'Apps that aren’t banks, like PhonePe and Google Pay, can’t connect to NPCI’s switch themselves. They send every request through a **Partner bank**, which connects for them and is responsible for their security.',
						'Big apps use several partner banks. Google Pay makes UPI IDs through SBI, HDFC, Axis and ICICI, and its help page says that if one route is down, it picks another. Ours starts with one; lesson 13 adds a second.',
					],
				},
				{
					title: 'NPCI’s switch in the middle',
					show: ['payment-service', 'partner-bank', 'npci', 'payer-bank', 'payee-bank'],
					journey: 'pay',
					current: [
						['partner-bank', 'npci'],
						['npci', 'payer-bank'],
						['npci', 'payee-bank'],
					],
					copies: true,
					facts: ['wait'],
					body: [
						'The **NPCI UPI switch** connects every bank. It finds whose accounts the two UPI IDs belong to, asks **Ananya’s bank** to take the money, and once that’s done, asks the **Shop’s bank** to add it.',
						'The money only ever moves inside banks. NPCI routes the messages and keeps the record; the banks hold the accounts. Every bank needed one connection, to NPCI, instead of hundreds.',
					],
					see: ['apis'],
				},
				{
					title: 'Instant for people, settled later',
					show: ['partner-bank', 'npci', 'payer-bank', 'payee-bank'],
					journey: 'pay',
					body: [
						'Ananya sees her ₹20 leave and Raju sees it arrive within seconds. But between the banks themselves, nothing has moved yet: Ananya’s bank owes Raju’s bank ₹20.',
						'NPCI adds up what every bank owes every other, and they settle the differences in batches, through their accounts at the RBI, several times a day. The people get speed; the banks settle carefully, in bulk.',
					],
				},
				{
					title: 'The whole design',
					show: everything,
					journey: 'pay',
					draw: otherJourneys,
					copies: true,
					facts: ['succeed', 'wait', { busy: 'npci' }],
					body: [
						'Here’s the whole design on an ordinary day. Every journey works, and nothing is overloaded.',
						'Name checks, balance checks and status checks take the same road as payments, to the same banks. Reversals and subscriptions start at the other end: a bank or NPCI tells our app what happened.',
						'Next, we follow one payment through it. After that, each lesson opens one hard problem.',
					],
					compare: {
						title: 'Each part, in a line',
						rows: [
							[
								'Payment app',
								'Where Ananya pays. Locks her PIN so only her bank can read it.',
							],
							[
								'API gateway, Payment service',
								'Our front door, and the part that runs each payment.',
							],
							[
								'Fraud check, Payments database',
								'Is this safe? And a record of everything, saved first.',
							],
							['Partner bank', 'Our connection to UPI, because only banks connect.'],
							[
								'NPCI UPI switch',
								'Connects every bank; routes, records and settles.',
							],
							['Ananya’s bank, Shop’s bank', 'Where the money really is.'],
							['Notification service', 'Tells both sides how it went.'],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on this design, on an ordinary day. Follow each journey, and notice how many of its parts belong to someone else.',
				journey: 'pay',
				set: { autoscale: true },
			},
		},
		{
			id: 'one-payment',
			title: 'Follow one payment',
			summary:
				'Ananya pays ₹20 for a tea: whose QR code it is, her PIN, the ID saved first, the fraud check, the money leaving and arriving, and where the time goes.',
			steps: [
				{
					title: 'Whose QR code is this?',
					show: [
						'payer-app',
						'load-balancer',
						'api-gateway',
						'payment-service',
						'partner-bank',
						'npci',
						'payee-bank',
					],
					journey: 'check-name',
					facts: ['wait', 'rate'],
					body: [
						'It’s 7:40 in the morning in Jaipur. Ananya buys a tea at Raju’s stall and scans his QR code. Before she types her PIN, the app asks whose UPI ID it is.',
						'The question goes through our backend and the partner bank to NPCI, which finds Raju’s bank, and Raju’s bank answers with the account’s name. Ananya sees “Raju Tea Stall”, and knows she’s paying the right person.',
					],
					example: {
						says: 'What comes back.',
						data: {
							'UPI ID': 'raju.tea@okaxis',
							name: 'Raju Tea Stall',
							verified: 'yes, a merchant',
						},
					},
				},
				{
					title: 'Her PIN, locked',
					show: ['payer-app', 'load-balancer', 'api-gateway', 'payment-service'],
					journey: 'pay',
					current: [['payer-app', 'load-balancer']],
					body: [
						'Ananya types ₹20 and her UPI PIN. The app locks the PIN before it leaves the phone: our servers and the partner bank can’t read it, and NPCI re-locks it inside sealed hardware on its way to her bank.',
						'It’s the bank that checks the PIN, because it’s the bank that holds the money.',
					],
					see: ['encryption-secrets'],
				},
				{
					title: 'An ID, saved before anything moves',
					show: [
						'payer-app',
						'api-gateway',
						'payment-service',
						'fraud-check',
						'payments-db',
					],
					journey: 'pay',
					current: [
						['payment-service', 'fraud-check'],
						['payment-service', 'payments-db'],
					],
					tags: [{ text: 'Ananya waits for this', tone: 'wait' }],
					body: [
						'The **Payment service** gives the payment its own ID, asks the **Fraud check** whether it looks safe (a small amount to a stall Ananya pays most mornings), and saves it as “started” in the **Payments database**.',
						'Saving comes before sending. Then, if anything goes wrong, like a crash or a lost answer, the app can find this payment by its ID.',
					],
					example: {
						says: 'The record, before any money moves.',
						data: {
							'payment ID': 'PHX7Q2M9K41R',
							from: 'ananya@okhdfcbank',
							to: 'raju.tea@okaxis',
							amount: '₹20',
							state: 'started',
						},
					},
				},
				{
					title: 'The money moves',
					show: ['payment-service', 'partner-bank', 'npci', 'payer-bank', 'payee-bank'],
					journey: 'pay',
					current: [
						['npci', 'payer-bank'],
						['npci', 'payee-bank'],
					],
					body: [
						'The payment goes through the **Partner bank** to NPCI. NPCI asks **Ananya’s bank** to take ₹20: the bank checks her PIN and her balance, and takes it. Then NPCI asks the **Shop’s bank** to add ₹20 to Raju’s account.',
						'Each step is an answer from a different company’s systems. Most of Ananya’s wait is right here, inside the banks.',
					],
				},
				{
					title: 'A tick, and a voice',
					show: ['payment-service', 'notification-service', 'payer-app', 'payments-db'],
					journey: 'pay',
					current: [['payment-service', 'notification-service']],
					facts: ['succeed'],
					body: [
						'NPCI’s answer comes back: done. The payment service marks it “completed” and answers the app, and the **Notification service** tells both sides.',
						'Ananya sees a tick. The speaker at the stall says “Received twenty rupees”. Raju hands over the tea.',
					],
				},
				{
					title: 'Where the time goes',
					show: everything,
					journey: 'pay',
					timeline: true,
					facts: ['wait'],
					body: [
						'From her PIN to the tick, Ananya waits well under a second here. About three quarters of it is NPCI and the banks: taking the money, then adding it, one after the other.',
						'Our own parts are the other quarter, most of it the fraud check. That’s typical: in payments, most of the time, and most of the risk, belongs to someone else.',
					],
					see: ['latency'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following this payment. Make Raju’s bank slow, and watch the wait.',
				journey: 'pay',
				set: { autoscale: true },
			},
		},
	],
};
