import type { LessonSpec } from '@/learn/course';
import type { SystemInput } from '@/model/schema';

/** A part of a system’s course: some lessons, and the parts and journeys only they use. */
export type CourseModule = {
	lessons: LessonSpec[];
	/** Parts only these lessons use, with ids starting with the module’s prefix. */
	parts?: SystemInput['components'];
	/** Journeys only these lessons use: switched off on every evening, so Explore freely shows the design as it runs. */
	journeys?: SystemInput['journeys'];
};

/** A track of the course, made of one or more modules. */
export type TrackPlan = { id: string; name: string; tagline: string; modules: CourseModule[] };

/**
 * A system’s design with a hand-written course: the parts and journeys the
 * lessons add (the simpler designs they compare) are added, and their journeys
 * switched off in every preset, so Explore freely shows the design as it runs.
 */
export function withCourse(design: SystemInput, tracks: TrackPlan[]): SystemInput {
	const modules = tracks.flatMap((t) => t.modules);
	const extra = modules.flatMap((m) => m.journeys ?? []);
	const off = Object.fromEntries(extra.map((j) => [j.id, 0]));
	return {
		...design,
		components: [...design.components, ...modules.flatMap((m) => m.parts ?? [])],
		journeys: [...design.journeys, ...extra],
		presets: design.presets.map((p) => ({
			...p,
			journeyTraffic: { ...p.journeyTraffic, ...off },
		})),
		course: tracks.map((t) => ({
			id: t.id,
			name: t.name,
			tagline: t.tagline,
			lessons: t.modules.flatMap((m) => m.lessons),
		})),
	};
}
