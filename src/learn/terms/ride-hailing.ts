import type { Term } from '../glossary';

/** Words the ride-hailing lessons explain. */
export const rideHailingTerms: Term[] = [
	{
		id: 'geohash',
		term: 'Geohash',
		meaning:
			'A short name for a box on the map, made of letters and digits. Each extra character names a smaller box inside it, so nearby places usually share the start of their name.',
		like: 'A postcode: 560034 is somewhere in Koramangala, and every extra detail narrows it down.',
		forms: ['geohash', 'geohashes'],
	},
	{
		id: 'quadtree',
		term: 'Quadtree',
		meaning:
			'A way to split a map: start with one square, and cut any square that gets too crowded into four smaller ones. Busy places end up with small squares, empty places with big ones.',
		forms: ['quadtree', 'quadtrees'],
	},
	{
		id: 's2',
		term: 'S2',
		meaning:
			'Google’s way of cutting the whole globe into numbered cells, by wrapping it in a cube and cutting each face into squares. Cells with nearby numbers are near each other on the map.',
		forms: ['s2 cell', 's2 cells'],
	},
	{
		id: 'h3',
		term: 'H3',
		meaning:
			'Uber’s open-source way of cutting the globe into hexagons, at 16 sizes. Every neighbour of a hexagon is the same distance from its centre.',
		forms: ['h3'],
	},
	{
		id: 'r-tree',
		term: 'R-tree',
		meaning:
			'The index databases use for places: boxes inside boxes, so a search only looks in the boxes near where it’s asking. Fast to read, slow to keep up to date when things move.',
		forms: ['r-tree', 'r-trees'],
	},
	{
		id: 'postgis',
		term: 'PostGIS',
		meaning:
			'An add-on that teaches the PostgreSQL database about maps: places, distances, and “what’s inside this circle?”.',
		forms: ['postgis'],
	},
	{
		id: 'postgresql',
		term: 'PostgreSQL',
		meaning: 'A popular, free relational database, often just called Postgres.',
		forms: ['postgresql', 'postgres'],
	},
	{
		id: 'mysql',
		term: 'MySQL',
		meaning: 'A popular, free relational database, used by a great many websites.',
		forms: ['mysql'],
	},
	{
		id: 'state-machine',
		term: 'State machine',
		meaning:
			'A thing that is always in one of a few stages, with rules for which stage can follow which. A trip can go from “arrived” to “on the trip”, but never from “completed” back to “arrived”.',
		like: 'A traffic light: it only ever goes green, amber, red, in that order.',
		forms: ['state machine', 'state machines'],
	},
	{
		id: 'compare-and-set',
		term: 'Compare-and-set',
		meaning:
			'Changing something only if it still has the value you expect, checked and changed in one step, so two changes at once can’t both win.',
		like: 'Taking the last seat only if it’s still empty when you sit down: if someone beat you to it, you look for another.',
		forms: ['compare-and-set'],
	},
	{
		id: 'surge-pricing',
		term: 'Surge pricing',
		meaning:
			'Raising the price in an area for a while when more people want rides than there are drivers nearby. Some riders wait, and more drivers come.',
		forms: ['surge pricing', 'surge'],
	},
	{
		id: 'batched-matching',
		term: 'Batched matching',
		meaning:
			'Collecting the ride requests in an area for a second or two, and matching them all to drivers at once, to keep everyone’s wait down, instead of matching each the moment it arrives.',
		forms: ['batched matching'],
	},
	{
		id: 'sliding-window',
		term: 'Sliding window',
		meaning:
			'Counting only what happened in the last few minutes, all the time: as new events come in, old ones drop out of the count.',
		like: 'A train window: you always see the last stretch of track, never the whole journey.',
		forms: ['sliding window', 'sliding windows'],
	},
	{
		id: 'hot-spot',
		term: 'Hot spot',
		meaning:
			'One part of the data that gets far more traffic than the rest, so the server holding it is overloaded while the others are quiet.',
		forms: ['hot spot', 'hot spots'],
	},
	{
		id: 'gossip',
		term: 'Gossip',
		meaning:
			'A way for servers to share news without a leader: each one tells a few others what it knows, every second or so, until everyone has heard.',
		like: 'News in a village: nobody announces it, and by evening everyone knows.',
		forms: ['gossip', 'gossiping'],
	},
	{
		id: 'ringpop',
		term: 'Ringpop',
		meaning:
			'An open-source library Uber built to share work between servers: each piece of work belongs to one server on a ring of hashes, and the servers agree on the ring by gossip.',
		forms: ['ringpop'],
	},
	{
		id: 'cassandra',
		term: 'Cassandra',
		meaning:
			'A database that spreads data over many servers and keeps taking writes even when some are down. It’s fast, but copies can briefly disagree.',
		forms: ['cassandra'],
	},
	{
		id: 'spanner',
		term: 'Spanner',
		meaning:
			'Google’s database that keeps copies in several data centres, even several regions, agreeing on every change, so a transaction is all-or-nothing everywhere.',
		forms: ['spanner', 'cloud spanner'],
	},
	{
		id: 'flink',
		term: 'Flink',
		meaning:
			'Apache Flink: a system for stream processing, which keeps counts and answers up to date as events arrive, for example from Kafka.',
		forms: ['flink'],
	},
	{
		id: 'data-centre',
		term: 'Data centre',
		meaning:
			'A building full of servers, with its own power and network. Cloud providers group a few nearby ones into a region.',
		forms: ['data centre', 'data centres', 'data center', 'data centers'],
	},
];
