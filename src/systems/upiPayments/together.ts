import type { CourseModule } from '../withCourse';

/** Putting it together: the whole design, the way you'd present it in a 45-minute interview. */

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
const others = ['check-name', 'check-balance', 'check-status', 'refund', 'autopay'];

export const together: CourseModule = {
	lessons: [
		{
			id: 'interview',
			title: 'The whole design in 45 minutes',
			summary:
				'How to present a UPI payment app in a design interview: the questions to ask, the numbers, the API and the data, the diagram, two deep dives, what breaks, and the questions you’ll be asked.',
			steps: [
				{
					title: 'Minutes 0–5: what it must do',
					show: ['payer-app'],
					journey: 'pay',
					body: [
						'Agree what you’re building first: paying shops and friends, checking names and balances, history, subscriptions. Then the promises: money moves exactly once, answers come in seconds, and a stuck payment is settled, with the money back if it never arrived.',
						'Ask who you are in the picture. An app that isn’t a bank? A partner bank? NPCI? Each sees a different system.',
					],
					example: {
						says: 'Questions worth asking.',
						data: {
							'Who are we?': 'An app, connecting through partner banks',
							'How many?': 'About 4,000 payments a second on a busy evening',
							'What matters most?': 'Never moving money twice, or losing it',
						},
					},
					see: ['design-approach'],
				},
				{
					title: 'Minutes 5–10: the numbers',
					show: ['payer-app'],
					journey: 'pay',
					facts: [
						{
							label: 'UPI, May 2025',
							value: '18.6 billion',
							hint: 'about 7,000 a second on average',
						},
						{ label: 'Our payments', value: '4,000/s', hint: 'a busy evening' },
						{ label: 'Questions', value: '5,900/s', hint: 'names, balances, statuses' },
					],
					body: [
						'Work out a few numbers out loud. 18.6 billion payments a month is about 7,000 a second across India. A big app’s busy evening is a few thousand a second, and the questions, names, balances and statuses, add up to more than the payments.',
						'Then say what that means: the data is small, but every write must be exactly right, and most of the work happens in banks you don’t run.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'Minutes 10–15: the API',
					show: ['payer-app', 'load-balancer', 'api-gateway', 'payment-service'],
					journey: 'pay',
					body: [
						'Name the calls, and point out what makes them safe: the app’s request carries its own key, so a retry from the phone never starts a second payment, and every payment carries an ID the server made, so it can’t move twice; the PIN is locked for the payer’s bank alone; and a payment can come back “pending”, not just done or failed.',
					],
					example: {
						says: 'The app’s calls.',
						data: {
							'GET /payee?upi=': 'the name behind a UPI ID',
							'POST /payments':
								'payee, amount, locked PIN, the app’s own request key → ID, state',
							'GET /payments/{id}': 'its state, when the answer was missing',
							'GET /balance': 'limited, and sent with every payment anyway',
							'pushed to the app': 'final states, reversals, AutoPay charges',
						},
					},
					see: ['apis'],
				},
				{
					title: 'Minutes 15–20: the data',
					show: ['payment-service', 'payments-db', 'notification-service'],
					journey: 'pay',
					body: [
						'Say what’s stored: every payment, with its ID, both UPI IDs, the amount, and every change of state with its time, added, never written over. Saved before anything is sent, and before anyone is told.',
						'Name the shard key (payment ID, with a history copy by person), and the daily check of every record against NPCI’s file of final results.',
					],
					example: {
						says: 'What’s kept.',
						data: {
							payment: 'ID, from, to, amount',
							changes:
								'started, pending, then completed or errored (with why, like returned): each with its time',
							'every day': 'checked against NPCI’s file of final results',
						},
					},
					see: ['sharding'],
				},
				{
					title: 'Minutes 20–30: draw it',
					show: everything,
					journey: 'pay',
					draw: others,
					copies: true,
					facts: ['succeed', 'wait'],
					body: [
						'Draw our side small, and the rest big: partner bank, NPCI, the two banks. Walk one payment through it, saying where the ID is made, where it’s saved, where the PIN is checked, and the order of debit and credit.',
						'Then the other direction: reversals and AutoPay start outside, and come to our app.',
					],
				},
				{
					title: 'Minutes 30–40: go deep on two things',
					show: [
						'payment-service',
						'payments-db',
						'partner-bank',
						'npci',
						'payer-bank',
						'payee-bank',
					],
					journey: 'pay',
					body: [
						'Have two ready. Exactly once: the ID made and saved first, asking about an ID instead of sending it again, and duplicates turned away. And the uncertain middle: debit before credit, pending, checks, reversal, deemed approved, the T+1 rule and daily reconciliation.',
						'If there’s time, the fraud check: failing open or closed when it’s slow.',
					],
				},
				{
					title: 'Minutes 40–45: what breaks, and busy days',
					show: everything,
					journey: 'pay',
					draw: others,
					copies: true,
					body: [
						'Finish with failure and scale. Status checks that are too eager can take the switch down, as in April 2025: wait, ask rarely, be told. Festival days: scale ahead. Work that can wait, like AutoPay, waits for quiet hours. And a second partner bank, because one road in is a single point of failure.',
					],
					see: ['retry-storms', 'redundancy'],
				},
				{
					title: 'Questions you might be asked',
					show: everything,
					journey: 'pay',
					draw: others,
					body: [
						'Short answers to the questions that come up most. Each one has a lesson of its own earlier in this course.',
					],
					compare: {
						title: 'Questions, and short answers',
						rows: [
							[
								'Does the app hold money?',
								'No. Banks hold it; NPCI routes; the app asks and records.',
							],
							[
								'How do you avoid paying twice?',
								'An ID made and saved first; ask about it instead of re-sending; repeats are turned away.',
							],
							[
								'What if the answer never comes?',
								'Pending, not failed. Check later, rarely; reverse or confirm.',
							],
							[
								'Money left but didn’t arrive?',
								'Reversed automatically, by T+1 for transfers, or ₹100 a day.',
							],
							[
								'Who checks the PIN?',
								'Only the payer’s bank. Everyone else carries it locked.',
							],
							[
								'Fraud check is slow: what then?',
								'Decide by risk: small and familiar go ahead; large waits.',
							],
							[
								'How do status checks cause outages?',
								'Everyone asking at once overloads the switch that carries payments too.',
							],
							[
								'What if your partner bank fails?',
								'Have more than one, and route around it.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the whole design. Pick a day, break something, and explain out loud where the money is and why, as you would in an interview.',
				journey: 'pay',
				set: { autoscale: true },
			},
		},
	],
};
