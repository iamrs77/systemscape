import type { Conditions } from '@/sim/scenario';
import type { CourseModule } from '../withCourse';

/**
 * The hard problems, part two: keeping it safe. Asking whether a payment
 * went through without taking UPI down, the fraud check, and never losing a
 * payment. Banks' own status checks start us-; payments that skip a slow
 * fraud check, uf-.
 */

const design = ['pay', 'check-name', 'check-balance', 'check-status', 'refund', 'autopay'];
/** Some partner banks flooding NPCI with “check transaction” requests, as on 12 April 2025. */
const storm: Conditions = { only: [...design, 'us-bank-checks'], more: { 'us-bank-checks': 200 } };
const fraudPath = [
	'payer-app',
	'api-gateway',
	'payment-service',
	'fraud-check',
	'payments-db',
	'partner-bank',
];
/** When the fraud check is slow, only what comes before it: the simulation still counts calls after a failed one. */
const fraudCore = ['payer-app', 'api-gateway', 'payment-service', 'fraud-check'];
const slowFraud = { slow: { 'fraud-check': 10 } };
const failOpen: Conditions = {
	only: ['uf-pay-open', 'check-name', 'check-balance', 'check-status', 'refund', 'autopay'],
	...slowFraud,
};
const keeping = [
	'payer-app',
	'api-gateway',
	'payment-service',
	'payments-db',
	'notification-service',
	'partner-bank',
];

