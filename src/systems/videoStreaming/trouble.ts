import type { Conditions } from '@/sim/scenario';
import type { CourseModule } from '../withCourse';

/**
 * When things go wrong: the cricket final, and parts breaking. The home
 * screen served from the CDN in panic mode has the id sf-home-cdn.
 */

const matchNight = [
	'viewer-app',
	'load-balancer',
	'api-gateway',
	'cdn',
	'recommendation-service',
	'catalog-service',
	'playback-service',
	'history-service',
];
/** The final: four times the home screens, 25 times the plays, 40 times the live viewers, within minutes. */
const final: Conditions = {
	more: { browse: 4, 'press-play': 25, 'watch-live': 40 },
	sudden: true,
};
/** Copies added in the afternoon, from how many people are expected to watch. */
const scaledAhead: Conditions = {
	...final,
	copies: {
		'load-balancer': 3,
		'api-gateway': 22,
		'recommendation-service': 40,
		'catalog-service': 20,
		'playback-service': 45,
		'history-service': 8,
	},
};
/** Every journey of the design, with the home screen served from the CDN instead of built for each viewer. */
const panicJourneys = [
	'sf-home-cdn',
	'search',
	'press-play',
	'watch',
	'watch-live',
	'live-feed',
	'add-film',
];
/** Panic mode on the final: extras off, the home screen from the CDN, and far fewer copies added. */
const panic: Conditions = {
	only: panicJourneys,
	more: { 'sf-home-cdn': 4, 'press-play': 25, 'watch-live': 40 },
	sudden: true,
	copies: {
		'load-balancer': 3,
		'api-gateway': 12,
		'playback-service': 45,
		'history-service': 8,
	},
};

