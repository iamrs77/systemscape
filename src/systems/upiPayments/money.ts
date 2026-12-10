import type { CourseModule } from '../withCourse';

/**
 * The hard problems, part one: the money. Who does what, a name for every
 * payment, the uncertain middle between taking money and adding it, and
 * getting it back. These lessons use the design's own parts.
 */

const route = ['payment-service', 'partner-bank', 'npci', 'payer-bank', 'payee-bank'];
const ours = ['payer-app', 'api-gateway', 'payment-service', 'fraud-check', 'payments-db'];
/** Raju’s bank stops answering. */
const shopBankQuiet = { down: ['payee-bank'] };

export const money: CourseModule = {
	lessons: [
		{
			id: 'four-parties',
			title: 'Four parties and one switch',
			summary:
				'Who does what in a UPI payment: the app, its partner bank, NPCI, and the two banks. How a UPI ID becomes an account, why only your bank sees your PIN, and paying against asking to be paid.',
			steps: [
				{
					title: 'Who does what',
					show: [
						'payer-app',
						'payment-service',
						'partner-bank',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'pay',
					copies: true,
					body: [
						'NPCI’s rules name four parties, plus the switch. The payer’s payment service provider, or PSP: their app and its partner bank. The payee’s PSP, the same on the other side. The remitter bank, which holds the payer’s account. The beneficiary bank, which holds the payee’s. And NPCI’s switch in the middle: it runs UPI, passes requests on, and settles between banks.',
						'Apps like ours are third-party apps: they take part only through a partner bank, which signs people up, links their bank accounts to their UPI IDs, and answers for the app’s security.',
					],
					compare: {
						title: 'Who does what',
						rows: [
							['Payment app', 'Where people pay. Holds no money.'],
							[
								'Partner bank (payer’s side)',
								'Connects the app to UPI; links accounts to UPI IDs.',
							],
							[
								'NPCI',
								'The switch: routes every request, keeps the record, settles between banks.',
							],
							[
								'Remitter bank (Ananya’s)',
								'Checks her PIN and balance, and takes the money.',
							],
							['Beneficiary bank (Raju’s)', 'Adds the money to his account.'],
						],
					},
				},
				{
					title: 'From a UPI ID to an account',
					show: ['payer-app', 'payment-service', 'partner-bank', 'npci', 'payee-bank'],
					journey: 'check-name',
					current: [
						['partner-bank', 'npci'],
						['npci', 'payee-bank'],
					],
					facts: ['wait', 'rate'],
					body: [
						'A UPI ID like raju.tea@okaxis is an address, not an account number. The part after the @ says which bank issued the ID, often an app’s partner bank. NPCI sends the question there, and that bank knows which account the ID points to, at whichever bank it is. In this design, Raju’s bank does both jobs.',
						'So Ananya never needs Raju’s account number: the UPI ID stands in for it.',
						'Checking the name first is NPCI’s “validate address” request. Since June 2025, banks have 8 seconds to answer it.',
					],
				},
				{
					title: 'Her phone, and her PIN',
					show: ['payer-app', 'payment-service', 'partner-bank', 'npci', 'payer-bank'],
					journey: 'pay',
					current: [['npci', 'payer-bank']],
					body: [
						'When Ananya first set up the app, it sent an SMS from her phone’s SIM, to prove the number is really hers. From then on, the app works only on that phone. A payment needs two things: her phone, and her UPI PIN, which only her bank checks.',
						'Neither alone is enough. A thief with her PIN but not her phone can’t pay, and neither can one with her phone but not her PIN. That’s two-factor authentication, built into every payment.',
					],
					see: ['authentication', 'encryption-secrets'],
				},
				{
					title: 'Paying, or asking to be paid',
					show: [
						'payer-app',
						'payment-service',
						'partner-bank',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'pay',
					body: [
						'Most UPI payments are pushes: Ananya sends money, by scanning a QR code or typing a UPI ID. A collect request is a pull: the payee asks, and the payer gets a notification, approves it in their own app, and types their PIN.',
						'Pulls were also a favourite trick of fraudsters: a request that looks like you’re receiving money, but asks for your PIN. So from 1 October 2025, NPCI stopped processing collect requests between people. Shops and businesses can still send them.',
					],
					compare: {
						title: 'Ways to start a payment',
						rows: [
							[
								'Scan a QR code',
								'The shop’s UPI ID is in the code. The most common way to pay a shop.',
							],
							['Type a UPI ID or number', 'Paying a friend.'],
							[
								'Collect request',
								'The payee asks, the payer approves. Since October 2025, only from businesses.',
							],
							[
								'AutoPay',
								'A mandate, approved once with a PIN, then charged on schedule.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following “Check who you’re paying”. Take Raju’s bank down: what can’t Ananya do any more?',
				journey: 'check-name',
				set: { autoscale: true },
			},
		},
		{
			id: 'payment-id',
			title: 'Every payment has a name',
			summary:
				'An ID made and saved before anything is sent, so any message can be sent again without moving the money twice. What happens when the record can’t be saved.',
			steps: [
				{
					title: 'An ID, made first',
					show: ours,
					journey: 'pay',
					current: [['api-gateway', 'payment-service']],
					body: [
						'The first thing the **Payment service** does with a new payment is give it an ID, unique across every payment it will ever make. Every message about this payment, to the partner bank, to NPCI, to both banks, carries it.',
						'NPCI’s rules say what the IDs look like. From February 2025, only letters and numbers: no dashes or other symbols.',
					],
					example: {
						says: 'One payment’s ID, on every message.',
						data: {
							'payment ID': 'PHX7Q2M9K41R',
							'to the partner bank': 'pay ₹20, ID PHX7Q2M9K41R',
							'from NPCI': 'ID PHX7Q2M9K41R: completed',
						},
					},
				},
				{
					title: 'Saved before it’s sent',
					show: ours,
					journey: 'pay',
					current: [['payment-service', 'payments-db']],
					facts: [{ busy: 'payments-db' }, 'succeed'],
					body: [
						'Then the payment is saved in the **Payments database**, with its ID and the state “started”, before a single message goes to a bank.',
						'The order matters. If the payment service crashes one moment later, the record is there: whoever picks it up can ask NPCI “what happened to PHX7Q2M9K41R?” and finish the story. If it had sent first and saved later, a crash in between would leave money moving with no record of why.',
					],
					see: ['transactions'],
				},
				{
					title: 'Asked again, moved once',
					show: route,
					journey: 'pay',
					current: [['payment-service', 'partner-bank']],
					body: [
						'Messages get lost. When the payment service doesn’t hear back, it doesn’t send the payment again: it asks NPCI what happened to that ID. And if a message is repeated anyway, NPCI and the banks turn away an ID they’ve already seen, so the money can’t move twice.',
						'The app does the same with our server: its request carries a key of its own, so if Ananya’s phone loses the connection and tries again, our server knows it’s the same payment and doesn’t start a second.',
						'This is being idempotent: doing a thing twice has the same effect as doing it once. It’s what turns “try again” from dangerous into safe.',
					],
					example: {
						says: 'The same request, twice.',
						data: {
							'first try': 'pay ₹20, ID PHX7Q2M9K41R → completed (answer lost)',
							'asking about the ID': 'PHX7Q2M9K41R → completed',
							'a repeat, sent anyway':
								'pay ₹20, ID PHX7Q2M9K41R → turned away: duplicate',
							'Ananya pays': '₹20, once',
						},
					},
					see: ['timeouts-retries'],
				},
				{
					title: 'When the record can’t be saved',
					show: ours,
					journey: 'pay',
					set: { down: ['payments-db'], circuitBreakers: true },
					facts: ['succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'The **Payments database** is down. Every payment fails, and Ananya sees “try again in a moment”.',
						'That’s the right failure. Nothing was sent, so no money moved. Refusing to start a payment you can’t record is far better than starting one you might lose track of.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the payments database down. Bring it back, then push the traffic up: what gives out first?',
				journey: 'pay',
				set: { down: ['payments-db'], autoscale: true },
			},
		},
		{
			id: 'uncertain-middle',
			title: 'The uncertain middle',
			summary:
				'The money leaves before it arrives, and the second half can go unanswered. Pending, checking, reversing, and “deemed approved”: what NPCI does, and why the app says pending, not failed.',
			steps: [
				{
					title: 'Taken, then added',
					show: route,
					journey: 'pay',
					current: [
						['npci', 'payer-bank'],
						['npci', 'payee-bank'],
					],
					body: [
						'A UPI payment is two steps at two banks. First NPCI asks Ananya’s bank to take the money: the debit. Only once that’s done does it ask Raju’s bank to add it: the credit.',
						'If the debit fails, nothing has moved, and that’s simply a failed payment. If the debit times out, NPCI counts it as declined, and Ananya’s bank must put back anything it took. The hard case is when the debit worked and the credit doesn’t answer.',
					],
				},
				{
					title: 'Raju’s bank goes quiet',
					show: route,
					journey: 'pay',
					set: shopBankQuiet,
					facts: [
						{
							succeed: 'pay',
							label: 'Confirmed at once',
							hint: 'none yet: all pending',
						},
						'wait',
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Raju’s bank stops answering. Every payment to it gets as far as the debit: Ananya’s ₹20 has left her account. Then the credit request goes unanswered.',
						'Did Raju get the money? Nobody can say yet. His bank may have added it and failed to reply, or never received the request at all.',
					],
				},
				{
					title: 'Pending, not failed',
					show: ['payer-app', 'payment-service', 'payments-db', 'notification-service'],
					journey: 'pay',
					set: shopBankQuiet,
					body: [
						'So the app must not say “failed”: if it did, Ananya would pay again, and might pay twice. And it must not say “done”: Raju is still waiting at his stall.',
						'It says “pending”, which is the truth. PhonePe describes every payment this way: pending until it reaches one of two final states, completed or errored, and nothing else.',
					],
					example: {
						says: 'A payment’s states.',
						data: {
							started: 'saved, nothing sent yet',
							pending: 'sent; the answer isn’t final',
							completed: 'final: the money arrived',
							errored: 'final: no money moved, or it was returned',
						},
					},
				},
				{
					title: 'Check, then reverse',
					show: ['partner-bank', 'npci', 'payer-bank', 'payee-bank'],
					journey: 'pay',
					set: shopBankQuiet,
					current: [['npci', 'payee-bank']],
					body: [
						'NPCI doesn’t leave it there. Its 2018 rules: if the beneficiary bank doesn’t answer the credit, NPCI asks “what happened?” up to three times. If there’s still no answer, it sends a credit reversal request: “undo it, if you did it”.',
						'If the reversal is declined, or not answered in time either, the payment is recorded as “deemed approved”: the money left Ananya, and the system treats it as arrived, to be confirmed by Raju’s bank later. The whole credit step had up to 90 seconds.',
					],
					example: {
						says: 'The credit step, when Raju’s bank is silent (2018 rules).',
						data: {
							'0 s': 'credit request: no answer within 30 s',
							'30 s': 'check, check, check: 10 s each, no answer',
							'60 s': 'reversal request: 30 s, no answer',
							'90 s': 'deemed approved, to be settled later',
						},
					},
				},
				{
					title: 'Shorter waits',
					show: ['payer-app', 'payment-service', 'partner-bank', 'npci'],
					journey: 'pay',
					body: [
						'A minute and a half is a long time at a tea stall. In 2025, NPCI cut the limits: from 16 June 2025, a payment request must be answered within 15 seconds instead of 30, and status checks and reversals within 10.',
						'Shorter limits mean shorter “pending” spells, and fewer people paying twice to be safe. But they also mean a slow bank is cut off sooner, which is why banks had to speed up too.',
					],
					compare: {
						title: 'Time limits, then and now',
						rows: [
							['Payment request', '30 seconds, then 15 from June 2025.'],
							[
								'Answering a status check',
								'30 seconds, then 10. (Not NPCI’s three 10-second checks of 2018.)',
							],
							['Reversing it', '30 seconds, then 10.'],
							['Checking a UPI ID', '10 seconds, then 8.'],
						],
					},
					see: ['timeouts-retries'],
				},
			],
			tryIt: {
				text: 'Explore freely opens with Raju’s bank silent. Bring it back, and see how many payments confirm at once again.',
				journey: 'pay',
				set: { ...shopBankQuiet, autoscale: true },
			},
		},
		{
			id: 'money-back',
			title: 'Getting money back',
			summary:
				'Money that left but didn’t arrive must come back, by law: within a day for people, five for shops. Reversals, the ₹100-a-day rule, reconciling against NPCI’s file, and settling between banks.',
			steps: [
				{
					title: 'It has to come back',
					show: [
						'payee-bank',
						'npci',
						'payer-bank',
						'partner-bank',
						'payment-service',
						'payments-db',
						'notification-service',
					],
					journey: 'refund',
					current: [
						['payee-bank', 'npci'],
						['npci', 'payer-bank'],
					],
					facts: ['rate', 'background'],
					body: [
						'Ananya paid ₹450 to her grocer; the money left her account, but the shop’s bank couldn’t add it. Now it must go back. The shop’s bank reports it to NPCI, and NPCI has Ananya’s bank put the money back.',
						'Then the news travels back to our app: the **Payment service** marks the payment “returned”, and the **Notification service** tells Ananya.',
					],
				},
				{
					title: 'The next day, or ₹100 a day',
					show: ['payee-bank', 'npci', 'payer-bank', 'payer-app'],
					journey: 'refund',
					body: [
						'This isn’t left to goodwill. The RBI’s rules, from October 2019: when a UPI transfer is debited but not credited, the money must be back by the next day, T+1. For payments to shops, the limit is T+5. The RBI counts every day, not just working days.',
						'If it’s late, the bank pays the customer ₹100 for every day of delay, without being asked. A rule like that makes reversals a system that runs by itself, not a complaint someone has to raise.',
					],
					example: {
						says: 'Taken on Monday, never credited.',
						data: {
							'₹500 to a friend': 'back by Tuesday (T+1)',
							'Ananya’s ₹450 to her grocer': 'back by Saturday (T+5)',
							'the friend’s ₹500 back on Thursday':
								'two days late: the bank owes ₹200 on top',
						},
					},
				},
				{
					title: 'Checking every payment, every day',
					show: ['npci', 'partner-bank', 'payment-service', 'payments-db'],
					journey: 'refund',
					body: [
						'Messages can still be lost: a reversal no one heard about, a “deemed approved” that the shop’s bank later confirmed. So every day, NPCI produces a file of the final result of every transaction, and every bank compares it with its own records; our app checks against what our partner bank reports.',
						'This is reconciliation. Any payment our database says is pending, or says something different from NPCI’s file, is fixed and followed up. It’s the safety net under every rule above.',
					],
				},
				{
					title: 'Banks settle up later',
					show: ['npci', 'payer-bank', 'payee-bank'],
					journey: 'pay',
					body: [
						'And behind it all, the banks settle what they owe each other in batches through the RBI, as lesson 3 showed. Here are the four ways things get put right, side by side.',
					],
					compare: {
						title: 'Fixing what went wrong',
						rows: [
							[
								'Reversal',
								'Automatic, when the credit fails: the money goes back to the payer.',
							],
							[
								'T+1 and T+5',
								'Back by the next day for people, within five days for shops, or ₹100 a day to the customer.',
							],
							[
								'Reconciliation',
								'Every day, every record checked against NPCI’s final results.',
							],
							[
								'Settlement',
								'Banks settle what they owe each other in batches, through the RBI.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day, following “Get money back”. Take Ananya’s bank down: what happens to the refunds?',
				journey: 'refund',
				set: { autoscale: true },
			},
		},
	],
};
