const crypto = require('crypto');

// No 0/O or 1/I, so the code is easy to read from a printed challan.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

module.exports = (length = 8) =>
  Array.from({ length }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
