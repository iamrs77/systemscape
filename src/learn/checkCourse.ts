import type { System } from '@/model/schema';
import { conditionsInput, type Conditions } from '@/sim/scenario';
import type { FactSpec } from './course';

/**
 * Checks a hand-written course against its system: every part, journey and
 * fundamentals lesson a step names must exist. It runs when the site is
 * built (systems/outline.ts), so a typo in a lesson fails the build rather
 * than quietly drawing nothing. Returns the problems, each saying where.
 */
export function checkCourse(system: System, fundamentals: ReadonlySet<string>): string[] {
	const parts = new Set(system.components.map((c) => c.id));
	const journeys = new Set(system.journeys.map((j) => j.id));
	const problems: string[] = [];
	const lessonIds = new Set<string>();

	for (const track of system.course ?? []) {
		for (const lesson of track.lessons) {
			if (lessonIds.has(lesson.id)) problems.push(`two lessons have the id "${lesson.id}"`);
			lessonIds.add(lesson.id);
			const check = (
				where: string,
				ids: (string | undefined)[] | undefined,
				known: ReadonlySet<string>,
				what: string,
			) => {
				for (const id of ids ?? []) {
					if (id !== undefined && !known.has(id))
						problems.push(`${lesson.id}, ${where}: no ${what} "${id}"`);
				}
			};
			/** Journeys a step draws must be running under its conditions, or it draws nothing. */
			const checkRunning = (
				where: string,
				set: Conditions | undefined,
				drawn: (string | undefined)[],
			) => {
				const traffic = conditionsInput(system, set ?? {}).journeyTraffic ?? {};
				const off = (id: string) => journeys.has(id) && (traffic[id] ?? 1) === 0;
				for (const id of drawn) {
					if (id !== undefined && off(id))
						problems.push(
							`${lesson.id}, ${where}: "${id}" is switched off here; add it to only`,
						);
				}
				for (const id of Object.keys(set?.more ?? {})) {
					if (off(id))
						problems.push(
							`${lesson.id}, ${where}: more traffic for "${id}", which is switched off`,
						);
				}
			};
			const checkSet = (where: string, set: Conditions | undefined) => {
				if (!set) return;
				check(
					where,
					[...(set.only ?? []), ...Object.keys(set.more ?? {})],
					journeys,
					'journey',
				);
				check(
					where,
					[
						...(set.down ?? []),
						...(set.shed ?? []),
						...(set.cut ?? []).flat(),
						...Object.keys(set.bulkheads ?? {}).flatMap((key) => key.split('>')),
						...[
							set.copies,
							set.bigger,
							set.hitRate,
							set.flaky,
							set.slow,
							set.balancing,
							set.threads,
						].flatMap((byPart) => Object.keys(byPart ?? {})),
					],
					parts,
					'part',
				);
			};

			lesson.steps.forEach((step, i) => {
				const where = `step ${i + 1} (${step.title})`;
				check(
					where,
					[...step.show, ...(step.current ?? []).flat(), step.about],
					parts,
					'part',
				);
				check(where, [step.journey, ...(step.draw ?? [])], journeys, 'journey');
				check(where, step.see, fundamentals, 'fundamentals lesson');
				check(where, (step.facts ?? []).flatMap(partsIn), parts, 'part');
				check(where, (step.facts ?? []).flatMap(journeysIn), journeys, 'journey');
				checkSet(where, step.set);
				checkRunning(where, step.set, [step.journey, ...(step.draw ?? [])]);
			});
			check('try it', [lesson.tryIt.journey], journeys, 'journey');
			checkSet('try it', lesson.tryIt.set);
			checkRunning('try it', lesson.tryIt.set ?? lesson.steps.at(-1)?.set, [
				lesson.tryIt.journey,
			]);
		}
	}
	return problems;
}

/** The parts a fact is about. */
function partsIn(spec: FactSpec): string[] {
	if (typeof spec === 'string') return [];
	if ('busyEach' in spec) return spec.busyEach;
	for (const key of [
		'threads',
		'busy',
		'copies',
		'load',
		'each',
		'backlog',
		'retries',
	] as const) {
		if (key in spec) return [(spec as Record<typeof key, string>)[key]];
	}
	return [];
}

/** The journeys a fact is about. */
function journeysIn(spec: FactSpec): string[] {
	if (typeof spec === 'string') return [];
	if ('wait' in spec) return [spec.wait];
	if ('succeed' in spec) return [spec.succeed];
	if ('degraded' in spec) return [spec.degraded];
	if ('rate' in spec) return [spec.rate];
	return [];
}
