const bcrypt = require('bcrypt');

// bcrypt is slow on purpose and runs on Node's 4 background threads, which also
// read files. At most 3 passwords are checked at the same time and the others
// wait in a queue, so a rush of logins never stops the rest of the website.
const MAX_RUNNING = 3;
let running = 0;
const queue = [];

module.exports = async function checkPassword(password, hash) {
  if (running < MAX_RUNNING) running += 1;
  else await new Promise((resolve) => queue.push(resolve)); // takes over a finished place
  try {
    return await bcrypt.compare(password, hash);
  } finally {
    if (queue.length) queue.shift()();
    else running -= 1;
  }
};
