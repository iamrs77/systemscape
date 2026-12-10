import { withCourse } from '../withCourse';
import { videoStreamingDesign } from './core';
import { delivery } from './delivery';
import { growing } from './growing';
import { playback } from './playback';
import { problem } from './problem';
import { together } from './together';
import { trouble } from './trouble';

/** The video streaming app, with its course: the problem, the design growing, the hard problems, what breaks. */
export const videoStreaming = withCourse(videoStreamingDesign, [
	{
		id: 'problem',
		name: 'The problem',
		tagline: 'What a streaming app must do, and how big the job is.',
		modules: [problem],
	},
	{
		id: 'growing',
		name: 'Growing the design',
		tagline: 'From one server to the design as it runs.',
		modules: [growing],
	},
	{
		id: 'hard-problems',
		name: 'The hard problems',
		tagline: 'Getting video to everyone, playing it fast, and live.',
		modules: [delivery, playback],
	},
	{
		id: 'trouble',
		name: 'When things go wrong',
		tagline: 'The cricket final, and parts that break.',
		modules: [trouble],
	},
	{
		id: 'together',
		name: 'Putting it together',
		tagline: 'The whole design, as you’d present it in an interview.',
		modules: [together],
	},
]);
