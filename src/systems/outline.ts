import { checkCourse } from '@/learn/checkCourse';
import { lessonsOf } from '@/learn/lessons';
import { parseSystem } from '@/model/parseSystem';
import type { System } from '@/model/schema';
import { sources } from './sources';

/**
 * What the home page and the links need to know about a system, without its
 * lessons: small enough to load with the first page.
 */
export type SystemOutline = {
	id: string;
	name: string;
	tagline: string;
	basis: System['basis'];
	/** How many parts its design has: those an ordinary day uses, not the ones kept for lessons. */
	parts: number;
	/** Its lessons' ids, in order. */
	lessons: string[];
	/** Each lesson's title, by id: for links to a lesson from another system's. */
	titles: Record<string, string>;
	/** In a hand-written course, its tracks in order, each with its lessons' ids. */
	tracks?: { id: string; name: string; lessons: string[] }[];
};

/**
 * Every system's outline: the catalog. It's worked out as this file loads,
 * in Node, when the site is built or the dev server first serves it
 * (vite.config.ts), never in the browser. Loading every system also checks
 * it, and every hand-written lesson, so a broken one fails the build.
 */
export const catalog: SystemOutline[] = await outline();

async function outline(): Promise<SystemOutline[]> {
	const systems = await Promise.all(
		Object.entries(sources).map(async ([id, load]) => {
			const system = parseSystem(await load());
			if (system.id !== id) {
				throw new Error(`sources.ts lists "${id}", but that file is "${system.id}"`);
			}
			return system;
		}),
	);
	const outlines = systems.map(outlineOf);

	// a lesson's links to the fundamentals, and everything else it names, must exist
	const fundamentals = new Set(outlines.find((o) => o.id === 'basics')?.lessons);
	const problems = systems.flatMap((system) =>
		checkCourse(system, fundamentals).map((problem) => `${system.id}: ${problem}`),
	);
	if (problems.length > 0) {
		throw new Error(`The lessons have problems:\n- ${problems.join('\n- ')}`);
	}
	return outlines;
}

function outlineOf(system: System): SystemOutline {
	const lessons = lessonsOf(system);
	// the parts the journeys running on an ordinary day use: a course's extra designs are off
	const running = system.journeys.filter(
		(j) => (system.presets[0]?.journeyTraffic[j.id] ?? 1) > 0,
	);
	const parts = new Set(running.flatMap((j) => j.hops.flatMap((h) => [h.from, h.to])));
	return {
		id: system.id,
		name: system.name,
		tagline: system.tagline,
		basis: system.basis,
		parts: parts.size,
		lessons: lessons.map((l) => l.id),
		titles: Object.fromEntries(lessons.map((l) => [l.id, l.title])),
		...(system.course && {
			tracks: system.course.map((track) => ({
				id: track.id,
				name: track.name,
				lessons: lessons.filter((l) => l.track?.id === track.id).map((l) => l.id),
			})),
		}),
	};
}
