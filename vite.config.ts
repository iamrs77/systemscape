import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, normalizePath, runnerImport, type Plugin } from 'vite';
import type { SystemOutline } from './src/systems/outline';

/**
 * `virtual:catalog`: every system's name, tagline and lesson ids, worked out
 * from the systems themselves (src/systems/outline.ts). The home page shows
 * these without downloading a single lesson. Making it also checks every
 * system, so a broken one fails the build.
 */
function catalog(): Plugin {
	const id = 'virtual:catalog';
	const resolvedId = `\0${id}`;
	const root = fileURLToPath(new URL('.', import.meta.url));
	const outline = fileURLToPath(new URL('./src/systems/outline.ts', import.meta.url));
	// the files the catalog was made from
	let madeFrom = new Set<string>();

	return {
		name: 'systemscape:catalog',
		resolveId(source) {
			return source === id ? resolvedId : undefined;
		},
		async load(loadId) {
			if (loadId !== resolvedId) return;
			const { module, dependencies } = await runnerImport<{ catalog: SystemOutline[] }>(
				outline,
				{ root, resolve: { tsconfigPaths: true }, logLevel: 'error' },
			);
			madeFrom = new Set(dependencies.map(normalizePath));
			return `export default ${JSON.stringify(module.catalog)};`;
		},
		// in development, a change to a system or a lesson makes the catalog again on the next page load
		hotUpdate({ file }) {
			if (!madeFrom.has(normalizePath(file))) return;
			const made = this.environment.moduleGraph.getModuleById(resolvedId);
			if (made) this.environment.moduleGraph.invalidateModule(made);
		},
	};
}

export default defineConfig({
	plugins: [react(), tailwindcss(), catalog()],
	// relative asset paths, so the build works from any folder on any static host
	base: './',
	// resolves the "@/..." paths from tsconfig.json
	resolve: { tsconfigPaths: true },
});
