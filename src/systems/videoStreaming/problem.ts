import type { CourseModule } from '../withCourse';

/**
 * The problem: what a streaming app must do, and how big the job is. The
 * whole backend is one box here, so the traffic into it can be counted
 * before any design exists. Ids start sp-.
 */

const all = ['sp-watch', 'sp-live', 'sp-browse', 'sp-search', 'sp-play', 'sp-save', 'sp-upload'];
const everything = { only: all };
const asks = (id: string, name: string, rps: number, label: string, from = 'viewer-app') => ({
	id,
	name,
	description: name,
	rps,
	hops: [{ from, to: 'sp-backend', label }],
});

export const problem: CourseModule = {
	parts: [
		{
			id: 'sp-backend',
			name: 'Our system',
			kind: 'service',
			layer: 'services',
			summary:
				'Everything behind the apps, drawn as one box for now: the rest of the course opens it up.',
			why: 'Before choosing any parts, count what has to come in, and go out.',
			onFailure: 'Nothing plays.',
			scaling: 'That’s what the rest of the course is about.',
			capacityPerInstance: 100_000_000,
			instances: 1,
			latencyMs: 1,
		},
	],
	journeys: [
		asks('sp-watch', 'Keep watching', 300_000, 'The next few seconds, please'),
		asks('sp-live', 'Watch a match live', 50_000, 'The newest few seconds'),
		asks('sp-browse', 'Open the home screen', 20_000, 'What should I watch?'),
		asks('sp-search', 'Search', 3_000, 'Find this title'),
		asks('sp-play', 'Press play', 2_000, 'Play this'),
		asks('sp-save', 'Save my place', 30_000, 'Here’s where I am'),
		asks('sp-upload', 'Add a new film', 1, 'Here’s a new film', 'studio-app'),
	],
	lessons: [
		{
			id: 'what-and-how-big',
			title: 'What it must do, and how big',
			summary:
				'What viewers need, the promises a streaming app must keep, and the napkin math that shows where the real load is: the video itself.',
			steps: [
				{
					title: 'What viewers do',
					show: ['viewer-app', 'studio-app', 'sp-backend'],
					journey: 'sp-play',
					draw: ['sp-browse', 'sp-upload'],
					set: everything,
					body: [
						'A viewer opens the app and sees rows of films and shows chosen for them. They search for a title, press play, and watch. Next week, “Continue watching” remembers where they stopped. On a big night, they watch a cricket match live.',
						'Behind the scenes, the studio team adds new films and episodes with the **Studio upload tool**.',
						'Behind both is one system, drawn here as one box. The rest of the course opens it.',
					],
					note: {
						title: 'What we leave out',
						text: 'Sign-up and payments, downloads for offline viewing, profiles and parental controls are real features too. In an interview you’d say so, and pick the few that matter most: browsing, playing, watching smoothly, live, and adding films.',
					},
					see: ['design-approach'],
				},
				{
					title: 'The promises it must keep',
					show: ['viewer-app', 'studio-app', 'sp-backend'],
					journey: 'sp-play',
					draw: ['sp-watch', 'sp-live', 'sp-browse'],
					set: everything,
					body: [
						'The video should start within a couple of seconds of pressing play, and then never stop to buffer.',
						'It should look as good as the viewer’s connection allows: sharp on a big TV on fibre, smaller but smooth on a phone on a train.',
						'A live match should be only seconds behind real life, and the whole thing has to survive the night everyone watches the final.',
					],
					note: {
						title: 'Which promise wins?',
						text: 'When they pull against each other, playing wins. Hotstar’s engineers put it simply: “The video must play!” A slightly blurrier picture, or a home screen without personal rows, is better than a spinning wheel.',
					},
					compare: {
						title: 'The promises',
						rows: [
							[
								'Starts fast',
								'Video on screen within about two seconds of pressing play.',
							],
							[
								'Never stalls',
								'Once playing, no spinning wheel, even when the connection wobbles.',
							],
							[
								'Looks its best',
								'The best quality the connection can carry, changing as it changes.',
							],
							['Live is nearly live', 'Seconds behind the ground, not minutes.'],
							[
								'Survives the final',
								'Millions at once, arriving at the same moment.',
							],
						],
					},
				},
				{
					title: 'A million people, a few seconds at a time',
					show: ['viewer-app', 'sp-backend'],
					journey: 'sp-watch',
					set: everything,
					facts: [
						{
							label: 'Watching at once',
							value: '1.2 million',
							hint: 'an ordinary evening',
						},
						{ rate: 'sp-watch', label: 'Pieces of video a second' },
					],
					body: [
						'Video is sent a few seconds at a time, not as one file. Say each piece is 4 seconds long. On an ordinary evening, 1.2 million people are watching, and each needs a new piece every 4 seconds.',
						'1.2 million ÷ 4 seconds = 300,000 pieces of video every second. Add 100,000 people watching a match live: live pieces are shorter, 2 seconds each, so that’s another 50,000 a second.',
					],
					example: {
						says: 'One piece of video.',
						data: {
							film: 'The Long Monsoon, episode 3',
							piece: '412 of 765, 4 seconds',
							quality: '1080p, 5 Mbps',
							size: 'about 2.5 MB',
						},
					},
					see: ['napkin-math', 'throughput'],
				},
				{
					title: 'Terabits a second',
					show: ['viewer-app', 'sp-backend'],
					journey: 'sp-watch',
					draw: ['sp-live'],
					set: everything,
					facts: [
						{ label: 'Video going out', value: '6 Tbps', hint: '1.2 million × 5 Mbps' },
						{ label: 'One server’s network', value: '10 Gbps', hint: 'a common size' },
						{
							label: 'Servers just to send it',
							value: '600',
							hint: 'and that’s an ordinary evening',
						},
					],
					body: [
						'Now the size. A good HD picture is about 5 megabits a second. 1.2 million viewers × 5 Mbps = 6,000,000 megabits a second: 6 terabits a second.',
						'A typical server’s network card sends 10 gigabits a second. So it would take 600 servers doing nothing but sending video, on an ordinary evening, before any match.',
						'Sending that much from one building would need huge, costly links, and every byte would still cross the country to reach people’s homes.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'Everything else is small',
					show: ['viewer-app', 'studio-app', 'sp-backend'],
					journey: 'sp-browse',
					draw: ['sp-search', 'sp-play', 'sp-save', 'sp-upload'],
					set: everything,
					facts: [
						{ rate: 'sp-browse', label: 'Home-screen requests a second' },
						{ rate: 'sp-play', label: 'Plays a second' },
						{ rate: 'sp-save', label: 'Places saved a second' },
					],
					body: [
						'Everything else the app does is ordinary requests: 20,000 home-screen requests a second, as people open the app and scroll; 3,000 searches; 2,000 presses of play, as each viewer starts something about every 10 minutes (1.2 million ÷ 600 seconds); and 30,000 “here’s where I am” notes, one from each viewer every 40 seconds.',
						'These are a few kilobytes each. Added together, they’re less than a thousandth of the video.',
						'So there are two very different jobs: a huge, simple one, sending the same files to millions of people; and a small, clever one, deciding what to show and what to play.',
					],
				},
				{
					title: 'Every film, many times over',
					show: ['studio-app', 'sp-backend'],
					journey: 'sp-upload',
					set: everything,
					facts: [
						{
							label: 'One title, every version',
							value: '27 GB',
							hint: '90 minutes, two codecs',
						},
						{
							label: 'A library of 20,000',
							value: '540 TB',
							hint: 'about half a petabyte',
						},
					],
					body: [
						'A phone on a slow connection and a 4K TV need different files. So each film is kept in a ladder of nine versions, from tiny to sharp. Together they add up to about 24 megabits for every second of film, and a second set in a newer codec adds about 16 more: about 40 in all.',
						'A 90-minute title is 5,400 seconds × 40 megabits = 216,000 megabits: about 27 GB. A library of 20,000 titles is about half a petabyte, and the studio originals, kept too, are bigger still.',
						'That’s a lot of storage, but it’s stored once and watched millions of times. The work of making the versions is done once, ahead of time.',
					],
				},
				{
					title: 'What the numbers tell us',
					show: ['viewer-app', 'studio-app', 'sp-backend'],
					journey: 'sp-watch',
					draw: ['sp-live', 'sp-browse', 'sp-search', 'sp-play', 'sp-save', 'sp-upload'],
					set: everything,
					body: [
						'Sending video is the job that decides the design: thousands of times more data than anything else. It can’t come from one place; it has to come from servers close to the viewers.',
						'Everything else is ordinary, and can run in an ordinary data centre. Keeping the two apart means a busy evening of video never slows down pressing play.',
						'And the versions are made ahead of time, so watching never waits for them.',
					],
					compare: {
						title: 'Each kind of traffic, and what it needs',
						rows: [
							[
								'Video pieces: 350,000 a second',
								'Huge and the same for everyone. Send from servers near the viewers.',
							],
							[
								'Home screens: 20,000 a second',
								'Mostly the same titles. Keep them in memory.',
							],
							[
								'Places saved: 30,000 a second',
								'Tiny writes, fine to lose one. A store built for writing.',
							],
							[
								'Presses of play: 2,000 a second',
								'Must be quick, and check the viewer may watch.',
							],
							[
								'New films',
								'Few, but a lot of work each. In the background, ahead of time.',
							],
						],
					},
					see: ['reading-or-writing'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the design this course builds, on an ordinary evening. Follow “Keep watching” and see where the video really comes from.',
				journey: 'watch',
				set: { autoscale: true },
			},
		},
	],
};
