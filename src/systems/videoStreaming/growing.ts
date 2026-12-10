import type { CourseModule } from '../withCourse';

/**
 * Growing the design: one server sending films from its disk, where it
 * breaks, how the work is split, and one evening of watching through the
 * result. The simple version's parts start sg-.
 */

const everyJourney = [
	'browse',
	'search',
	'press-play',
	'watch',
	'watch-live',
	'live-feed',
	'add-film',
];
const everyPart = [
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

export const growing: CourseModule = {
	parts: [
		{
			id: 'sg-server',
			name: 'Video server',
			kind: 'service',
			layer: 'services',
			summary:
				'One server with the films on its own disks. It answers the app, and sends the video, a piece at a time. Its 10 Gbps network card can send about 500 pieces a second.',
			why: 'It’s the simplest thing that works: one program, one place.',
			onFailure: 'Nothing plays until it’s back.',
			scaling: 'More copies, each with every film, in the same building.',
			capacityPerInstance: 500,
			instances: 1,
			latencyMs: 30,
		},
	],
	journeys: [
		{
			id: 'sg-watch',
			name: 'Keep watching, from one server',
			description: 'Every viewer’s app asks the server for the next piece of video.',
			rps: 300_000,
			hops: [{ from: 'viewer-app', to: 'sg-server', label: 'The next few seconds, please' }],
		},
	],
	lessons: [
		{
			id: 'simplest',
			title: 'The simplest version, and where it breaks',
			summary:
				'One server sending films from its own disk: fine for a thousand viewers, hopeless for a million, unless you fill a building with hundreds of them.',
			steps: [
				{
					title: 'One server, films on its disk',
					show: ['viewer-app', 'sg-server'],
					journey: 'sg-watch',
					set: { only: ['sg-watch'], traffic: 0.001 },
					facts: ['rate', { busy: 'sg-server' }, 'succeed'],
					body: [
						'Start simple. One **Video server** keeps every film on its own disks, and sends each viewer the next few seconds when their app asks.',
						'With 1,200 viewers, it sends 300 pieces a second, and its network card has room to spare. For a small service, a school or a company’s training videos, this is fine.',
					],
				},
				{
					title: 'An ordinary evening',
					show: ['viewer-app', 'sg-server'],
					journey: 'sg-watch',
					set: { only: ['sg-watch'] },
					facts: ['rate', { busy: 'sg-server' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now 1.2 million viewers: 300,000 pieces a second. The server can send about 500. It’s asked for six hundred times what it can do.',
						'Almost every piece arrives too late, and every viewer sees a spinning wheel.',
					],
					see: ['overload'],
				},
				{
					title: 'Hundreds of servers in one building',
					show: ['viewer-app', 'sg-server'],
					journey: 'sg-watch',
					set: { only: ['sg-watch'], copies: { 'sg-server': 700 } },
					copies: true,
					facts: [{ busy: 'sg-server' }, { copies: 'sg-server' }, 'succeed'],
					body: [
						'So buy 700 servers, each with every film. In the simulation, that works. In real life, three things go wrong.',
						'Six terabits a second have to leave one building, through links to the rest of the internet that would have to be enormous, and costly. Every piece crosses the whole country to reach a viewer, through busy links where it can be slowed down. And a viewer in Chennai waits on a server in Delhi.',
						'Meanwhile, the ordinary parts of the app, the home screen and the play button, share those servers, and wait behind the video.',
					],
					see: ['up-or-out'],
				},
				{
					title: 'Two kinds of work',
					show: ['viewer-app', 'sg-server'],
					journey: 'sg-watch',
					set: { only: ['sg-watch'], copies: { 'sg-server': 700 } },
					body: [
						'The fix isn’t more servers in one place. It’s separating the two jobs.',
						'The video goes out from servers close to the viewers: in every city, even inside their internet provider. The rest of the app, deciding what to show and what to play, stays in an ordinary data centre, where it has nothing to do with the video’s bytes.',
					],
					compare: {
						title: 'The two jobs',
						rows: [
							[
								'Sending video',
								'Huge, simple, and the same for everyone. From near the viewer.',
							],
							[
								'Everything else',
								'Small, but needs thinking: who you are, what to show, what to play. In one place.',
							],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on the one-server design, on an ordinary evening. Add copies and watch how busy the server stays: at 100 copies it’s still six times too busy. It would take about 600.',
				journey: 'sg-watch',
				set: { only: ['sg-watch'] },
			},
		},
		{
			id: 'splitting-up',
			title: 'Splitting it up',
			summary:
				'The video from a CDN, near the viewers; everything else through one front door; films prepared ahead in the background; and live matches on a path of their own.',
			steps: [
				{
					title: 'The video comes from nearby',
					show: ['viewer-app', 'cdn', 'video-storage'],
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					copies: true,
					facts: ['rate', { busy: 'cdn' }, { load: 'video-storage' }],
					body: [
						'The **Viewer app** fetches each piece of video from the **CDN**: thousands of servers in cities everywhere, each keeping the films watched nearby. Each viewer is sent to one nearby.',
						'Almost every piece is already there. Only the rare piece a CDN server doesn’t have is copied from **Video storage**, the one place every version of every film is kept safely.',
						'Here, 300,000 pieces a second go out from the CDN, and only a few thousand reach storage. Each CDN copy in the diagram stands for a whole site: a room of servers in one city.',
					],
					see: ['cdn'],
				},
				{
					title: 'Everything else through one front door',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'catalog-service',
						'search-service',
						'recommendation-service',
						'playback-service',
					],
					journey: 'press-play',
					draw: ['browse', 'search'],
					copies: true,
					facts: [{ busy: 'api-gateway' }, 'wait'],
					body: [
						'The home screen, search and the play button are ordinary requests. They come in through the **Load balancer** and the **API gateway**, which checks who’s asking and sends each to the right service.',
						'Each service has one job: the **Catalogue service** knows every title, the **Recommender** picks personal rows for each viewer, the **Search service** finds titles, and the **Playback service** decides what to play and from where.',
						'None of them ever touches a byte of video. The playback service just hands out addresses, and the app fetches the video from the CDN itself.',
					],
					see: ['load-balancing', 'monolith-microservices'],
				},
				{
					title: 'Films are made ready ahead of time',
					show: [
						'studio-app',
						'load-balancer',
						'api-gateway',
						'upload-service',
						'encode-queue',
						'encoders',
						'video-storage',
						'catalog-service',
					],
					journey: 'add-film',
					copies: true,
					facts: [{ busy: 'encoders' }],
					body: [
						'When the studio team adds a film, the **Upload service** saves the original, and turns it into many jobs on the **Encoding queue**: one for each version of each chunk, a few minutes of film. The file itself, often over 100 GB, goes straight to storage in pieces that can resume after a dropped connection, through a link the upload service signs.',
						'The **Encoder** machines take jobs from the queue, make the versions, and save them in **Video storage**. When they’re all done, the film appears in the catalogue.',
						'Nobody is waiting, so this can take minutes or hours, on machines that do nothing else.',
					],
					see: ['message-queues'],
				},
				{
					title: 'A live match has its own path',
					show: ['broadcaster', 'live-encoder', 'video-storage', 'cdn', 'viewer-app'],
					journey: 'watch-live',
					draw: ['live-feed'],
					copies: true,
					facts: ['rate', { busy: 'live-encoder' }],
					body: [
						'A live match can’t be prepared ahead. The **Broadcaster** sends the picture from the ground, and the **Live encoder** makes every version of each new couple of seconds as it arrives, and saves them in **Video storage**.',
						'Viewers fetch the newest pieces from the CDN, the same way as a film. The difference is that everyone wants the same newest piece, at the same moment.',
					],
				},
				{
					title: 'The whole design',
					show: everyPart,
					journey: 'press-play',
					draw: everyJourney.filter((j) => j !== 'press-play'),
					copies: true,
					facts: [
						{ succeed: 'press-play', label: 'Plays that start' },
						{ rate: 'watch', label: 'Pieces of video a second' },
						{ busy: 'cdn' },
					],
					body: [
						'Here’s the whole design on an ordinary evening. Every journey works, and nothing is overloaded.',
						'Four more parts appear: the **Catalogue cache** and **Catalogue database**, which keep every title; the **Search index**; and the **Watch history service** with its **Watch history database**, which remember where everyone stopped.',
						'The lessons after the next one open up the hard problems inside it, one at a time.',
					],
					compare: {
						title: 'Each part, in a line',
						rows: [
							[
								'CDN, Video storage',
								'The video: near the viewers, copied from one safe place.',
							],
							['Load balancer, API gateway', 'The front door for everything else.'],
							[
								'Catalogue service, cache and database',
								'Every title, mostly read from memory.',
							],
							[
								'Recommender, Search service and index',
								'What to show each viewer, and finding titles.',
							],
							['Playback service', 'What to play, and from which servers.'],
							['Watch history service and database', 'Where everyone stopped.'],
							[
								'Upload service, queue, Encoder',
								'New films, made ready ahead of time.',
							],
							['Live encoder', 'A match, in pieces, as it happens.'],
						],
					},
				},
			],
			tryIt: {
				text: 'Explore freely opens on this design, on an ordinary evening. Follow each journey to see which parts it uses, and which never touch the video.',
				journey: 'press-play',
				set: { autoscale: true },
			},
		},
		{
			id: 'one-evening',
			title: 'Follow one evening of watching',
			summary:
				'Meera opens the app, searches, presses play and watches an episode. Every call, what it sends, and where the time goes.',
			steps: [
				{
					title: 'Meera opens the app',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'recommendation-service',
						'catalog-service',
						'catalog-cache',
						'catalog-db',
					],
					journey: 'browse',
					current: [
						['api-gateway', 'recommendation-service'],
						['api-gateway', 'catalog-service'],
					],
					facts: ['wait', 'rate'],
					body: [
						'It’s 8:30 pm. Meera opens the app on her TV. The **API gateway** asks the **Recommender** which rows of titles to show her, and the **Catalogue service** fills them with titles, pictures and names, almost all from the **Catalogue cache**.',
						'Her home screen appears in a fraction of a second: “Continue watching”, “Because you watched The Long Monsoon”, “Popular in India”.',
					],
					example: {
						says: 'Her rows.',
						data: {
							'Continue watching': 'The Long Monsoon, episode 3',
							'Because you watched…': '6 titles',
							'Popular in India': '20 titles',
						},
					},
				},
				{
					title: 'She searches',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'search-service',
						'search-index',
						'catalog-service',
						'catalog-cache',
					],
					journey: 'search',
					current: [['search-service', 'search-index']],
					facts: ['wait'],
					body: [
						'She types “monsoon”. The **Search service** looks the word up in the **Search index**, which lists every title each word appears in, like the index at the back of a book.',
						'It forgives typos: “monsun” finds the same titles. Then it asks the catalogue for their pictures and names.',
					],
					see: ['indexes'],
				},
				{
					title: 'She presses play',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'playback-service',
						'history-service',
						'history-db',
					],
					journey: 'press-play',
					current: [
						['api-gateway', 'playback-service'],
						['playback-service', 'history-service'],
					],
					tags: [{ text: 'Meera waits for this', tone: 'wait' }],
					body: [
						'The **Playback service** checks her subscription allows this show in India, asks the **Watch history service** where she stopped, picks the versions her TV can play, and chooses CDN servers near her.',
						'It sends back a short list: where to start, and the addresses of the playlists for each quality.',
					],
					example: {
						says: 'What comes back.',
						data: {
							title: 'The Long Monsoon, episode 3',
							'start at': '23:14',
							playlist: 'https://cdn-pnq-07…/monsoon-s1e3/master.m3u8',
							qualities: '240p to 4K, 9 in all',
						},
					},
				},
				{
					title: 'The first few seconds',
					show: ['viewer-app', 'cdn', 'video-storage'],
					journey: 'press-play',
					current: [['viewer-app', 'cdn']],
					body: [
						'Her app fetches the playlist, then the first pieces, from a **CDN** server in Pune. To start fast, it begins with a lower quality, and steps up within seconds as it learns how fast her connection is.',
						'Episode 3 is popular, so the CDN server already has it. The video starts.',
					],
				},
				{
					title: 'She watches',
					show: [
						'viewer-app',
						'cdn',
						'video-storage',
						'load-balancer',
						'api-gateway',
						'history-service',
						'history-db',
					],
					journey: 'watch',
					current: [['viewer-app', 'cdn']],
					facts: ['rate', 'background'],
					body: [
						'Every 4 seconds, her app fetches the next piece from the CDN, staying about half a minute ahead of what she’s watching, so a wobble in her Wi-Fi doesn’t stop the picture.',
						'Every tenth piece, about every 40 seconds, the app also tells the **Watch history service** where she is. Nobody waits for that: it happens in the background.',
					],
				},
				{
					title: 'Where the time goes',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'playback-service',
						'history-service',
						'history-db',
						'cdn',
						'video-storage',
					],
					journey: 'press-play',
					timeline: true,
					facts: ['wait'],
					body: [
						'From pressing play to the first piece arriving, Meera waits about a tenth of a second here, before her TV starts drawing the picture.',
						'The biggest part is the playback service working out what to play. On a real phone, far more happens around it: lesson 8 follows the whole two-second budget.',
					],
					see: ['latency'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following “Press play”. Take the Watch history service down: does the video still start?',
				journey: 'press-play',
				set: { autoscale: true },
			},
		},
	],
};
