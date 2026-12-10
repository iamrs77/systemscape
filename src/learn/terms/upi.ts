import type { Term } from '../glossary';

/** Words the UPI lessons explain. */
export const upiTerms: Term[] = [
	{
		id: 'upi-switch',
		term: 'UPI switch',
		meaning:
			'NPCI’s central system that every bank connects to. It routes each UPI request to the right banks, keeps the record, and works out what banks owe each other.',
		like: 'A telephone exchange: every phone connects to it, not to every other phone.',
		forms: ['upi switch', 'npci’s switch', 'npci switch'],
	},
	{
		id: 'upi-pin',
		term: 'UPI PIN',
		meaning:
			'The secret number that approves a UPI payment. It’s typed in the payer’s app, locked on the phone, and checked only by the payer’s own bank.',
		forms: ['upi pin', 'pin'],
	},
	{
		id: 'partner-bank',
		term: 'Partner bank (PSP)',
		meaning:
			'A bank that connects a payment app that isn’t a bank to UPI. It signs people up, links their accounts to UPI IDs, and is responsible for the app’s security. Also called a payment service provider, or PSP.',
		forms: ['partner bank', 'partner banks', 'psp', 'psps', 'payment service provider'],
	},
	{
		id: 'third-party-app',
		term: 'Third-party app',
		meaning:
			'A UPI app that isn’t a bank, like PhonePe or Google Pay. It takes part in UPI only through partner banks.',
		forms: ['third-party app', 'third-party apps', 'tpap', 'tpaps'],
	},
	{
		id: 'remitter-bank',
		term: 'Remitter bank',
		meaning: 'The payer’s bank: it checks the PIN and the balance, and takes the money out.',
		forms: ['remitter bank', 'remitter'],
	},
	{
		id: 'beneficiary-bank',
		term: 'Beneficiary bank',
		meaning: 'The payee’s bank: it adds the money to the payee’s account.',
		forms: ['beneficiary bank', 'beneficiary'],
	},
	{
		id: 'debit',
		term: 'Debit',
		meaning: 'Taking money out of an account. In UPI, the payer’s bank does the debit first.',
		forms: ['debit', 'debits', 'debited'],
	},
	{
		id: 'credit',
		term: 'Credit',
		meaning:
			'Adding money to an account. In UPI, the payee’s bank does the credit, after the debit.',
		forms: ['credit', 'credits', 'credited'],
	},
	{
		id: 'deemed-approved',
		term: 'Deemed approved',
		meaning:
			'NPCI’s label for a payment whose money left the payer but whose credit couldn’t be confirmed in time: treated as done, to be settled with the payee’s bank later.',
		forms: ['deemed approved'],
	},
	{
		id: 'reversal',
		term: 'Reversal',
		meaning:
			'Undoing a payment: putting the money back in the payer’s account when it left but didn’t arrive.',
		forms: ['reversal', 'reversals', 'reversed'],
	},
	{
		id: 't-plus-one',
		term: 'T+1 and T+5',
		meaning:
			'T is the day of the payment. T+1 is the next day; T+5, five days later. The RBI says a failed UPI transfer must be back by T+1, and a failed shop payment by T+5, or the bank pays ₹100 a day.',
		forms: ['t+1', 't+5'],
	},
	{
		id: 'settlement',
		term: 'Settlement',
		meaning:
			'Banks paying each other what they owe for all the payments between their customers, in batches, after the people have already seen their money move.',
		forms: ['settlement', 'settlements'],
	},
	{
		id: 'collect-request',
		term: 'Collect request',
		meaning:
			'A UPI payment started by the payee: “please pay me”. The payer approves it in their own app with their PIN. Since October 2025, only businesses can send them.',
		forms: ['collect request', 'collect requests'],
	},
	{
		id: 'autopay',
		term: 'AutoPay',
		meaning:
			'UPI’s repeating payments: a mandate approved once with a PIN, then charged on schedule, like a monthly subscription.',
		forms: ['autopay', 'mandate', 'mandates'],
	},
	{
		id: 'merchant',
		term: 'Merchant',
		meaning:
			'A shop or business being paid. UPI has some different rules for paying merchants than for paying people.',
		forms: ['merchant', 'merchants'],
	},
	{
		id: 'rbi',
		term: 'RBI',
		meaning:
			'The Reserve Bank of India: the central bank, which sets the rules banks and payment systems follow.',
		forms: ['rbi'],
	},
	{
		id: 'hbase',
		term: 'HBase',
		meaning:
			'A database that spreads very large tables over many servers, built for lots of reads and writes by key.',
		forms: ['hbase'],
	},
];
