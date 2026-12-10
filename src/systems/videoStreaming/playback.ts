import type { CourseModule } from '../withCourse';

/**
 * The hard problems, part two: pressing play, the home screen, remembering
 * where everyone stopped, and live matches. The design that saves a place
 * on every piece has the id hs-every.
 */

const playing = [
	'viewer-app',
	'load-balancer',
	'api-gateway',
	'playback-service',
	'history-service',
	'history-db',
	'cdn',
];
const home = [
	'viewer-app',
	'load-balancer',
	'api-gateway',
	'recommendation-service',
	'catalog-service',
	'catalog-cache',
	'catalog-db',
];
const history = [
	'viewer-app',
	'load-balancer',
	'api-gateway',
	'history-service',
	'history-db',
	'cdn',
];
const live = ['broadcaster', 'live-encoder', 'video-storage', 'cdn', 'viewer-app'];
/** Every journey of the design except watching films, whose place-saving the lesson replaces. */
const savingEveryPiece = [
	'browse',
	'search',
	'press-play',
	'watch-live',
	'live-feed',
	'add-film',
	'hs-every',
];
/** The final’s live audience: forty times an ordinary evening’s. */
const bigMatch = { more: { 'watch-live': 40 } };

export const playback: CourseModule = {
	journeys: [
		{
			id: 'hs-every',
			name: 'Save my place, on every piece',
			description:
				'The app tells the watch history where the viewer is every time it fetches a piece: every 4 seconds.',
			rps: 300_000,
			hops: [
				{ from: 'viewer-app', to: 'load-balancer', label: 'Here’s where I am' },
				{ from: 'load-balancer', to: 'api-gateway', label: 'Pick the least busy copy' },
				{ from: 'api-gateway', to: 'history-service', label: 'Pass it on' },
				{ from: 'history-service', to: 'history-db', label: 'Write it down' },
			],
		},
	],
	lessons: [
		{
			id: 'press-play',
			title: 'Pressing play in under two seconds',
			summary:
				'What happens between pressing play and the first picture: checking the viewer may watch, the licence to unlock the video, picking the right files, and why the resume point is optional.',
			steps: [
				{
					title: 'One call that decides everything',
					show: playing,
					journey: 'press-play',
					current: [['api-gateway', 'playback-service']],
					facts: ['wait', { busy: 'playback-service' }],
					body: [
						'Pressing play is one call to the **Playback service**, and it decides everything about this viewing: whether the viewer may watch, which files suit their device, where to start, and which CDN servers to fetch from.',
						'Netflix’s Play API asks three kinds of service: one picks the best files for the device and network, one checks the viewer may watch, and one records how playback goes.',
						'After this call, the app talks only to the CDN. One careful decision, then millions of simple fetches.',
					],
					see: ['apis'],
				},
				{
					title: 'Allowed to watch?',
					show: playing,
					journey: 'press-play',
					current: [['api-gateway', 'playback-service']],
					body: [
						'First, the checks: is the subscription active, and does it include this title? Is the title licensed in the viewer’s country? Is the account already playing on too many screens?',
						'The video files themselves are encrypted, so anyone who takes them from a CDN server gets only noise. To play, the app needs a key, a licence, which is only given after the checks pass. That’s DRM: digital rights management.',
						'Studios require it, and it’s why the CDN can be simple: it never needs to know who’s allowed to watch what. The addresses handed out are also signed and expire after a while, so they can’t be passed around.',
					],
					example: {
						says: 'The checks for Meera.',
						data: {
							subscription: 'Premium, active',
							'licensed in India': 'yes',
							'screens playing now': '1 of 4',
							licence: 'granted, for this device, for 24 hours',
						},
					},
					see: ['authorization', 'encryption-secrets'],
				},
				{
					title: 'The right files for this screen',
					show: playing,
					journey: 'press-play',
					current: [['api-gateway', 'playback-service']],
					body: [
						'Next, the files. An older phone may have no chip for AV1, so playing it drains the battery; an old TV can’t show 4K; a plan may stop at 1080p. The playback service picks the codecs and the rungs of the ladder this device and plan can use, the right language for the sound, and the subtitles.',
						'Then it asks the steering service for CDN servers near the viewer that have this title, and sends back their addresses with the playlist.',
					],
					example: {
						says: 'Chosen for Meera’s TV.',
						data: {
							codec: 'HEVC: her TV plays it, and it saves bits',
							rungs: '480p to 4K',
							sound: 'Hindi, 5.1',
							'CDN servers': 'two in Pune, one in Mumbai as a spare',
						},
					},
				},
				{
					title: 'Where you stopped, if it’s quick',
					show: playing,
					journey: 'press-play',
					current: [
						['playback-service', 'history-service'],
						['history-service', 'history-db'],
					],
					body: [
						'Finally, where to start. The playback service asks the **Watch history service** where Meera stopped last time.',
						'This call is optional. If the history is slow or down, the playback service gives up quickly and starts from the beginning, or from what the app itself remembers. A wrong starting point is annoying; no video at all is a failure.',
					],
				},
				{
					title: 'A budget of two seconds',
					show: playing,
					journey: 'press-play',
					timeline: true,
					facts: ['wait'],
					body: [
						'In the simulation, the backend’s part takes about a tenth of a second. On a real phone, much more happens around it: the request crossing mobile data, fetching the licence, downloading the first pieces, and starting the video decoder, the chip that turns bits back into pictures.',
						'Streaming teams treat the time to the first picture as a budget, often about two seconds, and every step gets a share. That’s why the first pieces come at a lower quality: they arrive faster.',
					],
					example: {
						says: 'A rough budget, on a phone.',
						data: {
							'the play call': 'about 0.3 s, with the network',
							'the licence': 'about 0.3 s',
							'the first pieces': 'about 0.8 s, at a lower quality',
							'starting the picture': 'about 0.3 s',
						},
					},
					see: ['latency'],
				},
				{
					title: 'When the history is down',
					show: playing,
					journey: 'press-play',
					set: { down: ['history-service'], circuitBreakers: true },
					facts: ['succeed', 'degraded', 'wait'],
					body: [
						'The **Watch history service** is down. Every play still starts: from the beginning, or from the app’s own memory, without the resume point.',
						'With a circuit breaker, the playback service stops asking the broken history at once, so plays start just as quickly. Without one, each would first wait for a timeout.',
					],
					see: ['failing-gracefully'],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the watch history down. Switch circuit breakers off and watch the wait; then bring the history back.',
				journey: 'press-play',
				set: { down: ['history-service'], circuitBreakers: true, autoscale: true },
			},
		},
		{
			id: 'home-screen',
			title: 'The home screen and recommendations',
			summary:
				'Rows chosen for each viewer, worked out ahead or when asked; the catalogue from memory, and what a cold cache does; search; and the home screen without recommendations.',
			steps: [
				{
					title: 'Rows made for each viewer',
					show: home,
					journey: 'browse',
					current: [['api-gateway', 'recommendation-service']],
					facts: ['wait', { busy: 'recommendation-service' }],
					body: [
						'Every home screen is different. The **Recommender** picks the rows of titles for this viewer, “Because you watched…”, “Popular in India”, and the order of titles in each, from what they and people like them have watched.',
						'It’s the slowest part of the home screen, and the one with the most copies. And it’s optional: a home screen of popular titles is worse, but it’s still a home screen.',
					],
				},
				{
					title: 'Worked out ahead, or when asked?',
					show: home,
					journey: 'browse',
					current: [['api-gateway', 'recommendation-service']],
					body: [
						'Recommendations can be worked out ahead: every night, a big batch job scores titles for every viewer, and stores the result. Opening the app is then a quick read, but it doesn’t know what you watched an hour ago.',
						'Or when asked: score titles as the home screen loads. Fresh, but every open costs real work, 20,000 times a second.',
						'Most services do both: a batch job picks a few hundred likely titles for each viewer, and a quick model ranks them when the app opens, using what happened today. Both learn from a stream of viewing events: what people started, finished, and gave up on.',
					],
					compare: {
						title: 'When to work out recommendations',
						rows: [
							['Ahead, in a nightly batch', 'Cheap to serve, but stale by evening.'],
							['When the app opens', 'Fresh, but costly for every single open.'],
							[
								'Both: candidates ahead, ranked live',
								'Fresh enough and affordable. The usual choice.',
							],
						],
					},
					see: ['batch-stream'],
				},
				{
					title: 'Titles from memory',
					show: home,
					journey: 'browse',
					draw: ['search'],
					current: [['catalog-service', 'catalog-cache']],
					facts: [{ busy: 'catalog-cache' }, { load: 'catalog-db' }],
					body: [
						'The rows of titles only hold title ids. The **Catalogue service** fills in the names, pictures and descriptions, from the **Catalogue cache**, in memory.',
						'Titles rarely change, and everyone asks for the same popular ones, so 98 reads in 100 are answered by the cache. The **Catalogue database** behind it hardly notices the evening.',
					],
					see: ['caching'],
				},
				{
					title: 'A cold cache',
					show: home,
					journey: 'browse',
					draw: ['search'],
					set: { hitRate: { 'catalog-cache': 0.3 } },
					facts: [{ busy: 'catalog-db' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now the cache has just restarted, and is nearly empty: only 3 reads in 10 find their title. The rest go to the database, which gets more than it can take, and home screens start failing.',
						'A cache that’s usually 98% hits hides how small the database behind it is. Warm a new cache before it takes traffic, or let traffic in a little at a time, and never restart every copy at once.',
					],
					see: ['cache-writes'],
				},
				{
					title: 'Search',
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
					facts: ['wait', 'rate'],
					body: [
						'Search has its own index, built from the catalogue: every word, and the titles it appears in. It’s called an inverted index, and it’s how a search finds the right titles without reading all of them.',
						'It also matches words that are close, so a typo still finds the title, and ranks the results by how popular each title is, so the one most people mean comes first.',
					],
					see: ['indexes'],
				},
				{
					title: 'When the recommender is down',
					show: home,
					journey: 'browse',
					set: { down: ['recommendation-service'], circuitBreakers: true },
					facts: ['succeed', 'degraded', 'wait'],
					body: [
						'The **Recommender** is down. Every home screen still appears, with home-screen rows everyone gets: popular titles, new arrivals, top ten in India. Nobody sees an error.',
						'With a circuit breaker, the gateway stops asking the recommender, and the home screen even comes faster than usual, without its slowest step.',
					],
					see: ['failing-gracefully'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on an ordinary evening, following “Browse what to watch”. Select the Catalogue cache and move its hit rate down: when does the database give up?',
				journey: 'browse',
				set: { autoscale: true },
			},
		},
		{
			id: 'watch-history',
			title: 'Remembering where you stopped',
			summary:
				'Tens of thousands of “here’s where I am” notes a second: how often to send them, splitting by viewer, the latest one winning, and why it’s fine to be a moment behind.',
			steps: [
				{
					title: 'Saving your place',
					show: history,
					journey: 'watch',
					current: [
						['api-gateway', 'history-service'],
						['history-service', 'history-db'],
					],
					facts: [{ load: 'history-db' }, { busy: 'history-db' }, 'background'],
					body: [
						'While Meera watches, her app tells the **Watch history service** where she is: every tenth piece, about every 40 seconds. Across 1.2 million viewers, that’s 30,000 notes a second.',
						'The app doesn’t wait for an answer. The **Watch history database** is written far more often than it’s read: it’s read when someone presses play, and for the “Continue watching” titles on the home screen.',
					],
					see: ['reading-or-writing'],
				},
				{
					title: 'Why not on every piece?',
					show: [
						'viewer-app',
						'load-balancer',
						'api-gateway',
						'history-service',
						'history-db',
						'playback-service',
					],
					journey: 'hs-every',
					draw: ['press-play'],
					set: { only: savingEveryPiece },
					facts: [
						{ busy: 'api-gateway' },
						{ succeed: 'press-play', label: 'Plays that start' },
					],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Why not save the place with every piece, every 4 seconds? Ten times as precise, but ten times the notes: 300,000 a second.',
						'They all come through the same **API gateway** as everything else, and it can’t take them. Plays start failing, because a note that didn’t matter much crowded out the button that matters most.',
						'Every 40 seconds is precise enough: at worst, a viewer rewatches 40 seconds. The app also saves when someone pauses or closes it, so usually nothing is lost.',
					],
				},
				{
					title: 'Split by viewer, the latest wins',
					show: history,
					journey: 'watch',
					current: [['history-service', 'history-db']],
					copies: true,
					body: [
						'The history is split into shards by viewer, so all of Meera’s places are on one server, and one read answers “where did she stop?”.',
						'Notes can arrive out of order, so the newest note wins: every note carries the time it was sent, and an older one never replaces a newer one, even if it arrives later. A store built for many small writes does this well, and can lose a note now and then without harm. Netflix keeps viewing history in Cassandra.',
					],
					example: {
						says: 'Two devices, one show.',
						data: {
							'TV, sent 9:31 pm': 'episode 3 at 31:40, arrives first',
							'phone, sent 9:30 pm': 'episode 3 at 31:00, arrives late',
							kept: '31:40, the newer note',
						},
					},
					see: ['sharding', 'nosql-kinds'],
				},
				{
					title: 'A moment behind is fine',
					show: history,
					journey: 'watch',
					body: [
						'Meera stops on her phone and picks up on the TV a few seconds later. The last note might be up to 40 seconds old, because notes are only sent that often. And a brand-new note might not have reached every copy of the database yet.',
						'That second part is eventual consistency: the copies will agree soon, and until then the answer is nearly right. Nobody minds rewatching a few seconds. Money needs better; a place in an episode doesn’t.',
					],
					see: ['consistency'],
				},
				{
					title: 'Lost notes: the history database is down',
					show: history,
					journey: 'watch',
					draw: ['press-play'],
					set: { down: ['history-db'], circuitBreakers: true },
					facts: [
						'succeed',
						'background',
						{ succeed: 'press-play', label: 'Plays that start' },
					],
					body: [
						'The **Watch history database** is down. Every viewer keeps watching: the video never needed it. Their notes are lost for now, and presses of play start from the beginning.',
						'That’s the right amount of care for this data. It would be wrong to make the video wait for it.',
					],
				},
			],
			tryIt: {
				text: 'Explore freely opens with the place saved on every piece. Add copies of the API gateway, and one of the load balancer, until plays start again: that’s what the extra precision costs.',
				journey: 'hs-every',
				set: { only: savingEveryPiece },
			},
		},
		{
			id: 'live',
			title: 'Live: a match as it happens',
			summary:
				'Making pieces as the match is played, millions asking for the same newest piece at once, why a CDN can’t fill ahead for live, how far behind real life is, and a spare encoder.',
			steps: [
				{
					title: 'Pieces made as it happens',
					show: live,
					journey: 'live-feed',
					current: [
						['broadcaster', 'live-encoder'],
						['live-encoder', 'video-storage'],
					],
					copies: true,
					facts: [{ busy: 'live-encoder' }],
					body: [
						'The **Broadcaster** sends the picture from the ground. The **Live encoder** cuts it into pieces of a couple of seconds, makes every rung of the ladder for each one, and saves them in **Video storage**, while the next couple of seconds is still arriving.',
						'It has to keep up with real time, always. A film encoder can fall behind and catch up later; a live encoder that falls behind leaves every viewer waiting.',
					],
				},
				{
					title: 'Everyone wants the newest piece',
					show: live,
					journey: 'watch-live',
					current: [['viewer-app', 'cdn']],
					copies: true,
					facts: ['rate', { load: 'video-storage' }],
					body: [
						'Every viewer’s app asks for the newest piece as soon as the playlist says it exists. 100,000 viewers ask for the same few files within the same couple of seconds.',
						'There’s no filling ahead: the piece didn’t exist a moment ago. So everything depends on what the CDN does when thousands of requests for a brand-new piece arrive at once.',
					],
				},
				{
					title: 'The final, without help',
					show: live,
					journey: 'watch-live',
					set: { ...bigMatch, hitRate: { cdn: 0.9 } },
					copies: true,
					facts: ['rate', { busy: 'video-storage' }, 'succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'Now the final: forty times the live viewers, 4 million people. Suppose a CDN server that doesn’t have the newest piece yet passes every request on to storage. Until the piece arrives, one request in ten reaches storage.',
						'Storage is swamped by requests for the same file. Pieces arrive late, and about one viewer in twelve stalls, all at the same moments.',
					],
				},
				{
					title: 'One request per new piece',
					show: live,
					journey: 'watch-live',
					set: { ...bigMatch, hitRate: { cdn: 0.999 } },
					copies: true,
					facts: ['rate', { busy: 'video-storage' }, 'succeed'],
					body: [
						'CDNs solve this by collapsing requests: when many viewers ask a server for a piece it doesn’t have yet, it sends one request on to storage, and the others wait a moment for that answer.',
						'Many CDNs also put a middle layer of servers, a shield, between the servers near viewers and storage, so storage sees a handful of requests per piece, however many millions watch. Here, the same final hardly troubles storage.',
					],
					see: ['cdn'],
				},
				{
					title: 'How far behind real life?',
					show: live,
					journey: 'watch-live',
					body: [
						'A viewer is always behind the ground: the encoder needs a moment, and the app keeps a few pieces in hand so it doesn’t stall. With 6-second pieces and three in hand, that’s about 20 to 30 seconds.',
						'Shorter pieces bring it down, at the cost of more requests and less buffer to ride out a wobble. Low-latency HLS goes further, sending parts of a piece as they’re made, for a few seconds behind.',
						'For a final, being behind matters: nobody wants to hear the neighbours cheer a six before they see it.',
					],
					compare: {
						title: 'How far behind',
						rows: [
							[
								'6-second pieces, 3 in hand',
								'About 20–30 seconds. Smooth, and cheap.',
							],
							['2-second pieces', 'About 6–10 seconds. More requests, less buffer.'],
							[
								'Low-latency HLS',
								'A few seconds. The most work for the CDN and the app.',
							],
						],
					},
				},
				{
					title: 'A spare encoder',
					show: live,
					journey: 'live-feed',
					set: { down: ['live-encoder'] },
					facts: ['succeed'],
					tags: [{ text: 'Something breaks', tone: 'warn' }],
					body: [
						'If the **Live encoder** stops, no new pieces are made, and every viewer’s picture freezes when their buffer runs out, all at once.',
						'So a big match runs at least two encoders side by side, in different places, each fed the same picture. If one fails, the playlists point at the other’s pieces, and viewers hardly notice. The ground sends two feeds too, in case one link fails.',
						'Here, both have failed, so nothing gets through. With one down, the other carries on.',
					],
					see: ['redundancy'],
				},
			],
			tryIt: {
				text: 'Explore freely opens on the final, with requests collapsed. Select the CDN and lower its hit rate to see what storage faces without it.',
				journey: 'watch-live',
				set: bigMatch,
			},
		},
	],
};
