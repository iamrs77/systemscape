import type { CourseModule } from '../withCourse';

/**
 * The problem: what a UPI payment app must do, and how big the job is. Our
 * app, NPCI and every bank are one box here, so the traffic can be counted
 * before any design exists. Ids start up-.
 */

const all = ['up-pay', 'up-name', 'up-balance', 'up-status'];
const everything = { only: all };
const asks = (id: string, name: string, rps: number, label: string) => ({
	id,
	name,
	description: name,
	rps,
	hops: [{ from: 'payer-app', to: 'up-upi', label }],
});

export const problem: CourseModule = {
	parts: [
		{
			id: 'up-upi',
			name: 'UPI, end to end',
			kind: 'service',
			layer: 'services',
			summary:
				'Everything behind the app, drawn as one box for now: our own servers, NPCI’s switch and every bank. The rest of the course opens it up.',
			why: 'Before choosing any parts, count what has to happen, and what must never go wrong.',
			onFailure: 'Nobody can pay.',
			scaling: 'That’s what the rest of the course is about.',
			capacityPerInstance: 10_000_000,
			instances: 1,
			latencyMs: 1,
		},
	],
	journeys: [
		asks('up-pay', 'Pay', 4_000, 'Pay ₹20 to this UPI ID'),
		asks('up-name', 'Check who you’re paying', 4_000, 'Whose UPI ID is this?'),
		asks('up-balance', 'Check your balance', 1_500, 'How much do I have?'),
		asks('up-status', 'Check a stuck payment', 400, 'Did my payment go through?'),
	],
	lessons: [
		{
			id: 'what-and-how-big',
			title: 'What it must do, and how big',
			summary:
				'What people do with a UPI app, the promises it must keep about money, and the napkin math: thousands of payments a second, and more questions than payments.',
			steps: [
				{
					title: 'What people do',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					draw: ['up-name'],
					set: everything,
					body: [
						'Ananya pays ₹20 for a tea by scanning the stall’s QR code. She sends ₹500 to a friend by their UPI ID. She checks her balance on payday, looks back at last month’s payments, and her music subscription is paid every month by itself.',
						'Behind the **Payment app** is one system, drawn here as one box. It isn’t only ours: it includes NPCI’s switch and every bank in the country. The rest of the course opens it up.',
					],
					note: {
						title: 'What we leave out',
						text: 'Cashback and offers, bill payments, UPI Lite for tiny payments and credit lines on UPI are real features too. In an interview you’d name them and set them aside: paying, checking, and what happens when an answer goes missing are the heart of it.',
					},
					see: ['design-approach'],
				},
				{
					title: 'The promises about money',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					draw: ['up-name', 'up-balance', 'up-status'],
					set: everything,
					body: [
						'Money must move exactly once. Never taken twice, never taken and lost, whatever breaks on the way.',
						'An answer within seconds: Raju is waiting at his stall. And when the answer isn’t clear, Ananya mustn’t be left wondering for long, and her money must come back by itself if it never arrived.',
						'And it has to work on the busiest day of the year, when hundreds of millions pay within hours.',
					],
					note: {
						title: 'Correct beats fast',
						text: 'In ride-hailing or streaming, a slightly wrong answer is often fine. Here, the one thing that can’t happen is money going wrong. A payment that says “pending” for a minute is far better than one that’s quick and wrong.',
					},
					compare: {
						title: 'The promises',
						rows: [
							[
								'Exactly once',
								'No double payments, no money lost between two banks.',
							],
							[
								'Quick',
								'An answer within a few seconds, while the shopkeeper waits.',
							],
							[
								'Never unsure for long',
								'A stuck payment is settled one way or the other, soon.',
							],
							[
								'Money comes back',
								'Taken but not delivered means returned, without asking.',
							],
							[
								'Survives festival days',
								'Record days arrive in minutes, not over weeks.',
							],
						],
					},
				},
				{
					title: 'Thousands of payments a second',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					set: everything,
					facts: [
						{
							label: 'UPI payments, May 2025',
							value: '18.6 billion',
							hint: 'in one month',
						},
						{
							label: 'Across India, on average',
							value: 'about 7,000/s',
							hint: '18.6 billion ÷ 31 days ÷ 86,400 s',
						},
						{ rate: 'up-pay', label: 'Our app, a busy evening' },
					],
					body: [
						'UPI handled 18.6 billion payments in May 2025. That’s about 600 million a day, or about 7,000 every second on average, and far more at the busiest hours. On 18 October 2025, during Diwali week, it handled a record 754 million in one day.',
						'Our app is one of the big ones: say a third of all UPI, 200 million payments a day. That’s about 2,300 a second on average, and nearly twice that on a busy evening: 4,000. PhonePe has said it handles more than 8,000 a second at its peak.',
					],
					see: ['napkin-math', 'throughput'],
				},
				{
					title: 'More questions than payments',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					draw: ['up-name', 'up-balance', 'up-status'],
					set: everything,
					facts: [
						{ rate: 'up-name', label: 'Name checks a second' },
						{ rate: 'up-balance', label: 'Balance checks a second' },
						{ rate: 'up-status', label: 'Status checks a second' },
					],
					body: [
						'Before almost every payment, the app checks whose UPI ID it is, so Ananya sees “Raju Tea Stall” before typing her PIN: another 4,000 a second. People check their balance, 1,500 a second. And say 1 payment in 30 is still pending after a few seconds, and each is asked about up to three times: 400 status checks a second.',
						'Each of these is a question to a bank, through NPCI. None of them moves money, but together they’re more than all the payments, and every bank has to answer them.',
					],
				},
				{
					title: 'How much there is to keep',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					set: everything,
					facts: [
						{
							label: 'Our payments a day',
							value: 'about 200 million',
							hint: 'a third of all UPI',
						},
						{
							label: 'Their records',
							value: '200 GB',
							hint: 'a day, at about 1 KB each',
						},
						{ label: 'In a year', value: 'about 73 TB', hint: 'and kept for years' },
					],
					body: [
						'Say our app carries about a third of all UPI: 200 million payments a day. Each record is small, about a kilobyte: who paid whom, how much, its ID, and every change of state with its time.',
						'That’s 200 GB a day, about 73 TB a year, and payment records are kept for years. Not huge by itself, but every write must be safe: a payment the app forgets is a payment nobody can explain.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'What the numbers tell us',
					show: ['payer-app', 'up-upi'],
					journey: 'up-pay',
					draw: ['up-name', 'up-balance', 'up-status'],
					set: everything,
					body: [
						'Three things stand out. First, every payment must happen exactly once, however many times a message is lost or sent again. That shapes everything.',
						'Second, most of the work isn’t ours. The money is in banks; NPCI connects them. Our app has to be correct even when they’re slow, down, or silent.',
						'Third, questions outnumber payments, and they land on the same banks. Asking too often can hurt payments, and on one day in 2025, it did.',
					],
					compare: {
						title: 'Each kind of request, and what it needs',
						rows: [
							[
								'Payments: 4,000 a second',
								'Exactly once, with a record saved before anything is sent.',
							],
							[
								'Name checks: 4,000 a second',
								'Quick and read-only, answered by a bank.',
							],
							[
								'Balance checks: 1,500 a second',
								'Read-only, but every one goes to the bank. Limit them.',
							],
							[
								'Status checks: 400 a second',
								'Only when an answer went missing, and not too often.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the design this course builds, on an ordinary day. Follow “Pay at a shop” and count the parts that belong to someone else.',
				journey: 'pay',
				set: { autoscale: true },
			},
		},
	],
};
