import type { CourseModule } from '../withCourse';

/**
 * The hard problems, part one: getting the video to everyone. The CDN and
 * its cache, making every film in many versions, and the app choosing the
 * quality piece by piece. These lessons use the design's own parts.
 */

const video = ['viewer-app', 'cdn', 'video-storage'];
const encoding = [
	'studio-app',
	'api-gateway',
	'upload-service',
	'encode-queue',
	'encoders',
	'video-storage',
	'catalog-service',
];
/** A new season arrives: five times the usual encoding work, all at once. */
const newSeason = { more: { 'add-film': 5 } };

export const delivery: CourseModule = {
	lessons: [
		{
			id: 'video-nearby',
			title: 'Getting video close to everyone',
			summary:
				'How a CDN works, why the cache hit rate is everything, the long tail of rarely watched films, and Netflix’s answer: its own servers inside internet providers, filled at night.',
			steps: [
				{
					title: 'A copy next door',
					show: video,
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					copies: true,
					facts: [{ busy: 'cdn' }, { load: 'video-storage' }, 'succeed'],
					body: [
						'A CDN is a lot of servers spread out near the viewers, each keeping the films that are watched nearby. Each viewer is sent to a server close to them, often in the same city.',
						'When the server has the piece, that’s a hit, and it sends it straight away. When it doesn’t, that’s a miss: it fetches the piece from **Video storage**, sends it, and keeps it for the next viewer.',
						'Here, 99 pieces in 100 are hits. So about 350,000 pieces a second go out, counting live, and only about 3,600 a second reach storage.',
					],
					see: ['cdn', 'caching'],
				},
				{
					title: 'The long tail',
					show: video,
					journey: 'watch',
					set: { hitRate: { cdn: 0.9 } },
					copies: true,
					facts: [{ busy: 'video-storage' }, { load: 'video-storage' }, 'succeed'],
					body: [
						'A few hundred titles get most of the viewing: this week’s new episodes, the big films. Behind them is a long tail of thousands of titles, each watched now and then by a few people somewhere.',
						'A CDN server can’t keep everything, so some pieces of the long tail are always missing. Here, one piece in ten is a miss: ten times as many requests reach storage, and it’s getting busy.',
						'The hit rate is what makes or breaks a CDN. Going from 99% to 90% sounds small; for storage behind it, it’s ten times the work.',
					],
				},
				{
					title: 'Too many misses',
					show: video,
					journey: 'watch',
					set: { hitRate: { cdn: 0.8 } },
					copies: true,
					facts: [{ busy: 'video-storage' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'At one piece in five missing, storage gets more than it can take. Pieces that miss arrive late, and viewers watching the long tail start to see the spinning wheel.',
						'The fix isn’t more storage. It’s keeping the right films in the right places before anyone asks.',
					],
				},
				{
					title: 'Inside your internet provider',
					show: video,
					journey: 'watch',
					copies: true,
					body: [
						'Netflix built its own CDN, Open Connect, starting in 2011. Its servers sit at internet exchange points, where providers connect to each other, and also inside internet providers’ own buildings: Netflix gives the servers free to providers that qualify.',
						'When the box is inside their provider, the video never crosses the wider internet. It comes from nearby, often the same city.',
						'Those servers hold only video and pictures. They know nothing about members, what they’ve watched or what they pay: all of that stays in the main data centre.',
					],
				},
				{
					title: 'Filling up at night',
					show: video,
					journey: 'watch',
					copies: true,
					facts: [{ busy: 'cdn' }],
					body: [
						'A normal CDN fills itself when a viewer asks for something it doesn’t have. Netflix does better: it predicts what each place will watch tomorrow, and sends those films to the servers at night, when the internet is quiet.',
						'By evening, the films people want are already there. The servers can also fill from each other, so not every film comes from the centre.',
						'This works because a film library changes slowly and viewing is predictable. A live match can’t be filled ahead: that’s a lesson of its own.',
					],
				},
				{
					title: 'Which server, for which viewer?',
					show: ['viewer-app', 'api-gateway', 'playback-service', 'cdn', 'video-storage'],
					journey: 'press-play',
					current: [['api-gateway', 'playback-service']],
					body: [
						'Something has to tell each app which CDN server to use. At Netflix, every server reports to the main data centre how healthy it is, which networks it can reach, and which files it holds.',
						'When someone presses play, a steering service uses that to pick the servers that have the film, are close to the viewer’s network, and aren’t too busy, and the **Playback service** sends back their addresses.',
						'The CDN servers only send bytes; the decisions are made centrally. This split, a control plane that decides and a data plane that delivers, is why a busy night of video never slows down the play button.',
					],
					compare: {
						title: 'Ways to deliver video',
						rows: [
							[
								'From your own data centre',
								'Simple, but everything crosses the internet. Fine for small audiences.',
							],
							[
								'A commercial CDN',
								'Servers everywhere, paid by use, nothing to run. Most streaming services start here.',
							],
							[
								'Your own servers inside providers',
								'Cheapest and closest at huge scale, like Netflix. A big investment.',
							],
							[
								'Several CDNs at once',
								'Steer viewers to whichever works best, and survive one failing.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following “Keep watching”. Select the CDN and move its hit rate: watch what happens to Video storage.',
				journey: 'watch',
				set: { autoscale: true },
			},
		},
		{
			id: 'many-versions',
			title: 'One film, many versions',
			summary:
				'The ladder of sizes and qualities, codecs, a recipe tuned for each film, encoding in chunks on many machines at once, and what happens when a whole season arrives.',
			steps: [
				{
					title: 'A ladder of versions',
					show: encoding,
					journey: 'add-film',
					current: [['encode-queue', 'encoders']],
					body: [
						'A phone on a slow train connection might manage half a megabit a second; a 4K TV on fibre, twenty. One file can’t suit both.',
						'So every film is encoded into a ladder of versions: each rung a size and a bit rate. The viewer’s app climbs up and down it as their connection changes.',
					],
					example: {
						says: 'One ladder.',
						data: {
							'240p': '0.3 Mbps, a phone on a weak signal',
							'480p': '1 Mbps',
							'720p': '2.5 Mbps',
							'1080p': '5 Mbps, most TVs',
							'4K': '15 Mbps, big TVs on fast connections',
						},
					},
				},
				{
					title: 'Squeezing the bits: codecs',
					show: encoding,
					journey: 'add-film',
					current: [['encode-queue', 'encoders']],
					body: [
						'A codec is the method used to compress the video. Newer codecs fit the same picture into fewer bits, but take far more work to encode, and older devices can’t play them.',
						'So a film is usually encoded more than once: in H.264, which plays everywhere, and in a newer codec for devices that support it. Netflix builds a separate ladder for each codec family, H.264 and AV1 among them.',
					],
					compare: {
						title: 'Codecs',
						rows: [
							[
								'H.264 (AVC)',
								'Plays on nearly everything. The safe default, but the biggest files.',
							],
							[
								'H.265 (HEVC)',
								'About the same picture in fewer bits. Common on TVs; licensing is complicated.',
							],
							[
								'AV1',
								'Free to use, and smaller still. Slow to encode, and only newer devices play it.',
							],
						],
					},
				},
				{
					title: 'A recipe for each film',
					show: encoding,
					journey: 'add-film',
					current: [['encode-queue', 'encoders']],
					body: [
						'A simple cartoon with flat colours looks perfect at a low bit rate. A dark, rainy action scene needs far more. One ladder for everything wastes bits on the first and shortchanges the second.',
						'So Netflix first analyses how complex each title is, then works out its own ladder. Afterwards, it measures the result with VMAF, a score that predicts how good each version looks to people, by comparing it with the original.',
					],
				},
				{
					title: 'Many machines at once',
					show: encoding,
					journey: 'add-film',
					current: [
						['encode-queue', 'encoders'],
						['encoders', 'video-storage'],
					],
					copies: true,
					facts: [{ busy: 'encoders' }, { copies: 'encoders' }],
					body: [
						'Encoding a 90-minute film into one version on one machine can take hours; into every version, a day or more.',
						'So the film is cut into chunks a few minutes long. Each chunk, in each version, is one job on the **Encoding queue**, and many **Encoder** machines take jobs at once. When every chunk is done, the chunks are joined back together and checked.',
						'Netflix’s pipeline works this way: split, encode each chunk, assemble. A film that would take a day or more on one machine is ready in well under an hour.',
					],
					example: {
						says: 'One film, as jobs.',
						data: {
							film: '90 minutes, in 3-minute chunks: 30 chunks',
							versions: '9 rungs × 2 codecs = 18',
							jobs: '30 × 18 = 540, all at once if there are machines',
						},
					},
					see: ['message-queues', 'batch-stream'],
				},
				{
					title: 'A whole season at once',
					show: encoding,
					journey: 'add-film',
					set: newSeason,
					copies: true,
					facts: [{ busy: 'encoders' }, { backlog: 'encoders' }, 'succeed'],
					tags: [{ text: 'Falls behind', tone: 'wait' }],
					body: [
						'A new season arrives, every episode at once, five times the usual work. The **Encoder** machines can’t keep up, and jobs pile up in the queue.',
						'Nothing fails, and no viewer notices: the queue just gets longer, and the new episodes take longer to appear. That’s the point of a queue: a rush turns into a wait, not an error.',
					],
				},
				{
					title: 'More encoders, while the rush lasts',
					show: encoding,
					journey: 'add-film',
					set: { ...newSeason, copies: { encoders: 15 } },
					copies: true,
					facts: [{ busy: 'encoders' }, { backlog: 'encoders' }],
					body: [
						'Encoding is the perfect work to scale up and down: start more encoder machines when the queue is long, and stop them when it’s empty. Cloud machines that can be taken back at short notice are cheap, and fine here, because a job that’s interrupted can simply run again.',
						'With 15 encoders, the season is ready in good time. And the work is done once: each version is then watched millions of times.',
					],
					compare: {
						title: 'When to make the versions',
						rows: [
							[
								'Ahead of time, every version',
								'Watching never waits. Costs storage for versions few will use.',
							],
							[
								'When first asked for',
								'Saves storage for the long tail, but the first viewer waits.',
							],
							[
								'Ahead for popular, on request for the rest',
								'A common middle ground.',
							],
						],
					},
					see: ['autoscaling'],
				},
			],
			tryIt: {
				text: 'Explore freely opens with a whole season arriving. Change the number of encoders and watch the queue stop growing.',
				journey: 'add-film',
				set: newSeason,
			},
		},
		{
			id: 'smooth-playback',
			title: 'Smooth playback on any connection',
			summary:
				'Pieces and playlists, the app choosing the quality of every piece, starting low and stepping up, half a minute in hand, and how long a piece should be.',
			steps: [
				{
					title: 'Pieces and playlists',
					show: video,
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					body: [
						'Each version of a film is cut into pieces a few seconds long. A playlist lists the versions, and for each version, its pieces in order. This is how HTTP Live Streaming (HLS) works; DASH, the other common format, works the same way.',
						'Every piece is an ordinary file fetched over the web. That’s what lets any CDN serve video: to it, a piece is just a file.',
					],
					example: {
						says: 'The main playlist, simplified.',
						data: {
							'480p, 1 Mbps': 'monsoon-s1e3/480p/index.m3u8',
							'720p, 2.5 Mbps': 'monsoon-s1e3/720p/index.m3u8',
							'1080p, 5 Mbps': 'monsoon-s1e3/1080p/index.m3u8',
							'each of those': 'a list of 765 pieces, 4 seconds each',
						},
					},
				},
				{
					title: 'The app picks the quality',
					show: video,
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					facts: ['rate'],
					body: [
						'The server decides which versions are on offer. The app picks among them, piece by piece: it measures how fast the last few pieces arrived, and how much video it has in hand, and picks the version for the next piece.',
						'That’s adaptive bit rate. The server stays simple, the same for everyone, and each app adapts to its own connection, many times a minute.',
					],
					example: {
						says: 'Meera’s app, choosing.',
						data: {
							'last pieces arrived at': '11 Mbps',
							'video in hand': '28 seconds',
							'next piece': '1080p, 5 Mbps: plenty of room',
						},
					},
				},
				{
					title: 'Start low, then step up',
					show: video,
					journey: 'press-play',
					current: [['viewer-app', 'cdn']],
					body: [
						'At the start, the app knows nothing about the connection, and the viewer is waiting. So the first pieces are fetched at a lower quality, which arrives quickly, and the picture appears within a couple of seconds.',
						'As pieces arrive, the app learns how fast the connection is, and steps up. Within a few seconds, Meera’s TV is at full quality, and most people never notice the start was softer.',
					],
					example: {
						says: 'Meera’s first half minute.',
						data: {
							'0 s': '480p: something on screen fast',
							'8 s': '720p',
							'16 s': '1080p, and it stays there',
						},
					},
				},
				{
					title: 'Half a minute in hand',
					show: video,
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					body: [
						'The app keeps fetching ahead of the picture, about half a minute. That buffer is what absorbs a Wi-Fi wobble or a train going through a tunnel.',
						'When the connection slows, the app steps down a rung for the next pieces, using its buffer while it does. A blurrier picture for a few seconds is far better than a stop: viewers forgive a soft picture, not a spinning wheel.',
						'Apps also report how long each start took and how often they stalled. Added up per internet provider and per CDN site, those numbers show where viewing is suffering, and feed the steering service.',
					],
				},
				{
					title: 'How long should a piece be?',
					show: video,
					journey: 'watch',
					set: { more: { watch: 2 } },
					copies: true,
					facts: [{ load: 'cdn' }, { busy: 'cdn' }],
					body: [
						'Here the pieces are 2 seconds instead of 4. The app can adapt twice as often, and a live match can be closer to real time. But there are twice as many requests to the CDN, though the bytes sent stay about the same.',
						'Longer pieces are cheaper to serve and compress a little better; shorter ones react faster. Most services settle between 2 and 6 seconds.',
					],
					compare: {
						title: 'Piece length',
						rows: [
							['2 seconds', 'Reacts fast, closer to live. Twice the requests of 4.'],
							['4 seconds', 'A common middle ground for films.'],
							[
								'6 seconds or more',
								'Fewer requests, slightly smaller files. Slower to react, further behind live.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following “Keep watching”. Push the traffic up to see how much the CDN can take.',
				journey: 'watch',
				set: { autoscale: true },
			},
		},
	],
};
