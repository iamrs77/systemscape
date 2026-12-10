import { withCourse } from '../withCourse';
import { upiPaymentsDesign } from './core';
import { growing } from './growing';
import { money } from './money';
import { problem } from './problem';
import { safety } from './safety';
import { together } from './together';
import { trouble } from './trouble';

/** UPI payments, with its course: the problem, the design growing, the hard problems, what breaks. */
export const upiPayments = withCourse(upiPaymentsDesign, [
	{
		id: 'problem',
		name: 'The problem',
		tagline: 'What a UPI app must do, and how big the job is.',
		modules: [problem],
	},
	{
		id: 'growing',
		name: 'Growing the design',
		tagline: 'From an app calling banks itself to the design as it runs.',
		modules: [growing],
	},
	{
		id: 'hard-problems',
		name: 'The hard problems',
		tagline: 'Moving money exactly once, when answers go missing.',
		modules: [money, safety],
	},
	{
		id: 'trouble',
		name: 'When things go wrong',
		tagline: 'Busy days, and banks that go down.',
		modules: [trouble],
	},
	{
		id: 'together',
		name: 'Putting it together',
		tagline: 'The whole design, as you’d present it in an interview.',
		modules: [together],
	},
]);
