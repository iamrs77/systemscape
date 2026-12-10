import type { Conditions } from '@/sim/scenario';
import type { CourseModule } from '../withCourse';

/**
 * When things go wrong: festival days, payday and subscriptions at the wrong
 * hour; and banks going down. The second partner bank and the payments that
 * use it start ur-.
 */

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
const route = ['payer-app', 'payment-service', 'partner-bank', 'npci', 'payer-bank', 'payee-bank'];
/** The Diwali sale opens: five times the payments and name checks, three times the balance checks, within minutes. */
const diwali: Conditions = { more: { pay: 5, 'check-name': 5, 'check-balance': 3 }, sudden: true };
/** The same sale, with our side scaled up the day before. */
const diwaliReady: Conditions = {
	...diwali,
	copies: {
		'api-gateway': 16,
		'payment-service': 26,
		'fraud-check': 30,
		'payments-db': 10,
		'notification-service': 6,
	},
};
/** Subscriptions charged in the evening rush: two hundred times the usual AutoPay, with our side sized for their notices. */
const autopayAtPeak: Conditions = {
	more: { autopay: 200 },
	copies: { 'payment-service': 24, 'notification-service': 10 },
};
/** The first of the month: one and a half times the traffic, three times the balance checks, our side sized for it. */
const payday: Conditions = {
	traffic: 1.5,
	more: { 'check-balance': 3 },
	copies: { 'api-gateway': 8, 'payment-service': 10, 'fraud-check': 9, 'payments-db': 5 },
};

