import type { Term } from '../glossary';

/** Words the video streaming lessons explain. */
export const videoStreamingTerms: Term[] = [
	{
		id: 'bits-a-second',
		term: 'Mbps, Gbps, Tbps',
		meaning:
			'Megabits, gigabits and terabits a second: how fast data is sent. A gigabit is a thousand megabits, and a terabit a thousand gigabits.',
		like: 'Litres a second through a pipe: how much flows, not how much there is.',
		forms: ['mbps', 'gbps', 'tbps', 'terabit', 'terabits'],
	},
	{
		id: 'bit-rate',
		term: 'Bit rate',
		meaning:
			'How many bits of video are sent for each second of film, like 5 Mbps. Higher means a sharper picture, and a bigger file.',
		forms: ['bit rate', 'bit rates', 'bitrate', 'bitrates'],
	},
	{
		id: 'video-resolution',
		term: 'Resolution (1080p, 4K)',
		meaning:
			'How many dots make up the picture. 1080p is 1,920 by 1,080, called full HD; 4K is four times as many; 240p and 480p are small, for slow connections.',
		forms: ['240p', '480p', '720p', '1080p', '4k'],
	},
	{
		id: 'codec',
		term: 'Codec',
		meaning:
			'A method of squeezing video into fewer bits, and unpacking it again to play. Newer ones squeeze harder, but take more work and need newer devices.',
		forms: ['codec', 'codecs'],
	},
	{
		id: 'h264',
		term: 'H.264',
		meaning:
			'The most widely supported video codec, also called AVC. It plays on nearly everything.',
		forms: ['h.264', 'avc'],
	},
	{
		id: 'hevc',
		term: 'HEVC (H.265)',
		meaning:
			'A newer codec that gives about the same picture as H.264 in fewer bits. Common on TVs; its licensing is complicated.',
		forms: ['hevc', 'h.265'],
	},
	{
		id: 'av1',
		term: 'AV1',
		meaning:
			'A free-to-use codec that squeezes video smaller still. Slow to encode, and only newer devices can play it.',
		forms: ['av1'],
	},
	{
		id: 'encoding-ladder',
		term: 'Ladder',
		meaning:
			'The set of versions a film is encoded in, from small and low quality to large and sharp. The app climbs up and down it as the connection changes.',
		forms: ['ladder', 'ladders', 'encoding ladder', 'rung', 'rungs'],
	},
	{
		id: 'vmaf',
		term: 'VMAF',
		meaning:
			'A score, made by Netflix, of how good a video looks to people, worked out by comparing it with the original.',
		forms: ['vmaf'],
	},
	{
		id: 'hls',
		term: 'HLS',
		meaning:
			'HTTP Live Streaming: a common way to stream video as a playlist of short pieces, each an ordinary file. Low-latency HLS sends parts of each piece as they’re made.',
		forms: ['hls', 'http live streaming'],
	},
	{
		id: 'dash',
		term: 'DASH',
		meaning:
			'The other common streaming format, working the same way as HLS: a list of versions, each a list of short pieces.',
		forms: ['dash', 'mpeg-dash'],
	},
	{
		id: 'playlist',
		term: 'Playlist',
		meaning:
			'A small file listing the versions of a video, and for each version its pieces in order. The app reads it to know what to fetch next.',
		forms: ['playlist', 'playlists'],
	},
	{
		id: 'drm',
		term: 'DRM',
		meaning:
			'Digital rights management: the video is encrypted, and only an app given a key for it, a licence, after checking the viewer may watch, can play it.',
		forms: ['drm', 'digital rights management'],
	},
	{
		id: 'internet-provider',
		term: 'Internet provider',
		meaning:
			'The company that connects your home or phone to the internet, like Airtel or Jio. Also called an ISP.',
		forms: ['internet provider', 'internet providers', 'isp', 'isps'],
	},
	{
		id: 'internet-exchange-point',
		term: 'Internet exchange point',
		meaning:
			'A building where many internet providers connect their networks to each other, to swap traffic directly.',
		forms: ['internet exchange point', 'internet exchange points'],
	},
	{
		id: 'open-connect',
		term: 'Open Connect',
		meaning:
			'Netflix’s own CDN: its servers at internet exchange points and inside internet providers, filled at night with what people are expected to watch.',
		forms: ['open connect'],
	},
	{
		id: 'long-tail',
		term: 'Long tail',
		meaning:
			'The many titles that are each watched rarely. Together they’re a lot of viewing, but no single one is popular enough to keep everywhere.',
		forms: ['long tail'],
	},
	{
		id: 'request-collapsing',
		term: 'Collapsing requests',
		meaning:
			'When many people ask a cache for the same thing it doesn’t have yet, it sends one request onward, and gives everyone that one answer.',
		like: 'One person going to the shop for the whole office, instead of everyone going.',
		forms: ['collapsing requests', 'collapses requests', 'collapse requests'],
	},
	{
		id: 'steering',
		term: 'Steering service',
		meaning:
			'The service that picks which CDN servers each viewer should fetch from: close, healthy, and holding the film.',
		forms: ['steering service', 'steering'],
	},
	{
		id: 'data-plane',
		term: 'Data plane',
		meaning:
			'The part of a system that does the heavy, simple work, like sending video, as opposed to the control plane, which decides.',
		forms: ['data plane', 'data planes'],
	},
	{
		id: 'panic-mode',
		term: 'Panic mode',
		meaning:
			'Hotstar’s name for switching off extras, like recommendations and personal rows, on the biggest nights, so the video and payments get everything.',
		forms: ['panic mode'],
	},
	{
		id: 'home-screen-row',
		term: 'Rows of titles',
		meaning:
			'The lines of titles on a streaming home screen, like “Popular in India” or “Because you watched…”. Which rows each viewer sees, and in what order, is picked for them.',
		forms: [
			'rows of titles',
			'row of titles',
			'rows of films',
			'home-screen rows',
			'personal rows',
			'popular rows',
		],
	},
];
