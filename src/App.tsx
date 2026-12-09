import { Component, lazy, type ReactNode, Suspense, useLayoutEffect } from 'react';
import { homeHref, useRoute } from '@/route';
import { Logo } from '@/ui/brand';
import { Home } from '@/ui/Home';
import { loadExplorer, preload } from '@/ui/preload';

const Explorer = lazy(loadExplorer);

/**
 * The home page, or the system the URL names. The home page comes with the
 * first download; a system's page, and the system, are fetched when opened.
 */
export function App() {
	const route = useRoute();
	const page = route.page === 'system' ? `${route.systemId}/${route.mode.kind}` : 'home';

	// a new page starts at its top, not wherever the last one was scrolled to
	useLayoutEffect(() => {
		window.scrollTo(0, 0);
	}, [page]);

	if (route.page !== 'system') return <Home />;
	// fetch the page's code and the system together, not one after the other
	preload(route.systemId);
	return (
		<LoadFailed key={route.systemId}>
			<Suspense fallback={<Loading />}>
				<Explorer systemId={route.systemId} mode={route.mode} />
			</Suspense>
		</LoadFailed>
	);
}

/** While a system's page downloads: a calm page, saying so if it takes a moment. */
function Loading() {
	return (
		<div className="explorer-glow grid min-h-dvh place-items-center">
			<p
				role="status"
				className="show-late flex items-center gap-2.5 text-sm font-medium text-slate-600"
			>
				<Logo size={22} />
				Loading the lessons…
			</p>
		</div>
	);
}

/**
 * When a system's page can't load (a dropped connection, say), it says so,
 * with a way to try again, instead of leaving the page blank.
 */
class LoadFailed extends Component<{ children: ReactNode }, { failed: boolean }> {
	override state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	override render() {
		if (!this.state.failed) return this.props.children;
		return (
			<div className="grid min-h-dvh place-items-center p-6">
				<div role="alert" className="surface max-w-sm p-6 text-center">
					<p className="font-display text-lg font-semibold">This page didn’t load</p>
					<p className="mt-1.5 text-sm text-slate-600">
						Check your connection, and try again.
					</p>
					<div className="mt-4 flex items-center justify-center gap-4 text-sm font-semibold">
						<button
							type="button"
							onClick={() => window.location.reload()}
							className="rounded-full bg-ink px-4 py-1.5 text-white hover:bg-slate-700"
						>
							Try again
						</button>
						<a href={homeHref} className="text-cyan-700 hover:underline">
							All systems
						</a>
					</div>
				</div>
			</div>
		);
	}
}
