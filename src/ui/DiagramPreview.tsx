import { use, useMemo } from 'react';
import { Diagram, type EdgeLook } from '@/diagram/Diagram';
import { edgeKey, journeyComponents } from '@/diagram/layout';
import { mainJourney, stepInput } from '@/learn/lessons';
import { simulate } from '@/sim/engine';
import { loadedSystem, loadSystem } from '@/systems';

/**
 * A small live drawing of a system, for a home page card without a poster.
 * It comes with the diagram's code and the system, so it's its own download.
 */
export default function DiagramPreview({ systemId }: { systemId: string }) {
	const system = loadedSystem(systemId) ?? use(loadSystem(systemId));
	const preview = useMemo(() => {
		const journey = mainJourney(system);
		return {
			result: simulate(system, stepInput(system, undefined)),
			journeyId: journey.id,
			focus: journeyComponents(system, journey.id),
			edges: new Map<string, EdgeLook>(
				journey.hops.map((h) => [edgeKey(h.from, h.to), 'flow']),
			),
		};
	}, [system]);

	return (
		<div className="system-stage size-full p-3">
			<Diagram
				system={system}
				result={preview.result}
				edges={preview.edges}
				journeyId={preview.journeyId}
				focus={preview.focus}
				bare
				title={`${system.name}, drawn as a diagram`}
			/>
		</div>
	);
}