export const trouble: CourseModule = {
	journeys: [
		{
			id: 'sf-home-cdn',
			name: 'Browse, from the CDN',
			description:
				'In panic mode, everyone gets the same home screen, so the CDN keeps it and hands it out. It’s built again only now and then.',
			rps: 20_000,
			hops: [
				{ from: 'viewer-app', to: 'cdn', label: 'Get tonight’s home screen' },
				{
					from: 'cdn',
					to: 'api-gateway',
					label: 'Build it again, now and then',
					onMiss: true,
				},
				{ from: 'api-gateway', to: 'catalog-service', label: 'Fill in the titles' },
				{ from: 'catalog-service', to: 'catalog-cache', label: 'Read them from memory' },
			],
		},
	],
	lessons: [
		{
			id: 'final',
			title: 'The cricket final',
			summary:
				'Tens of millions arriving at the toss. Why autoscaling failed Hotstar, scaling up before the match, panic mode, and the notification that brings everyone back at once.',
			steps: [
				{
					title: 'The toss',
					show: matchNight,
					journey: 'press-play',
					draw: ['browse'],
					set: final,
					copies: true,
					facts: [
						{ succeed: 'press-play', label: 'Plays that start' },
						{ busy: 'playback-service' },
						{ busy: 'api-gateway' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Big cricket matches in India set world records for streaming: 25.3 million people watching at once on Hotstar at a 2019 World Cup semi-final, 59 million at the 2023 World Cup final, and 65.2 million on JioHotstar at a T20 World Cup semi-final in March 2026.',
						'Here, within minutes of the toss, 4 million people arrive to watch live, forty times an ordinary evening, pressing play twenty-five times as often. The **Playback service** and the **API gateway** get far more than they can take, and most plays fail.',
					],
					see: ['overload'],
				},
				{
					title: 'Why autoscaling can’t keep up',
					show: matchNight,
					journey: 'press-play',
					draw: ['browse'],
					set: { ...final, autoscale: true },
					copies: true,
					facts: [
						{ succeed: 'press-play', label: 'Plays that start' },
						{ copies: 'playback-service' },
					],
					body: [
						'Autoscaling is on, but it’s too slow. Hotstar’s engineers described it in 2019: viewers arrived at over a million a minute, while a new server took about a minute to start, and the cloud sometimes ran out of the machines they asked for.',
						'By the time new copies are ready, millions have already seen an error, and they tap again.',
					],
					see: ['autoscaling'],
				},
				{
					title: 'Scaled up before the toss',
					show: matchNight,
					journey: 'press-play',
					draw: ['browse'],
					set: scaledAhead,
					copies: true,
					facts: [
						{ succeed: 'press-play', label: 'Plays that start' },
						{ copies: 'playback-service' },
						{ busy: 'api-gateway' },
					],
					body: [
						'So for a big match, the servers are started hours before, sized from how many people are expected to watch, and the cloud provider is asked to get the load balancers ready for the crowd. Here, every play starts.',
						'Even starting them is careful. In 2023, Hotstar found that launching 400 servers at once caused errors, so it scaled up in steps of 100 to 300. And it scales on how many people are watching, not on how busy the processors are, because viewers arrive before the processors notice.',
					],
				},
				{
					title: 'Panic mode: the video must play',
					show: matchNight,
					journey: 'press-play',
					draw: ['sf-home-cdn'],
					set: panic,
					copies: true,
					facts: [
						{ succeed: 'press-play', label: 'Plays that start' },
						{ busy: 'api-gateway' },
						{ copies: 'api-gateway' },
					],
					body: [
						'On the biggest nights, the extras are switched off. Hotstar’s “panic mode” turned off recommendations and personal rows to keep the video and payments running.',
						'Everyone gets the same home screen tonight, so the **CDN** keeps it and hands it out, like a piece of video. Hotstar moved anything the same for everyone, like the scorecard, to the CDN on its own address, and made other parts of the app refresh less often.',
						'Here, with the extras off, the same final needs far fewer API gateway copies, and the recommender none at all.',
					],
					see: ['failing-gracefully'],
				},
				{
					title: 'When the notification goes out',
					show: matchNight,
					journey: 'press-play',
					draw: ['sf-home-cdn'],
					set: {
						...panic,
						more: { 'sf-home-cdn': 12, 'press-play': 25, 'watch-live': 40 },
					},
					copies: true,
					facts: [
						{ rate: 'sf-home-cdn', label: 'Home screens a second' },
						{ busy: 'api-gateway' },
						{ succeed: 'press-play', label: 'Plays that start' },
					],
					body: [
						'A notification goes out: “Last over: India need 12 to win”. Millions of phones open the app in the same few seconds. Hotstar called these traffic tsunamis.',
						'With the home screen on the CDN, the wave breaks there: three times the home screens, and the API gateway hardly notices. Many apps also send notifications in waves, a few million at a time, rather than to everyone at once.',
					],
					compare: {
						title: 'What helps on match night',
						rows: [
							[
								'Autoscaling',
								'Too slow for viewers arriving by the million each minute.',
							],
							[
								'Scaling up before the match',
								'The only way to have enough. Start in steps; scale on viewer counts.',
							],
							['Panic mode', 'Extras off, so the video and payments get everything.'],
							[
								'The CDN as the front door',
								'Anything the same for everyone is handed out at the edge.',
							],
							['Notifications in waves', 'Spread the tsunami out.'],
						],
					},
					see: ['cdn'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the final, scaled up ahead. Take away copies of the Playback service and see how close to the edge it was.',
				journey: 'press-play',
				set: scaledAhead,
			},
		},
		{
			id: 'parts-break',
			title: 'When a part breaks',
			summary:
				'The CDN, the encoders, the catalogue database, and the whole front door: what viewers notice, how far it spreads, and what protects each part.',
			steps: [
				{
					title: 'The CDN goes down',
					show: ['viewer-app', 'cdn', 'video-storage'],
					journey: 'watch',
					set: { down: ['cdn'] },
					facts: ['succeed', { busy: 'video-storage' }],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'If the **CDN** stops, every piece of video has to come from **Video storage**, which was built to fill the CDN, not to serve a million viewers. Almost nobody can watch.',
						'That’s why big services use more than one CDN, and the steering service moves viewers from one that’s struggling to another. A single CDN is the one part that can stop all video at once.',
					],
					see: ['redundancy'],
				},
				{
					title: 'The encoders stop',
					show: [
						'studio-app',
						'upload-service',
						'encode-queue',
						'encoders',
						'video-storage',
						'viewer-app',
						'cdn',
					],
					journey: 'add-film',
					draw: ['watch'],
					set: { down: ['encoders'] },
					facts: [
						{ backlog: 'encoders' },
						{ succeed: 'watch', label: 'Video that plays' },
					],
					body: [
						'The **Encoder** machines stop. New films and episodes wait in the queue, and nothing new appears in the app. Viewers don’t notice: everything already encoded plays as normal.',
						'When the encoders come back, they work through the queue. Work that can wait is the easiest kind to protect.',
					],
				},
				{
					title: 'The catalogue database fails',
					show: [
						'viewer-app',
						'api-gateway',
						'catalog-service',
						'catalog-cache',
						'catalog-db',
					],
					journey: 'browse',
					set: { down: ['catalog-db'] },
					facts: ['succeed', { busy: 'catalog-cache' }],
					body: [
						'The **Catalogue database** is down, but the **Catalogue cache** still has nearly everything. Home screens still work, apart from the few that need a title the cache doesn’t have.',
						'The cache was added for speed, and it turns out to be protection too. Some services let a cache keep serving what it has for a while when the database is gone, for exactly this reason.',
					],
				},
				{
					title: 'The front door fails',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'playback-service',
						'cdn',
						'video-storage',
					],
					journey: 'watch',
					draw: ['press-play'],
					set: { down: ['api-gateway'] },
					facts: [
						{ succeed: 'watch', label: 'People already watching' },
						{ succeed: 'press-play', label: 'Plays that start' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'The **API gateway** is down: no home screens, no search, and nobody can press play. But everyone already watching keeps watching. Their apps only need the CDN now, and the playlists they already have.',
						'That’s the split between deciding and delivering paying off. The whole thinking half of the system can fail, and the video carries on.',
						'The thinking half runs in more than one region too, so a whole region going dark sends new plays to another, while the CDN keeps the video flowing.',
					],
					compare: {
						title: 'When a part breaks',
						rows: [
							[
								'CDN',
								'Almost all video stops. Use more than one, and steer between them.',
							],
							['Encoders', 'New titles wait. Nobody watching notices.'],
							['Live encoder', 'The match freezes. Run two, in different places.'],
							[
								'Catalogue database',
								'The cache carries on. A few titles go missing.',
							],
							['Recommender', 'Popular rows instead of personal ones.'],
							['Watch history', 'Plays start from the beginning.'],
							[
								'API gateway or a region',
								'No new plays. People already watching carry on.',
							],
						],
					},
					see: ['disaster-recovery'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening. Take parts down one at a time, and see whether the video keeps playing.',
				journey: 'watch',
				set: { autoscale: true },
			},
		},
	],
};
