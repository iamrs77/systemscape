import { loadSystem } from '@/systems';

/** The lesson and Explore freely pages, with the diagram and the simulation: a download of their own. */
export const loadExplorer = () => import('./Explorer');

/**
 * Starts downloading a system's page before it's needed: when its card on the
 * home page is pointed at, or as soon as the URL names it. Both downloads run
 * at once, the page's code and the system's lessons. Safe to call often.
 */
export function preload(systemId: string) {
	// a failed download is reported by the page itself, when it's opened
	loadExplorer().catch(() => {});
	loadSystem(systemId).catch(() => {});
}
