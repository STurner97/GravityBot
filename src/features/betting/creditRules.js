// The credit values every part of the bot reads. No imports, so migrate.js and tests can load it
// without the environment config.

// What a new user starts with. migrate.js writes the same number as the database default.
export const STARTING_BALANCE = 1000;

// The most credits someone can hold and still /beg.
export const BEG_BALANCE_LIMIT = 10;

// The amounts the /beg donate buttons offer.
export const DONATE_AMOUNTS = [1, 50, 100];

// A button press carries its amount in the custom_id; only the amounts above are ours.
export function isDonateAmount(amount) {
  return DONATE_AMOUNTS.includes(amount);
}
