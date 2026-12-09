import { create } from 'zustand';

/**
 * The lessons you've finished, remembered in this browser. Kept apart from
 * the app's state (store.ts), so the home page can show them without loading
 * the simulation.
 */
type Progress = {
	/** Lessons finished, as "system/lesson". */
	learned: string[];
	/** Marks a lesson as finished. */
	markLearned(systemId: string, lessonId: string): void;
	/** Forgets the finished lessons of one system. */
	resetProgress(systemId: string): void;
};

const LEARNED_KEY = 'systemscape:learned';

function load(): string[] {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(LEARNED_KEY) ?? '[]');
		return Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : [];
	} catch {
		return [];
	}
}

function save(learned: string[]) {
	try {
		localStorage.setItem(LEARNED_KEY, JSON.stringify(learned));
	} catch {
		// progress just isn't remembered
	}
}

export const useProgress = create<Progress>()((set, get) => ({
	learned: load(),

	markLearned(systemId, lessonId) {
		const key = `${systemId}/${lessonId}`;
		if (get().learned.includes(key)) return;
		const learned = [...get().learned, key];
		save(learned);
		set({ learned });
	},

	resetProgress(systemId) {
		const learned = get().learned.filter((key) => !key.startsWith(`${systemId}/`));
		save(learned);
		set({ learned });
	},
}));

/** How many of these lessons of a system you've finished. */
export const useLearnedCount = (systemId: string, lessonIds: readonly string[]) =>
	useProgress((s) => lessonIds.filter((id) => s.learned.includes(`${systemId}/${id}`)).length);

/** Where to carry on: the first of these lessons you haven't finished, or the first one if you've done them all. */
export const useNextLesson = (systemId: string, lessonIds: readonly string[]) =>
	useProgress(
		(s) => lessonIds.find((id) => !s.learned.includes(`${systemId}/${id}`)) ?? lessonIds[0]!,
	);
