import type { Conditions } from '@/sim/scenario';
import type { CourseModule } from '../withCourse';
import { rain } from './shared';

/**
 * When things go wrong: a sudden rush, and parts breaking. What fails, how
 * far it spreads, and what actually helps. These lessons use the design's
 * own parts.
 */

const booking = [
	'rider-app',
	'load-balancer',
	'api-gateway',
	'pricing-service',
	'dispatch-service',
	'eta-service',
	'trip-service',
	'trip-db',
];
const shedding: Conditions = { ...rain, shed: ['dispatch-service', 'eta-service'] };
/** New Year’s Eve, with copies added in the afternoon, before it starts. */
const readyForNewYear: Conditions = {
	traffic: 2.5,
	more: { 'request-ride': 6, 'check-price': 5, 'track-driver': 2 },
	sudden: true,
	copies: {
		'load-balancer': 3,
		'api-gateway': 8,
		'realtime-gateway': 8,
		'location-service': 12,
		'geo-index': 10,
		'pricing-service': 12,
		'dispatch-service': 20,
		'eta-service': 60,
		'trip-service': 12,
		'trip-db': 6,
		'surge-worker': 3,
		'payment-service': 4,
		'trip-history': 3,
		'notification-service': 3,
	},
};
const everything = [
	'rider-app',
	'driver-app',
	'load-balancer',
	'api-gateway',
	'realtime-gateway',
	'location-service',
	'pricing-service',
	'dispatch-service',
	'eta-service',
	'trip-service',
	'payment-service',
	'event-stream',
	'surge-worker',
	'notification-service',
	'geo-index',
	'surge-cache',
	'trip-db',
	'trip-history',
	'payment-provider',
	'push-provider',
];
const others = [
	'share-location',
	'check-price',
	'track-driver',
	'end-trip',
	'see-trips',
	'cancel-ride',
];

