// Fires 50 registrations at the same moment at a course with few seats.
// Usage: npm start, then in a second terminal:
//   npm run loadtest              (temporary course with 5 seats: exactly 5 must succeed)
//   npm run loadtest -- CSC366    (dataset course, 4 free seats after seeding)
//   npm run loadtest -- CSC485    (4 free seats; only semester 8 may take it: 25 requests)
const { PORT } = require('../src/config/env');
const users = require('../data/users.json');
const challans = require('../data/challans.json');
const registrations = require('../data/registrations.json');

const BASE = process.env.API_URL || `http://127.0.0.1:${PORT}`;
const TEMPORARY = !process.argv[2];
const CODE = TEMPORARY ? `LOAD-${Date.now().toString(36)}`.toUpperCase() : process.argv[2].toUpperCase();
const REQUESTS = 50;

async function call(method, path, token, body) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

async function login(user) {
  const res = await call('POST', '/auth/login', null, { rollNumber: user.rollNumber, password: user.password });
  if (!res.success) throw new Error(`Login failed for ${user.rollNumber}: ${res.message}`);
  return res.data.token;
}

async function main() {
  const admin = await login(users.find((u) => u.role === 'admin'));
  if (TEMPORARY) {
    const made = await call('POST', '/admin/courses', admin,
      { code: CODE, title: 'Load Test Course', creditHours: 1, semester: 6, totalSeats: 5 });
    if (!made.success) throw new Error(made.message);
  }
  const findCourse = async () => (await call('GET', '/admin/courses', admin)).data.courses.find((c) => c.code === CODE);
  const before = await findCourse();
  if (!before) throw new Error(`Course ${CODE} does not exist`);
  if (before.seatsRemaining === 0) throw new Error(`${CODE} is already full. Run "npm run seed" first, then try again.`);

  // Paid students of the course's semester or above, with no registrations yet.
  const paid = new Set(challans.filter((c) => c.status === 'paid').map((c) => c.rollNumber));
  const busy = new Set(registrations.map((r) => r.rollNumber));
  const students = users.filter((u) => u.role === 'student' && u.semester >= before.semester && !u.feeDefaulter
    && paid.has(u.rollNumber) && !busy.has(u.rollNumber))
    .sort((a, b) => a.semester - b.semester).slice(0, REQUESTS);

  console.log(`${CODE} ${before.title}: ${before.enrolledCount}/${before.totalSeats} seats taken, ${before.seatsRemaining} free`);
  console.log(`Logging in ${students.length} paid students...`);
  const tokens = [];
  for (let i = 0; i < students.length; i += 10) { // small groups, because of the login rate limit
    tokens.push(...await Promise.all(students.slice(i, i + 10).map(login)));
  }

  console.log(`Sending ${tokens.length} registration requests at the same moment...`);
  const started = Date.now();
  const results = await Promise.all(tokens.map((t) => call('POST', '/registrations', t, { courseId: before._id })));
  const ms = Date.now() - started;

  const count = (status) => results.filter((r) => r.data?.status === status).length;
  const registered = count('registered');
  const waitlisted = count('waitlisted');
  const failed = results.filter((r) => !r.success);
  const after = await findCourse();

  console.log(`\nTotal requests : ${results.length} (in ${ms} ms)`);
  console.log(`Registered     : ${registered} (expected exactly ${Math.min(before.seatsRemaining, results.length)})`);
  console.log(`Waitlisted     : ${waitlisted}`);
  console.log(`Rejected       : ${failed.length}`);
  for (const message of new Set(failed.map((r) => r.message))) console.log(`   - ${message}`);
  console.log(`Seats in DB    : ${after.enrolledCount}/${after.totalSeats}`);

  const pass = registered === Math.min(before.seatsRemaining, results.length) && failed.length === 0
    && registered + waitlisted === results.length && after.enrolledCount === after.totalSeats;
  console.log(`\n${pass ? 'PASS' : 'FAIL'}`);

  // Clean up the temporary course. The waitlist leaves first, so nobody is promoted.
  if (TEMPORARY) {
    for (const status of ['waitlisted', 'registered']) {
      await Promise.all(results.map((r, i) => r.data?.status === status
        && call('DELETE', `/registrations/${r.data.registration._id}`, tokens[i])));
    }
    const removed = await call('DELETE', `/admin/courses/${before._id}`, admin);
    console.log(removed.success ? 'Temporary course removed.' : `Could not remove ${CODE}: ${removed.message}`);
  }
  process.exitCode = pass ? 0 : 1;
}

main().catch((err) => {
  console.error(err.cause?.code === 'ECONNREFUSED' ? `No server on ${BASE}. Start it first with: npm start` : err.message);
  process.exitCode = 1;
});
