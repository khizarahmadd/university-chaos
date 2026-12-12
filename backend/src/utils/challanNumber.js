const { get } = require('../config/db');

const PREFIX = 'CH-2027S-';

// Next number after the highest one in use. Call inside a transaction.
module.exports = () => {
  const { last } = get('SELECT MAX(CAST(substr(challanNumber, ?) AS INTEGER)) AS last FROM challans', PREFIX.length + 1);
  return PREFIX + String((last || 0) + 1).padStart(5, '0');
};