export const trouble: CourseModule = {
	lessons: [
		{
			id: 'rain',
			title: 'Rush hour in the rain',
			summary:
				'Five times the bookings within minutes. Why autoscaling can’t help, and what does: saying no quickly, letting the price cut demand, and getting ready ahead of the nights you can see coming.',
			steps: [
				{
					title: 'It starts to rain',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: rain,
					copies: true,
					facts: ['succeed', 'wait', { busy: 'dispatch-service' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'It starts raining hard at rush hour. Within minutes, about seven times as many people want a ride as on an ordinary evening, and six times as many check prices.',
						'**Dispatch**, the **ETA service** and the **Pricing service** get far more than they can handle. Bookings queue up, wait about three seconds, and about half of them fail. Rohit taps Book, waits, and sees “No cars available”.',
					],
					see: ['overload'],
				},
				{
					title: 'Autoscaling is too slow',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: { ...rain, autoscale: true },
					copies: true,
					facts: ['succeed', { copies: 'dispatch-service' }],
					body: [
						'Autoscaling is on, and it sees the load. But a new copy takes minutes to start, warm up and join the load balancer. The rain took less time than that.',
						'So for the first ten or fifteen minutes, the copies stay as they were, and bookings keep failing. Autoscaling is for traffic that builds up over an hour, like an ordinary Friday night.',
					],
					see: ['autoscaling'],
				},
				{
					title: 'If the rush had come slowly',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: { ...rain, sudden: false, autoscale: true },
					copies: true,
					facts: ['succeed', 'wait', { copies: 'dispatch-service' }],
					body: [
						'The same crowd, arriving over an hour instead of a few minutes: autoscaling adds copies of Dispatch and the ETA service as the load grows, and every booking works.',
						'The difference isn’t how many people come. It’s how fast. For a sudden rush, the system has to cope with the copies it already has.',
					],
				},
				{
					title: 'Say no quickly',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: shedding,
					copies: true,
					facts: ['succeed', 'wait'],
					body: [
						'First, stop making it worse. An overloaded Dispatch lets requests wait in a long line until they time out, two seconds each, and riders tap again, which adds more.',
						'Instead, when Dispatch and the ETA service are full, they turn away the extra at once: “No cars right now, try again in a moment”. The requests they do take are answered quickly, because the line stays short.',
						'About as many bookings work as before, but nobody waits two seconds to be told no. This is load shedding.',
					],
					see: ['rate-limiting', 'failing-gracefully'],
				},
				{
					title: 'Let the price do the work',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: { ...shedding, more: { 'request-ride': 2.5, 'check-price': 4 } },
					copies: true,
					facts: ['succeed', 'wait', { busy: 'dispatch-service' }],
					body: [
						'Within a minute or two, surge pricing raises the price in the rainy areas. People still check prices, but fewer book: some wait for the rain to stop, some take the metro.',
						'Here, half as many book. Far more of those bookings work, and over the next quarter of an hour, more drivers head to where the price is higher. The rush is spread out, from both sides.',
						'Surge isn’t only about money. It’s the one tool that reduces the load at the source, in minutes, when no amount of servers can be added in time.',
					],
				},
				{
					title: 'Ready before it starts',
					show: booking,
					journey: 'request-ride',
					draw: ['check-price'],
					set: readyForNewYear,
					copies: true,
					facts: ['succeed', 'wait', { copies: 'dispatch-service' }],
					body: [
						'Some rushes can be seen coming: New Year’s Eve, a cricket final, a festival. For those, the copies are added in the afternoon, from what last year looked like, before anyone books.',
						'Here it’s midnight on New Year’s Eve: fifteen times an ordinary evening’s bookings, 3,750 a second, arriving at once. Because the system is already big enough, every booking works.',
						'Scaling ahead costs money for a few hours of idle servers. It’s far cheaper than a night of failed bookings that makes the news.',
					],
					compare: {
						title: 'What helps with a rush',
						rows: [
							[
								'Autoscaling',
								'Traffic that builds over an hour. Too slow for a sudden rush.',
							],
							[
								'Saying no quickly',
								'Any overload. Keeps the answers fast, and stops retries piling up.',
							],
							['Surge pricing', 'Cuts demand, and brings drivers, within minutes.'],
							[
								'Scaling ahead',
								'Nights you can see coming. The only thing that handles them fully.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens in the rain. Try turning requests away at Dispatch, adding copies, or pushing the traffic down, and see which helps most.',
				journey: 'request-ride',
				set: { ...rain, autoscale: true },
			},
		},
		{
			id: 'parts-break',
			title: 'When a part breaks',
			summary:
				'The trip database, the event stream, the location index, and a whole region going dark. What riders notice, how far it spreads, and what protects each part.',
			steps: [
				{
					title: 'The trip database fails',
					show: everything,
					journey: 'request-ride',
					draw: others,
					set: { down: ['trip-db'] },
					facts: [
						'succeed',
						{ succeed: 'track-driver', label: 'Maps that update' },
						{ succeed: 'check-price', label: 'Price checks that work' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Every booking and every trip ending needs the **Trip database**, so they all fail. But maps keep moving, and 97 in 100 price checks still work: they read the surge cache, not the trip database.',
						'This is the part that can’t go down, which is why it’s never one machine. Its data is copied to servers in several data centres, and if one fails, another takes over in seconds, without losing a trip.',
					],
					see: ['redundancy', 'leader-failover'],
				},
				{
					title: 'The event stream stops',
					show: everything,
					journey: 'end-trip',
					draw: ['request-ride', 'share-location'],
					set: { down: ['event-stream'] },
					facts: [
						'succeed',
						'background',
						{ succeed: 'request-ride', label: 'Bookings that work' },
					],
					body: [
						'Now the **Event stream** stops. Bookings work and trips end, because nobody waits for it. But everything that reads it stops: charges, surge prices and cancel messages.',
						'Nothing that happened is lost, as long as the services that post to it keep what they couldn’t send, in an outbox, and send it when the stream is back. The background catches up.',
						'The stream is copied too: Kafka keeps each event on several servers, so one failing doesn’t stop it.',
					],
					see: ['event-logs'],
				},
				{
					title: 'The location index restarts',
					show: everything,
					journey: 'request-ride',
					draw: ['track-driver', 'share-location'],
					set: { down: ['geo-index'] },
					facts: ['succeed', { succeed: 'track-driver', label: 'Maps that update' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'The **Driver location index** is down: no drivers can be found, and maps stop moving.',
						'But here, keeping it in memory pays off. When it starts again, it’s empty, and four seconds later every driver has sent a new location. Restoring a database from a backup can take hours. This one refills itself in seconds.',
						'That’s why there was no need to make it as safe as the trip database: what it holds is easy to get back.',
					],
				},
				{
					title: 'A whole region goes dark',
					show: everything,
					journey: 'request-ride',
					draw: others,
					copies: true,
					body: [
						'Sometimes a whole data centre region is lost: power, network, or a bad change. So the system runs in two regions at once, each able to take all the traffic.',
						'Phones reconnect to the other region. The trip database keeps copies in both regions, plus a tie-breaking copy in a third, so the copies left can still agree, and no trip is lost. Kafka copies events between regions, and the surge calculator runs in both, so prices carry on. Uber runs surge pricing in several regions at once in just this way.',
						'Running twice costs twice. But for a system people stand on street corners waiting for, a region outage can’t mean a country with no rides.',
					],
					compare: {
						title: 'When a part breaks',
						rows: [
							[
								'Trip database',
								'Booking and ending trips stop. Copies in several places, and a quick takeover.',
							],
							[
								'Event stream',
								'Background work waits, then catches up. Copies of every event.',
							],
							['Location index', 'Matching stops, for seconds. It refills itself.'],
							[
								'ETA service',
								'Worse matches, as long as it’s optional and has a circuit breaker.',
							],
							[
								'Surge cache',
								'Can drag the trip database down. Fall back to the last prices.',
							],
							['Payment provider', 'Charges wait. Trips carry on.'],
							['A region', 'The other region takes it all.'],
						],
					},
					see: ['disaster-recovery', 'replication'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening. Take parts down one at a time, and see how far each failure spreads.',
				journey: 'request-ride',
				set: { autoscale: true },
			},
		},
	],
};
