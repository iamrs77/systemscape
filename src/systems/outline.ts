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
	/** How many parts its diagram has. */
	parts: number;
	/** Its lessons' ids, in order. */
	lessons: string[];
	/** In a hand-written course, its tracks in order, each with its lessons' ids. */
	tracks?: { id: string; name: string; lessons: string[] }[];
};

/**
 * Every system's outline: the catalog. It's worked out as this file loads,
 * in Node, when the site is built or the dev server first serves it
 * (vite.config.ts), never in the browser. Loading every system also checks
 * it, so a broken one fails the build.
 */
export const catalog: SystemOutline[] = await outline();

async function outline(): Promise<SystemOutline[]> {
	return Promise.all(
		Object.entries(sources).map(async ([id, load]) => {
			const system = parseSystem(await load());
			if (system.id !== id) {
				throw new Error(`sources.ts lists "${id}", but that file is "${system.id}"`);
			}
			const lessons = lessonsOf(system);
			return {
				id,
				name: system.name,
				tagline: system.tagline,
				basis: system.basis,
				parts: system.components.length,
				lessons: lessons.map((l) => l.id),
				...(system.course && {
					tracks: system.course.map((track) => ({
						id: track.id,
						name: track.name,
						lessons: lessons.filter((l) => l.track?.id === track.id).map((l) => l.id),
					})),
				}),
			};
		}),
	);
}