export const safety: CourseModule = {
	journeys: [
		{
			id: 'us-bank-checks',
			name: 'Banks asking NPCI what happened',
			description: 'Partner banks ask NPCI about payments whose answer went missing.',
			rps: 400,
			hops: [{ from: 'partner-bank', to: 'npci', label: 'Check transaction status' }],
		},
		{
			id: 'uf-pay-open',
			name: 'Pay at a shop, letting payments through when the fraud check is slow',
			description:
				'The same payment, but if the fraud check doesn’t answer in time, the payment goes ahead unchecked.',
			rps: 4_000,
			hops: [
				{ from: 'payer-app', to: 'load-balancer', label: 'Pay ₹20' },
				{ from: 'load-balancer', to: 'api-gateway', label: 'Pick the least busy copy' },
				{ from: 'api-gateway', to: 'payment-service', label: 'Start the payment' },
				{
					from: 'payment-service',
					to: 'fraud-check',
					label: 'Check it looks safe, if it’s quick',
					optional: true,
				},
				{
					from: 'payment-service',
					to: 'payments-db',
					label: 'Save it before sending',
					retries: 2,
				},
				{ from: 'payment-service', to: 'partner-bank', label: 'Pass it to a partner bank' },
				{ from: 'partner-bank', to: 'npci', label: 'Send it to NPCI' },
				{ from: 'npci', to: 'payer-bank', label: 'Take ₹20 from Ananya' },
				{ from: 'npci', to: 'payee-bank', label: 'Give ₹20 to the shop' },
				{
					from: 'payment-service',
					to: 'notification-service',
					label: 'Tell both sides',
					mode: 'async',
				},
			],
		},
	],
	lessons: [
		{
			id: 'did-it-go-through',
			title: '“Did it go through?”',
			summary:
				'Asking about a payment whose answer went missing, what happened when banks asked far too often in April 2025, the rules that followed, and being told instead of asking.',
			steps: [
				{
					title: 'Asking about a stuck payment',
					show: [
						'payer-app',
						'api-gateway',
						'payment-service',
						'payments-db',
						'partner-bank',
						'npci',
					],
					journey: 'check-status',
					current: [['partner-bank', 'npci']],
					facts: ['rate', 'wait'],
					body: [
						'Ananya’s ₹450 to her grocer says “pending”. The shopkeeper is waiting, so the app asks what happened: our **Payment service** asks NPCI, through the **Partner bank**, about that payment’s ID.',
						'If NPCI has a final answer, the payment service saves it, and Ananya’s screen changes to a tick or a reversal on its way. Here, 400 such questions arrive a second, about payments whose answer went missing.',
					],
				},
				{
					title: 'When banks ask far too often',
					show: [
						'payer-app',
						'api-gateway',
						'payment-service',
						'partner-bank',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'pay',
					draw: ['us-bank-checks'],
					set: storm,
					facts: [{ busy: 'npci' }, { succeed: 'pay', label: 'Payments that work' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'On 12 April 2025, UPI payments failed across India for about five hours. NPCI said some partner banks had sent a flood of “check transaction status” requests, asking again and again, far faster than usual.',
						'Here, some banks ask two hundred times as often as usual. NPCI’s switch, which also carries every payment, gets more than it can handle, and ordinary payments start failing, including ones that had nothing to do with the questions.',
						'It’s a retry storm in disguise: each unanswered question makes the asker ask again, which adds load just when the system is struggling.',
					],
					see: ['retry-storms'],
				},
				{
					title: 'Wait, and ask less',
					show: [
						'payer-app',
						'api-gateway',
						'payment-service',
						'partner-bank',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'pay',
					draw: ['us-bank-checks'],
					set: { only: storm.only },
					facts: [{ busy: 'npci' }, { succeed: 'pay', label: 'Payments that work' }],
					body: [
						'After the outage, NPCI told banks to stop hammering it. As reported in 2025: wait at least 90 seconds after a payment before the first status check (later 45 to 60 seconds for some banks), and make no more than three checks in two hours.',
						'Most stuck payments settle within that time anyway, so asking sooner rarely helps. With the banks back to their usual rate of questions, NPCI has room again, and payments work.',
					],
					see: ['rate-limiting'],
				},
				{
					title: 'Being told instead of asking',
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
						['npci', 'partner-bank'],
						['partner-bank', 'payment-service'],
					],
					body: [
						'The best question is one you don’t have to ask. When a stuck payment is settled, a reversal or a late confirmation, the news flows back through NPCI and the partner bank to our app, which updates the payment and tells Ananya.',
						'So the app only needs to ask when it hasn’t heard for a long time, and then gently. Being told is far cheaper than asking again and again.',
					],
					compare: {
						title: 'Finding out what happened',
						rows: [
							[
								'Ask often',
								'Quick answers, until everyone does it at once and takes the switch down.',
							],
							[
								'Ask late, and rarely',
								'Wait 90 seconds, at most three times in two hours. What NPCI now asks.',
							],
							[
								'Be told',
								'The final answer is sent back when it’s known. Asking only as a last resort.',
							],
						],
					},
					see: ['real-time'],
				},
			],
			tryIt: {
				text: 'Explore freely opens with banks asking two hundred times as often as usual. Push the traffic down until payments recover. You had to cut everyone’s payments; NPCI’s fix cut only the status checks.',
				journey: 'pay',
				set: storm,
			},
		},
		{
			id: 'fraud-check',
			title: 'Fraud checks in a fraction of a second',
			summary:
				'A check on every payment, within a time budget. What it looks at, and the hard question: when the fraud check is slow, stop payments, or let them through?',
			steps: [
				{
					title: 'A check on every payment',
					show: fraudPath,
					journey: 'pay',
					current: [['payment-service', 'fraud-check']],
					facts: ['wait', { busy: 'fraud-check' }],
					body: [
						'Before a payment is sent, the **Fraud check** gives it a score: how likely is this to be fraud? It has a fraction of a second, because Ananya is waiting, and it’s the slowest of our own parts.',
						'Most payments, like a ₹20 tea at a stall Ananya pays every morning, score low and go straight through. A few are stopped, or need one more check.',
					],
				},
				{
					title: 'What it looks at',
					show: fraudPath,
					journey: 'pay',
					current: [['payment-service', 'fraud-check']],
					body: [
						'Simple rules catch the obvious: an amount far above a person’s usual, a payee reported by others, many payments in a few minutes, a large payment from a brand-new account. A machine-learning model, trained on past fraud, catches patterns no rule describes.',
						'The answer isn’t only yes or no. A risky payment can be stopped, or the person asked to confirm, or the payment allowed and watched. Every stopped payment that was real costs a customer’s trust, so the threshold is a careful trade.',
					],
					example: {
						says: 'Two payments, scored.',
						data: {
							'₹20 to Raju Tea Stall': 'paid here 41 times: low risk, allow',
							'₹48,000 to a new payee at 2 am':
								'new device, new place: high risk, ask to confirm',
						},
					},
				},
				{
					title: 'When the check is slow, stop payments?',
					show: fraudCore,
					journey: 'pay',
					set: slowFraud,
					facts: [{ busy: 'fraud-check' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now the **Fraud check** is slow: every score takes ten times as long. Its six copies can now check about 600 payments a second, out of 4,000. If every payment must be checked, about 5 in 6 fail.',
						'That’s failing closed: when in doubt, don’t pay. It’s the safe choice for money, and it stops every payment made with our app.',
					],
				},
				{
					title: 'Or let them through?',
					show: fraudCore,
					journey: 'uf-pay-open',
					set: failOpen,
					facts: [
						'succeed',
						{ degraded: 'uf-pay-open', label: 'Paid without a fraud score' },
					],
					body: [
						'The other choice: if the fraud check doesn’t answer in time, let the payment go ahead unchecked. That’s failing open. Every payment works, though each first waits for the check to give up, and most go through without a score.',
						'Fraudsters notice when a system has gone quiet. Failing open for long is an invitation.',
					],
					see: ['failing-gracefully'],
				},
				{
					title: 'Somewhere in between',
					show: fraudCore,
					journey: 'uf-pay-open',
					set: failOpen,
					body: [
						'Real systems choose by risk. Small payments to familiar shops go ahead without a score when the check is slow; large ones, or to new payees, wait or are stopped.',
						'They also have a simpler, faster backup: a few hard rules that run on the payment service itself, so there’s always some check, even when the full one is down.',
					],
					compare: {
						title: 'When the fraud check is slow',
						rows: [
							[
								'Fail closed',
								'No payment without a check. Safest, but stops everyone.',
							],
							[
								'Fail open',
								'Every payment goes ahead. Keeps people paying, but catches nothing.',
							],
							[
								'By risk',
								'Small and familiar go ahead; large or new wait. The usual choice.',
							],
							[
								'A simple backup check',
								'Hard rules that always run, so nothing goes completely unchecked.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens with the fraud check slow and payments failing open. Give the fraud check more copies until it keeps up again.',
				journey: 'uf-pay-open',
				set: failOpen,
			},
		},
		{
			id: 'never-lose',
			title: 'Never losing a payment',
			summary:
				'A record of every payment and every change, written before anyone is told; how PhonePe orders its writes; and splitting the records across servers.',
			steps: [
				{
					title: 'A record of every change',
					show: keeping,
					journey: 'pay',
					current: [['payment-service', 'payments-db']],
					facts: [{ busy: 'payments-db' }, { load: 'payments-db' }],
					body: [
						'The **Payments database** keeps every payment, and every change to its state: started, pending, then completed or errored, with the reason, like “returned”, each with its time. Changes are added, never written over, so the record always explains how a payment got where it is. (The simulation counts one write per payment; a real one is a few.)',
						'It’s kept in copies in more than one data centre, backed up, and, by the RBI’s rules, stored only in India.',
						'It’s what the app shows in Ananya’s history, what support reads when she calls, and what is checked against NPCI’s file every day.',
					],
					example: {
						says: 'One payment’s record.',
						data: {
							'7:40:01.120': 'started: ₹20 to raju.tea@okaxis',
							'7:40:01.180': 'pending: sent to the partner bank',
							'7:40:01.930': 'completed',
							'7:40:01.950': 'Ananya and Raju told',
						},
					},
				},
				{
					title: 'Saved first, told after',
					show: keeping,
					journey: 'pay',
					current: [
						['payment-service', 'payments-db'],
						['payment-service', 'notification-service'],
					],
					body: [
						'PhonePe has described the order it uses. First, each change is written to a log in Kafka, so it can’t be lost. Then it’s saved in the main database, HBase: the source of truth, the copy everyone trusts. Only then are notifications sent.',
						'The order matters. If Raju’s speaker said “Received” before the payment was safely recorded, a crash at that moment would leave a shop thinking it was paid with no record of it.',
					],
					see: ['event-logs'],
				},
				{
					title: 'Split from day one',
					show: keeping,
					journey: 'pay',
					copies: true,
					facts: [{ copies: 'payments-db' }],
					body: [
						'At 200 million payments a day, no single database keeps up for long. PhonePe has written that it split every database into shards from its first day, so growing meant adding servers, not rebuilding.',
						'The shard key is a choice. By payment ID, writes spread evenly. By person, “my payments” is one read. Many systems keep both: the payments by ID, and a copy of each person’s history kept for reading.',
					],
					compare: {
						title: 'Splitting the payments',
						rows: [
							[
								'By payment ID',
								'Writes spread evenly; finding a payment by ID is one read.',
							],
							[
								'By person',
								'“My payments” is one read; a very busy merchant can make one shard hot.',
							],
							['Both', 'Payments by ID, plus a history copy by person, for reading.'],
						],
					},
					see: ['sharding'],
				},
				{
					title: 'When the database is slow',
					show: keeping,
					journey: 'pay',
					set: { slow: { 'payments-db': 4 } },
					facts: [{ busy: 'payments-db' }, { retries: 'payments-db' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Every write takes four times as long. The **Payments database** falls behind, and because every payment must be saved before it’s sent, payments slow down and nearly half fail.',
						'And each failed save is tried again, twice, so a slow database gets even more work: a retry storm, on our own doorstep. There’s no skipping this step. Instead, the database is sized with plenty of room, split over enough servers, and watched closely: for a payments app, its health is the app’s health.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the payments database slow. Add copies until payments recover.',
				journey: 'pay',
				set: { slow: { 'payments-db': 4 } },
			},
		},
	],
};
