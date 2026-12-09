import type { Conditions } from '@/sim/scenario';

/**
 * Evenings the lessons share. Steps run without autoscaling, so the copies
 * each part has are set here: enough for the night, so only the part a
 * lesson is about struggles.
 */

/** A Friday night: two and a half times the traffic, built up slowly, with the copies it needs. */
export const friday: Conditions = {
	traffic: 2.5,
	copies: {
		'load-balancer': 3,
		'location-service': 12,
		'realtime-gateway': 6,
		'geo-index': 10,
		'eta-service': 20,
		'pricing-service': 5,
		'trip-service': 5,
		'surge-worker': 3,
		'payment-service': 4,
		'trip-history': 3,
	},
};

/** Sudden rain at rush hour (one and a half times an ordinary evening): within minutes, five times that rush hour’s bookings and four times its price checks. */
export const rain: Conditions = {
	traffic: 1.5,
	more: { 'request-ride': 5, 'check-price': 4 },
	sudden: true,
};
