import type { CourseModule } from '../withCourse';

/** Putting it together: the whole design, the way you'd present it in a 45-minute interview. */

const everything = [
	'viewer-app',
	'studio-app',
	'load-balancer',
	'api-gateway',
	'cdn',
	'catalog-service',
	'search-service',
	'recommendation-service',
	'playback-service',
	'history-service',
	'upload-service',
	'live-encoder',
	'encode-queue',
	'encoders',
	'catalog-cache',
	'catalog-db',
	'search-index',
	'history-db',
	'video-storage',
	'broadcaster',
];
const others = ['browse', 'search', 'watch', 'watch-live', 'live-feed', 'add-film'];

export const together: CourseModule = {
	lessons: [
		{
			id: 'interview',
			title: 'The whole design in 45 minutes',
			summary:
				'How to present a streaming service in a design interview: the questions to ask, the numbers, the API and the data, the diagram, two deep dives, what breaks, and the questions you’ll be asked.',
			steps: [
				{
					title: 'Minutes 0–5: what it must do',
					show: ['viewer-app', 'studio-app'],
					journey: 'press-play',
					body: [
						'Agree what you’re building first. Viewers browse, search, play, resume, and watch live; the studio adds films. The promises: start in about two seconds, never stall, the best quality the connection allows, and survive the biggest night.',
						'Ask: films only, or live too? How many viewers at once, and how many on the biggest night? Phones, TVs, or both?',
					],
					example: {
						says: 'Questions worth asking.',
						data: {
							'How many?':
								'1.2 million watching on an evening; millions more for a big match',
							'Live?': 'Yes: cricket',
							'Devices?': 'Phones on mobile data, and 4K TVs',
						},
					},
					see: ['design-approach'],
				},
				{
					title: 'Minutes 5–10: the numbers',
					show: ['viewer-app', 'studio-app'],
					journey: 'press-play',
					facts: [
						{ label: 'Video going out', value: '6 Tbps', hint: '1.2 million × 5 Mbps' },
						{ label: 'Pieces of video', value: '300,000/s', hint: '4-second pieces' },
						{ label: 'Library, every version', value: '540 TB', hint: '20,000 titles' },
					],
					body: [
						'Work out a few numbers out loud. 1.2 million viewers × 5 Mbps is 6 terabits a second: hundreds of servers just to send it, before any final. Everything else the app does is less than a thousandth of that.',
						'Then say what that means: the video must come from servers near the viewers, and the rest is an ordinary, small system. That one observation shapes the whole design.',
					],
					see: ['napkin-math'],
				},
				{
					title: 'Minutes 10–15: the API',
					show: ['viewer-app', 'load-balancer', 'api-gateway', 'cdn'],
					journey: 'press-play',
					draw: ['watch'],
					body: [
						'Name the few calls. Most go through the API gateway. The video doesn’t: after pressing play, the app fetches playlists and pieces from the CDN, as plain files.',
						'Point out that play returns addresses, not video, and that the server offers the versions while the app chooses among them, piece by piece.',
					],
					example: {
						says: 'The app’s calls.',
						data: {
							'GET /home': 'rows of titles for this viewer',
							'GET /search?q=': 'matching titles',
							'POST /play':
								'title, device → playlist addresses, start point, licence server address',
							'POST /licence': 'the device’s DRM asks for the key',
							'PUT /progress': 'title, position: every 40 seconds',
							'from the CDN': 'playlists and pieces, as files',
						},
					},
					see: ['apis'],
				},
				{
					title: 'Minutes 15–20: the data',
					show: [
						'catalog-service',
						'history-service',
						'catalog-cache',
						'catalog-db',
						'search-index',
						'history-db',
						'video-storage',
					],
					journey: 'browse',
					draw: ['search', 'press-play'],
					body: [
						'Say what’s stored, and where. Titles in a relational database, read almost entirely from a cache. A search index built from them. Watch history in a store built for writes, split by viewer, where the newest note wins; Netflix uses Cassandra. And the video as files in object storage, in every version, sent out to the CDN.',
					],
					example: {
						says: 'What’s kept.',
						data: {
							title: 'id, names, pictures, episodes, countries it’s licensed in',
							'watch history': 'viewer, title → position, time of the note',
							'video storage': 'title / version / piece number → file',
							'CDN server': 'the pieces watched near it, filled at night',
						},
					},
					see: ['sharding'],
				},
				{
					title: 'Minutes 20–30: draw it',
					show: everything,
					journey: 'press-play',
					draw: others,
					copies: true,
					facts: [{ succeed: 'press-play', label: 'Plays that start' }, { busy: 'cdn' }],
					body: [
						'Draw it in two halves: the thinking half, behind the API gateway, and the delivering half, the CDN and storage. Walk one press of play through it, then show the pieces flowing from the CDN.',
						'Then the two background paths: new films through the queue and encoders, and the live match through the live encoder.',
					],
				},
				{
					title: 'Minutes 30–40: go deep on two things',
					show: [
						'viewer-app',
						'cdn',
						'video-storage',
						'encode-queue',
						'encoders',
						'live-encoder',
					],
					journey: 'watch',
					draw: ['add-film', 'watch-live'],
					body: [
						'Have two ready. The CDN: hit rates, the long tail, filling at night, steering. And adaptive bit rate: the ladder, codecs, the app choosing each piece, starting low, the buffer, piece length.',
						'If live comes up: pieces made as it happens, everyone asking for the newest one, collapsing requests, and how far behind real life.',
					],
				},
				{
					title: 'Minutes 40–45: what breaks, and the final',
					show: everything,
					journey: 'press-play',
					draw: others,
					copies: true,
					body: [
						'Finish with the big night and with failure. For the final: scale up hours before, in steps; panic mode switches off the extras; anything the same for everyone comes from the CDN. For failures: more than one CDN; optional extras with circuit breakers; and the video carrying on even when the thinking half is down.',
					],
					see: ['failing-gracefully', 'autoscaling'],
				},
				{
					title: 'Questions you might be asked',
					show: everything,
					journey: 'press-play',
					draw: others,
					body: [
						'Short answers to the questions that come up most. Each one has a lesson of its own earlier in this course.',
					],
					compare: {
						title: 'Questions, and short answers',
						rows: [
							[
								'Why not send video from your servers?',
								'6 Tbps on an ordinary evening. It has to come from near the viewers: a CDN.',
							],
							[
								'How does quality adapt?',
								'The app picks the version of each piece, from its speed and its buffer.',
							],
							[
								'Why many versions of a film?',
								'Different screens and connections. Made once, ahead of time, in chunks on many machines.',
							],
							[
								'How does play start so fast?',
								'One call decides everything; the first pieces come at a lower quality.',
							],
							[
								'What if the CDN misses a lot?',
								'Storage gets swamped. Fill popular films ahead, at night.',
							],
							[
								'How does live work?',
								'Pieces made as it happens; the CDN collapses requests for the newest one.',
							],
							[
								'What about the final?',
								'Scale up before it, switch extras off, and hand out what’s the same for everyone from the CDN.',
							],
							[
								'What if the API goes down?',
								'No new plays, but people watching carry on: the CDN doesn’t need it.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the whole design. Pick a night, break something, and explain out loud what happens and why, as you would in an interview.',
				journey: 'press-play',
				set: { autoscale: true },
			},
		},
	],
};