export const trouble: CourseModule = {
	parts: [
		{
			id: 'ur-partner-2',
			name: 'Second partner bank',
			kind: 'external',
			layer: 'external',
			summary:
				'Another bank our app connects to UPI through, with its own UPI IDs for our users.',
			why: 'If one partner bank has a problem, payments can take the other road.',
			onFailure: 'Payments through this bank stop; the first partner bank still works.',
			scaling: 'It’s the bank’s to run.',
			capacityPerInstance: 50_000,
			instances: 3,
			latencyMs: 30,
		},
	],
	journeys: [
		{
			id: 'ur-pay-second',
			name: 'Pay at a shop, through the second partner bank',
			description: 'The same payment, sent to UPI through our other partner bank.',
			rps: 4_000,
			hops: [
				{ from: 'payer-app', to: 'load-balancer', label: 'Pay ₹20' },
				{ from: 'load-balancer', to: 'api-gateway', label: 'Pick the least busy copy' },
				{ from: 'api-gateway', to: 'payment-service', label: 'Start the payment' },
				{ from: 'payment-service', to: 'fraud-check', label: 'Check it looks safe' },
				{
					from: 'payment-service',
					to: 'payments-db',
					label: 'Save it before sending',
					retries: 2,
				},
				{
					from: 'payment-service',
					to: 'ur-partner-2',
					label: 'Pass it to the second partner bank',
				},
				{ from: 'ur-partner-2', to: 'npci', label: 'Send it to NPCI' },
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
			id: 'busy-days',
			title: 'Diwali, payday, and subscriptions',
			summary:
				'A sale that brings five times the payments within minutes, payday’s balance checks, and AutoPay at the wrong hour. Scaling ahead, limits on asking, and moving work that can wait.',
			steps: [
				{
					title: 'The sale opens',
					show: everything,
					journey: 'pay',
					draw: ['check-name', 'check-balance'],
					set: diwali,
					copies: true,
					facts: [
						{ succeed: 'pay', label: 'Payments that work' },
						{ busy: 'api-gateway' },
						{ busy: 'fraud-check' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'UPI handled a record 754 million payments on 18 October 2025, during Diwali week. That whole day was only about a quarter busier than an average one; the danger is the first minutes of a sale. Here a big online sale opens: within minutes, five times the payments and name checks, and three times the balance checks.',
						'Our own side can’t keep up: the **API gateway**, the **Payment service** and the **Fraud check** all get far more than they can take, and most payments fail. Autoscaling can’t start servers fast enough for a rush that arrives in minutes.',
					],
					see: ['overload', 'autoscaling'],
				},
				{
					title: 'Scaled up the day before',
					show: everything,
					journey: 'pay',
					draw: ['check-name', 'check-balance'],
					set: diwaliReady,
					copies: true,
					facts: [
						{ succeed: 'pay', label: 'Payments that work' },
						{ busy: 'payee-bank' },
						{ busy: 'npci' },
					],
					body: [
						'Festival days are on the calendar. So our side is scaled up the day before: more gateways, payment services, fraud checks and database servers. Every payment works.',
						'But our side is only part of it. NPCI and the banks have to be ready too, and here Raju’s bank is getting busy answering both credits and name checks. Banks and NPCI plan for these days together, months ahead.',
					],
				},
				{
					title: 'Payday',
					show: [
						'payer-app',
						'api-gateway',
						'payment-service',
						'partner-bank',
						'npci',
						'payer-bank',
					],
					journey: 'check-balance',
					draw: ['pay'],
					set: payday,
					facts: ['rate', { load: 'payer-bank' }],
					body: [
						'On the first of the month, salaries arrive, and everyone checks whether theirs has. Balance checks go up four and a half times, to 6,750 a second, and every one goes all the way to the person’s bank. More than half of what Ananya’s bank answers is now balance checks.',
						'That’s why NPCI limited them: from August 2025, each app can ask for a person’s balance at most 50 times a day, and banks send the new balance with every payment, so people don’t need to ask.',
					],
					see: ['rate-limiting'],
				},
				{
					title: 'Subscriptions at the wrong hour',
					show: route,
					journey: 'pay',
					draw: ['autopay'],
					set: autopayAtPeak,
					facts: [
						{ succeed: 'pay', label: 'Payments that work' },
						{ busy: 'payer-bank' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Millions of AutoPay subscriptions, like Ananya’s ₹199 a month for music, are charged on a schedule: each service asks for the money through its bank, and NPCI passes the request on. If they’re all charged in the busiest hours, Ananya’s bank has to take money for subscriptions and for people paying in shops, at the same time.',
						'Here it can’t take both. Some people standing at a counter see their payment fail, so that a subscription could be charged that minute.',
					],
				},
				{
					title: 'Moving the work that can wait',
					show: route,
					journey: 'pay',
					draw: ['autopay'],
					set: { ...autopayAtPeak, traffic: 0.3 },
					facts: [
						{ succeed: 'pay', label: 'Payments that work' },
						{ busy: 'payer-bank' },
					],
					body: [
						'A subscription doesn’t need a particular minute. So since August 2025, NPCI’s rules allow AutoPay charges only outside the busiest hours, 10 am to 1 pm and 5 pm to 9:30 pm, with one attempt and at most three retries.',
						'Here the same subscriptions are spread over the quiet hours: 12,000 a second instead of 40,000, and the bank has room for both. Work that can wait, should wait for a quiet moment.',
					],
					compare: {
						title: 'Busy days',
						rows: [
							[
								'Scaling ahead',
								'Festival sales are on the calendar. The only way to be ready for a rush that arrives in minutes.',
							],
							[
								'Limits on asking',
								'50 balance checks a day; new balances sent with payments.',
							],
							[
								'Moving work that can wait',
								'AutoPay outside the busiest hours, so shops get the room.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the Diwali sale. Try adding copies of our own parts, and see which part outside our control gets busy next.',
				journey: 'pay',
				set: diwali,
			},
		},
		{
			id: 'bank-down',
			title: 'When a bank goes down',
			summary:
				'Ananya’s bank, Raju’s bank, our partner bank, and NPCI itself: which failures are clean, which leave money in the middle, and why apps keep a second road in.',
			steps: [
				{
					title: 'Ananya’s bank is down',
					show: ['payer-app', 'payment-service', 'partner-bank', 'npci', 'payer-bank'],
					journey: 'pay',
					set: { down: ['payer-bank'], circuitBreakers: true },
					facts: [{ succeed: 'pay', label: 'Payments that work' }, 'wait'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Ananya’s bank is down. Every payment she tries fails at the first step, the debit, so no money moves. It’s inconvenient, but clean: the app says her bank isn’t responding, and she can pay another way.',
						'With a circuit breaker, the answer comes at once instead of after a timeout. Here every payer banks with Ananya’s bank, so every payment fails; in real life, people at other banks aren’t affected at all.',
					],
					see: ['failing-gracefully'],
				},
				{
					title: 'Raju’s bank is down',
					show: route,
					journey: 'pay',
					set: { down: ['payee-bank'] },
					facts: [
						{
							succeed: 'pay',
							label: 'Confirmed at once',
							hint: 'none yet: all pending',
						},
					],
					body: [
						'When the payee’s bank is down, it’s the hard case from earlier: the money leaves Ananya, and the credit goes unanswered. Payments are pending, checked, then reversed or confirmed, and the rules make sure the money comes back if it never arrived.',
						'This is why the shop’s side of the outage is felt by the payers: their money is in the middle until it’s sorted out.',
					],
				},
				{
					title: 'Our partner bank is down',
					show: [...route, 'api-gateway'],
					journey: 'pay',
					draw: ['check-name'],
					set: { down: ['partner-bank'] },
					facts: [
						{ succeed: 'pay', label: 'Payments that work' },
						{ succeed: 'check-name', label: 'Name checks that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Our **Partner bank** is our only road into UPI. When it’s down, nothing gets through: no payments, no name checks, no balances, for every one of our users, whichever bank they use.',
						'That’s a lot to hang on one company we don’t run.',
					],
				},
				{
					title: 'A second road in',
					show: [
						'payer-app',
						'payment-service',
						'partner-bank',
						'ur-partner-2',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'ur-pay-second',
					set: { down: ['partner-bank'], only: ['ur-pay-second'] },
					facts: [{ succeed: 'ur-pay-second', label: 'Payments that work' }],
					body: [
						'So big apps connect through more than one partner bank. This is why Google Pay uses four.',
						'Here, with the first partner bank down, payments take the **Second partner bank**, and they all work.',
					],
					see: ['redundancy'],
				},
				{
					title: 'NPCI is down',
					show: route,
					journey: 'pay',
					set: { down: ['npci'] },
					facts: [{ succeed: 'pay', label: 'Payments that work' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'If NPCI’s switch is down, no UPI payment works anywhere, whatever the app or bank. There’s no second road: it’s the one switch every bank connects to, which is what makes UPI simple.',
						'That’s why everyone else has to treat it gently, as the April 2025 status-check flood showed: when the one switch struggles, the whole country’s payments do.',
					],
					compare: {
						title: 'When a bank goes down',
						rows: [
							[
								'Payer’s bank',
								'The debit fails: no money moves. Clean; pay another way.',
							],
							[
								'Payee’s bank',
								'Money is in the middle: pending, then reversed or confirmed.',
							],
							[
								'Our partner bank',
								'Everything stops for our users, unless there’s a second partner bank.',
							],
							[
								'NPCI',
								'Every UPI payment stops. The one part nobody can route around.',
							],
						],
					},
					see: ['disaster-recovery'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary day. Take each bank down in turn, and ask: has money moved, and where is it now?',
				journey: 'pay',
				set: { autoscale: true },
			},
		},
	],
};
