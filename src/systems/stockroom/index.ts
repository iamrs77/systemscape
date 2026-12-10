import { withCourse } from '../withCourse';
import { background } from './background';
import { stockroomDesign } from './core';
import { growing } from './growing';
import { problem } from './problem';
import { reads } from './reads';
import { running } from './running';
import { stock } from './stock';
import { together } from './together';

/** Stockroom, with its course: the problem, the design growing, staying correct, background work, growing. */
export const stockroom = withCourse(stockroomDesign, [
	{
		id: 'problem',
		name: 'The problem',
		tagline: 'What a stock app for small shops must do, and how big the job is.',
		modules: [problem],
	},
	{
		id: 'growing',
		name: 'Growing the design',
		tagline: 'From one server and a table of counts to the design as it runs.',
		modules: [growing],
	},
	{
		id: 'correct',
		name: 'Stock that’s always right',
		tagline: 'Two tills at once, a history, retries, and locks in one order.',
		modules: [stock],
	},
	{
		id: 'background',
		name: 'Work in the background',
		tagline: 'Big spreadsheets, crashes halfway, and alerts that are never lost.',
		modules: [background],
	},
	{
		id: 'running',
		name: 'Fast, free and growing',
		tagline: 'Fast lists, free hosting, parts going down, and growing past free.',
		modules: [reads, running],
	},
	{
		id: 'together',
		name: 'Putting it together',
		tagline: 'The whole design, as you’d present it in an interview.',
		modules: [together],
	},
]);
