import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// After a new version goes live, a page left open may ask for files that are
// gone. Load the new version instead, once: if that fails too, the page says so.
window.addEventListener('vite:preloadError', (event) => {
	try {
		const KEY = 'systemscape:reloaded';
		if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 10_000) return;
		sessionStorage.setItem(KEY, String(Date.now()));
	} catch {
		return;
	}
	event.preventDefault();
	window.location.reload();
});

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
