import type { CourseModule } from '../withCourse';

/**
 * The problem: what the app must do, and how big the job is. The whole
 * backend is drawn as one box here, so the traffic into it can be counted
 * before any design exists.
 */

const all = ['pb-location', 'pb-price', 'pb-book', 'pb-watch', 'pb-end'];
const everything = { only: all };

export const problem: CourseModule = {
	parts: [
		{
			id: 'pb-backend',
			name: 'Our system',
			kind: 'service',
			layer: 'services',
			summary:
				'Everything behind the two apps, drawn as one box for now: the rest of the course opens it up.',
			why: 'Before choosing any parts, count what has to come in.',
			onFailure: 'Nothing works: riders can’t book, and drivers can’t get rides.',
			scaling: 'That’s what the rest of the course is about.',
			capacityPerInstance: 10_000_000,
			instances: 1,
			latencyMs: 1,
		},
	],
	journeys: [
		{
			id: 'pb-location',
			name: 'Drivers share their location',
			description: 'Every working driver’s phone says where it is, every four seconds.',
			rps: 25_000,
			hops: [{ from: 'driver-app', to: 'pb-backend', label: 'Here I am' }],
		},
		{
			id: 'pb-price',
			name: 'See the price',
			description: 'A rider types where they’re going, and sees what it will cost.',
			rps: 1_500,
			hops: [{ from: 'rider-app', to: 'pb-backend', label: 'What will it cost?' }],
		},
		{
			id: 'pb-book',
			name: 'Book a ride',
			description: 'A rider taps Book.',
			rps: 250,
			hops: [{ from: 'rider-app', to: 'pb-backend', label: 'Book a ride' }],
		},
		{
			id: 'pb-watch',
			name: 'Watch the car come',
			description: 'The rider’s map moves the car as the driver comes closer.',
			rps: 6_000,
			hops: [{ from: 'rider-app', to: 'pb-backend', label: 'Where’s my driver?' }],
		},
		{
			id: 'pb-end',
			name: 'End the trip',
			description: 'The driver taps End trip, and the rider is charged.',
			rps: 250,
			hops: [{ from: 'driver-app', to: 'pb-backend', label: 'Trip done' }],
		},
	],
	lessons: [
		{
			id: 'what-and-how-big',
			title: 'What it must do, and how big',
			summary:
				'What riders and drivers need, the promises the app must keep, and the napkin math that decides the design.',
			steps: [
				{
					title: 'Two apps, one job',
					show: ['rider-app', 'driver-app', 'pb-backend'],
					journey: 'pb-book',
					draw: ['pb-location'],
					set: everything,
					body: [
						'A ride-hailing app is really two apps. **Rider app**: see the price, book a ride, watch the car come, and pay at the end. **Driver app**: go online, share where you are, accept a ride, and end the trip.',
						'Behind them is one system, drawn here as one box. The rest of this course opens the box, one problem at a time.',
						'Before drawing any parts, a good design starts with two questions: what must it do, and how much of it? The answers decide almost everything that follows.',
					],
					note: {
						title: 'What we leave out',
						text: 'Ratings, shared rides, food delivery, driver sign-up and support chats are real features too. In a design interview you’d say so, and pick the few that matter most. Here: prices, booking, matching, the trip and paying.',
					},
					see: ['design-approach'],
				},
				{
					title: 'The promises it must keep',
					show: ['rider-app', 'driver-app', 'pb-backend'],
					journey: 'pb-book',
					draw: ['pb-location', 'pb-price', 'pb-watch', 'pb-end'],
					set: everything,
					body: [
						'Some promises are about speed. A rider should be matched within a few seconds, and the car on their map should move smoothly.',
						'Others are about being exactly right. A driver must never be given two rides at once. A trip must never be lost. A rider must never be charged twice.',
						'And it must keep working when a part breaks, because something always does.',
					],
					note: {
						title: 'Fast, or exactly right?',
						text: 'These two kinds of promise pull in different directions. Fast usually means keeping things in memory and allowing small mistakes. Exactly right usually means a careful database that checks everything. A good design uses each where it fits, and the rest of the course shows where.',
					},
					compare: {
						title: 'The promises, by kind',
						rows: [
							[
								'Fast',
								'Match in seconds. Show prices at once. Move the car on the map smoothly.',
							],
							[
								'Exactly right',
								'One ride per driver. Never lose a trip. Never charge twice.',
							],
							[
								'Always on',
								'Keep booking rides when a part breaks, even if not as well.',
							],
						],
					},
				},
				{
					title: 'Every driver, every four seconds',
					show: ['driver-app', 'pb-backend'],
					journey: 'pb-location',
					set: everything,
					facts: [
						{ label: 'Drivers at work', value: '100,000', hint: 'on a busy evening' },
						{ rate: 'pb-location', label: 'Location updates a second' },
					],
					body: [
						'Start with the drivers. On a busy evening, say 100,000 drivers are at work across the country. Each phone sends its location every four seconds, so the map stays fresh: every four seconds is what Uber said in a 2015 talk.',
						'100,000 drivers ÷ 4 seconds = 25,000 location updates every second. On New Year’s Eve, with two and a half times as many drivers out, it’s over 60,000.',
						'Each update is small: a driver, a place and a time. But there are a lot of them, all day, and each one is out of date four seconds later.',
					],
					example: {
						says: 'One location update.',
						data: {
							driver: 'Arjun (D-48213)',
							where: '12.9352, 77.6245',
							heading: 'north-east, 22 km/h',
							time: '21:02:11',
						},
					},
					see: ['napkin-math', 'throughput'],
				},
				{
					title: 'Riders: prices, bookings, and the map',
					show: ['rider-app', 'pb-backend'],
					journey: 'pb-book',
					draw: ['pb-price', 'pb-watch'],
					set: everything,
					facts: [
						{ rate: 'pb-price', label: 'Price checks a second' },
						{ rate: 'pb-book', label: 'Rides booked a second' },
						{ rate: 'pb-watch', label: 'Map updates a second' },
					],
					body: [
						'Now the riders. At the evening peak, say 250 rides are booked every second: 900,000 an hour across the country.',
						'People check a price several times before booking: a different drop-off, a smaller car. Say six times, so 1,500 price checks a second.',
						'Once booked, the rider watches the car come. Each time the driver sends a new place, every four seconds, it’s passed on to the rider’s map. With about 24,000 riders waiting for a car at any moment, that’s 6,000 map updates a second.',
						'So for every ride booked, there are six price checks, two dozen map updates, and a hundred driver locations. Booking is the important part, but it’s the smallest.',
					],
				},
				{
					title: 'How much there is to keep',
					show: ['rider-app', 'driver-app', 'pb-backend'],
					journey: 'pb-location',
					draw: ['pb-book'],
					set: everything,
					facts: [
						{
							label: 'Every driver’s latest place',
							value: '5 MB',
							hint: 'fits in any server’s memory',
						},
						{ label: 'Every location, kept', value: '108 GB', hint: 'a day, at most' },
						{ label: 'Trips', value: '10 GB', hint: 'a day, kept for years' },
					],
					body: [
						'A location is about 50 bytes. Kept forever, 25,000 a second is 1.25 MB a second: up to 108 GB a day, if the whole day were as busy as the evening.',
						'But finding a driver only needs each driver’s latest place: 100,000 × 50 bytes = 5 MB. That fits in the memory of any server, many times over.',
						'Trips are the opposite. There are about 5 million a day, each a couple of kilobytes: the rider, the driver, the route, the fare, every change of stage. That’s 10 GB a day, nearly 4 TB a year, and it has to be kept safely for years.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'What the numbers tell us',
					show: ['rider-app', 'driver-app', 'pb-backend'],
					journey: 'pb-book',
					draw: ['pb-location', 'pb-price', 'pb-watch', 'pb-end'],
					set: everything,
					body: [
						'Three things stand out. Location updates are by far the biggest load, a hundred times the bookings, and they’re all writes. They must not go into the same database as the trips.',
						'The live locations are tiny, and losing them doesn’t matter much: every driver sends a new one four seconds later. So they can live in memory.',
						'Trips and money are few, but precious. They need a database that never loses them and never mixes them up, even if it’s slower.',
					],
					compare: {
						title: 'Each kind of traffic, and what it needs',
						rows: [
							[
								'Driver locations: 25,000 a second',
								'Tiny, and out of date in seconds. Keep only the latest, in memory.',
							],
							[
								'Map updates: 6,000 a second',
								'Read the latest location, and send it to the rider’s phone as it changes.',
							],
							[
								'Price checks: 1,500 a second',
								'Read far more than they change. Work prices out ahead of time, and keep them close.',
							],
							[
								'Bookings: 250 a second',
								'Must be exactly right: one driver, one trip. A careful database.',
							],
							[
								'Payments: 250 a second',
								'Must happen exactly once, but nobody waits for them. In the background.',
							],
						],
					},
					see: ['reading-or-writing'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the design this course builds, on an ordinary evening. Follow any journey, and compare its numbers with the ones you just worked out.',
				journey: 'share-location',
				set: { autoscale: true },
			},
		},
	],
};
