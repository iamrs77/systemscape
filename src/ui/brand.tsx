import { useId } from 'react';

/** Where the code lives. */
export const REPO_URL = 'https://github.com/iamrs77/systemscape';

/** The mark: a request winding through a system, on a colourful tile. */
export function Logo({ size = 26 }: { size?: number }) {
	const id = `${useId().replace(/[^\w-]/g, '')}-logo`;
	return (
		<svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="shrink-0">
			<defs>
				<linearGradient
					id={id}
					x1="0"
					y1="0"
					x2="32"
					y2="32"
					gradientUnits="userSpaceOnUse"
				>
					<stop offset="0" stopColor="#4f46e5" />
					<stop offset="0.55" stopColor="#c026d3" />
					<stop offset="1" stopColor="#f97316" />
				</linearGradient>
			</defs>
			<rect width="32" height="32" rx="9" fill={`url(#${id})`} />
			<path
				d="M9 10h10a3 3 0 0 1 0 6h-6a3 3 0 0 0 0 6h10"
				fill="none"
				stroke="#fff"
				strokeWidth="2.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<circle cx="9" cy="10" r="2.6" fill="#fff" />
			<circle cx="23" cy="22" r="2.6" fill="#fff" />
		</svg>
	);
}
