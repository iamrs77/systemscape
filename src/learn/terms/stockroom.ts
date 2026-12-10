import type { Term } from '../glossary';

/** Words the Stockroom lessons explain. */
export const stockroomTerms: Term[] = [
	{
		id: 'reorder-point',
		term: 'Reorder point',
		meaning:
			'The count at which a product should be ordered again. At or below it, the product is low on stock.',
		like: 'The line on a fuel gauge where you stop for petrol.',
		forms: ['reorder point', 'reorder points'],
	},
	{
		id: 'low-stock-alert',
		term: 'Low-stock alert',
		meaning:
			'Stockroom’s record that a product has fallen to its reorder point or below. Opening or closing one sends an event to the business’s own system.',
		forms: ['low-stock alert', 'low-stock alerts'],
	},
	{
		id: 'stock-in-transit',
		term: 'In transit',
		meaning:
			'Stock that has been sent from one store and not yet received at the other: in the van, and counted in neither store.',
		forms: ['in transit'],
	},
	{
		id: 'db-trigger',
		term: 'Trigger',
		meaning:
			'Code stored in the database that runs by itself when rows change, inside the same transaction. A statement-level trigger runs once per statement, however many rows it changed.',
		forms: ['trigger', 'triggers'],
	},
	{
		id: 'query-planner',
		term: 'Query planner',
		meaning:
			'The part of a database that decides how to run a query, which index to use and in what order, from its guesses of how many rows will match. Bad guesses make slow plans.',
		forms: ['planner', 'query planner', 'planner’s'],
	},
	{
		id: 'trigram-index',
		term: 'Trigram index',
		meaning:
			'An index of every three-letter piece of some text, so a search for text anywhere inside it can use the index instead of reading every row. In PostgreSQL, the pg_trgm extension.',
		forms: ['trigram index', 'trigram indexes', 'trigram'],
	},
	{
		id: 'upsert',
		term: 'Insert-or-update (upsert)',
		meaning:
			'One statement that adds a row, or changes it if it’s already there: in PostgreSQL, INSERT … ON CONFLICT DO UPDATE.',
		forms: ['insert-or-update', 'upsert', 'upserts'],
	},
	{
		id: 'skip-locked',
		term: 'SKIP LOCKED',
		meaning:
			'A way to take rows from a table that several workers share: rows another worker has locked are skipped, not waited for, so each worker gets a different batch.',
		forms: ['skip locked'],
	},
	{
		id: 'bullmq',
		term: 'BullMQ',
		meaning:
			'A job queue for Node.js that keeps its jobs in Redis: workers take jobs from it, and it hands a job to another worker if one stops answering.',
		forms: ['bullmq'],
	},
	{
		id: 'event-loop',
		term: 'Event loop',
		meaning:
			'The one thread a Node.js program runs its code on. Waiting for a database doesn’t block it, but heavy work on the CPU does, and every other request waits.',
		forms: ['event loop', 'event loop’s'],
	},
];
