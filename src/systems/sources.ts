import type { SystemInput } from '@/model/schema';

/**
 * Every system, in order, the fundamentals first. Each is its own download,
 * fetched only when someone opens it: the home page needs just their outline
 * (see outline.ts), which is worked out from these when the site is built.
 *
 * A new system goes here, under its id.
 */
export const sources: Record<string, () => Promise<SystemInput>> = {
	basics: () => import('./basics').then((m) => m.basics),
	'ride-hailing': () => import('./rideHailing').then((m) => m.rideHailing),
	'video-streaming': () => import('./videoStreaming').then((m) => m.videoStreaming),
	'upi-payments': () => import('./upiPayments').then((m) => m.upiPayments),
	stockroom: () => import('./stockroom').then((m) => m.stockroom),
};
