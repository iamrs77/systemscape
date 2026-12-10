import { withCourse } from '../withCourse';
import { rideHailingDesign } from './core';
import { correct } from './correct';
import { finding } from './finding';
import { growing } from './growing';
import { problem } from './problem';
import { together } from './together';
import { trouble } from './trouble';

/** The ride-hailing app, with its course: the problem, the design growing, the hard problems, what breaks. */
export const rideHailing = withCourse(rideHailingDesign, [
	{
		id: 'problem',
		name: 'The problem',
		tagline: 'What the app must do, and how big the job is.',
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
		tagline: 'Finding drivers, matching, keeping it correct, and money.',
		modules: [finding, correct],
	},
	{
		id: 'trouble',
		name: 'When things go wrong',
		tagline: 'A sudden rush, and parts that break.',
		modules: [trouble],
	},
	{
		id: 'together',
		name: 'Putting it together',
		tagline: 'The whole design, as you’d present it in an interview.',
		modules: [together],
	},
]);
