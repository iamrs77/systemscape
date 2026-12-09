import catalog from 'virtual:catalog';
import type { System } from '@/model/schema';
import type { SystemOutline } from './outline';
import { sources } from './sources';

/** Every system's outline, in order, the fundamentals first: enough for the home page and the links. */
export const outlines: readonly SystemOutline[] = catalog;

/** The fundamentals: a made-up shop app with a hand-written course on the ideas behind every system. */
export const basicsOutline: SystemOutline = outlines.find((s) => s.id === 'basics')!;

/** The apps you can look inside. */
export const appOutlines: readonly SystemOutline[] = outlines.filter((s) => s.id !== 'basics');

const loaded = new Map<string, System>();
const loading = new Map<string, Promise<System>>();

/**
 * Downloads a system and checks it, once. Safe to call again and again: on
 * the home page to start early, and on the system's page to wait for it.
 */
export function loadSystem(id: string): Promise<System> {
	let promise = loading.get(id);
	if (!promise) {
		const source = sources[id];
		if (!source) return Promise.reject(new Error(`There's no system "${id}"`));
		promise = Promise.all([source(), import('@/model/parseSystem')]).then(
			([input, { parseSystem }]) => {
				const system = parseSystem(input);
				loaded.set(id, system);
				return system;
			},
		);
		// a download that failed stays failed, so the page can say so: the browser
		// won't fetch the same file again anyway, and "Try again" reloads the page
		loading.set(id, promise);
	}
	return promise;
}

/** A system, if it's been downloaded. */
export function loadedSystem(id: string): System | undefined {
	return loaded.get(id);
}

/** A system that's been downloaded: the pages that use this only show once it has. */
export function getSystem(id: string): System {
	const system = loaded.get(id);
	if (!system) throw new Error(`The system "${id}" hasn't been loaded`);
	return system;
}
