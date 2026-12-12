// End-to-end tests: npm test
// Seeds a separate database (storage/test.db) and talks to the real server over
// HTTP. Two server processes share that database, which proves the seat booking
// is safe in the database itself and not only because of one Node process.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DB_FILE = path.join(ROOT, 'storage', 'test.db');
const PORTS = [5055, 5056];
const env = { ...process.env, DB_FILE, JWT_SECRET: 'test-only-secret', ENFORCE_SLOTS: 'false' };
Object.assign(process.env, env);
const data = (name) => require(`../data/${name}.json`);
const servers = [];
const tokens = {};
let db;
let generateToken;

async function call(method, url, { as, body, port = PORTS[0], raw } = {}) {
  const res = await fetch(`http://127.0.0.1:${port}/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as && { Authorization: `Bearer ${tokens[as] || tokenFor(as)}` }) },
    body: raw ?? (body && JSON.stringify(body)),
  });
  const text = await res.text();
  assert.ok(!/passwordHash|correctIndex/.test(text), `${method} ${url} leaks a secret field`);
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const json = isJson ? JSON.parse(text) : null;
  if (json) {
    assert.equal(json.success, res.status < 400, `${method} ${url} success flag`);
    assert.equal(typeof json.message, 'string');
  }
  return { status: res.status, text, ...json };
}
const tokenFor = (roll) => generateToken(db.get('SELECT _id FROM users WHERE rollNumber = ?', roll)._id);
const courseId = (code) => db.get('SELECT _id FROM courses WHERE code = ?', code)._id;
const examOf = (code, type) => db.get('SELECT e._id FROM exams e JOIN courses c ON c._id = e.courseId WHERE c.code = ? AND e.type = ?', code, type)._id;
const join = (roll, code, port) => call('POST', '/registrations', { as: roll, body: { courseId: courseId(code) }, port });
const idleStudents = (semester) => {
  const paid = new Set(data('challans').filter((c) => c.status === 'paid').map((c) => c.rollNumber));
  const busy = new Set(data('registrations').map((r) => r.rollNumber));
  return data('users').filter((u) => u.semester === semester && paid.has(u.rollNumber) && !busy.has(u.rollNumber)).map((u) => u.rollNumber);
};
const expectFail = (res, status, pattern) => {
  assert.equal(res.status, status, res.text);
  assert.match(res.message, pattern);
};

const ADMIN = 'ADMIN-001';
const TEACHER = 'TCH-001';
const AYESHA = 'FA24-BCS-001';
const HAMZA = 'FA24-BCS-002';
const SANA = 'FA24-BCS-003';
const BILAL = 'FA24-BAI-002';
const USMAN = 'FA24-BSE-001';
const MARYAM = 'FA25-BCS-001';
const NOOR = 'FA25-BCS-002';
const DANIYAL = 'FA23-BCS-001';

before(async () => {
  for (const ext of ['', '-wal', '-shm']) fs.rmSync(DB_FILE + ext, { force: true });
  const node = ['--disable-warning=ExperimentalWarning'];
  // Twice on purpose: the seed must be repeatable.
  for (let i = 0; i < 2; i += 1) execFileSync(process.execPath, [...node, 'scripts/seed.js'], { cwd: ROOT, env });
  for (const port of PORTS) {
    const child = spawn(process.execPath, [...node, 'src/server.js'],
      { cwd: ROOT, env: { ...env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
    servers.push(child);
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (d) => /API running/.test(d) && resolve());
      child.on('exit', () => reject(new Error(`server on port ${port} did not start`)));
    });
  }
  db = require('../src/config/db');
  generateToken = require('../src/utils/generateToken');
});
after(() => {
  servers.forEach((s) => s.kill());
  db?.db.close();
});

test('seed: counts match the dataset and passwords are hashed', () => {
  const n = (t) => db.get(`SELECT COUNT(*) AS n FROM ${t}`).n;
  assert.deepEqual([n('users'), n('challans'), n('courses'), n('registrations'), n('exams'), n('results')], [202, 200, 24, 77, 27, 4220]);
  assert.deepEqual(db.all('SELECT status, COUNT(*) AS n FROM challans GROUP BY status ORDER BY status').map((r) => r.n), [42, 151, 7]);
  assert.equal(db.get(`SELECT COUNT(*) AS n FROM users WHERE passwordHash LIKE '$2%'`).n, 202);
  assert.equal(db.get(`SELECT COUNT(*) AS n FROM courses c WHERE enrolledCount <>
    (SELECT COUNT(*) FROM registrations r WHERE r.courseId = c._id AND r.status = 'registered')`).n, 0);
});

test('M1 login, me, roles and JSON errors', async () => {
  assert.equal((await call('GET', '/health')).message, 'API running');
  const ok = await call('POST', '/auth/login', { body: { rollNumber: AYESHA, password: 'Student@123' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.name, 'Ayesha Malik');
  tokens[AYESHA] = ok.data.token;
  assert.equal((await call('POST', '/auth/login', { body: { email: 'admin@cite.test', password: 'Admin@123' } })).status, 200);
  assert.equal((await call('GET', '/auth/me', { as: AYESHA })).data.user.rollNumber, AYESHA);
  expectFail(await call('POST', '/auth/login', { body: { rollNumber: AYESHA, password: 'x' } }), 401, /Wrong/);
  expectFail(await call('POST', '/auth/login', { body: { rollNumber: { $ne: 1 }, password: 'x' } }), 400, /required/);
  expectFail(await call('POST', '/auth/login', { body: { rollNumber: `' OR 1=1 --`, password: 'x' } }), 401, /Wrong/);
  expectFail(await call('POST', '/auth/login'), 400, /required/);
  expectFail(await call('GET', '/auth/me'), 401, /log in/);
  tokens.BAD = 'aaa.bbb.ccc';
  expectFail(await call('GET', '/auth/me', { as: 'BAD' }), 401, /invalid/);
  expectFail(await call('POST', '/auth/login', { raw: '{bad' }), 400, /JSON/);
  expectFail(await call('GET', '/nothing'), 404, /not found/);
  expectFail(await call('GET', '/fees/verify/%E0%A4%A'), 400, /not valid/);
  assert.equal((await call('POST', '/auth/logout', { as: AYESHA })).status, 200);
});

test('M1 every admin route refuses students, and most refuse teachers', async () => {
  const routes = [['GET', '/admin/stats'], ['GET', '/admin/challans'], ['PATCH', '/admin/challans/1/reject'], ['GET', '/admin/students'],
    ['POST', '/admin/courses'], ['PUT', '/admin/courses/1'], ['DELETE', '/admin/courses/1'], ['PATCH', '/admin/window'],
    ['GET', '/admin/registrations/1'], ['GET', '/admin/registrations/1/export'], ['PATCH', '/admin/datesheet/publish'],
    ['PATCH', '/admin/results/publish'], ['PATCH', '/admin/results/1']];
  for (const [method, url] of routes) {
    assert.equal((await call(method, url, { as: AYESHA })).status, 403, url);
    assert.equal((await call(method, url, { as: TEACHER })).status, 403, url);
    assert.equal((await call(method, url)).status, 401, url);
  }
  for (const [method, url] of [['GET', '/admin/exams'], ['POST', '/admin/exams'], ['PUT', '/admin/exams/1'], ['GET', '/admin/results/1']]) {
    assert.equal((await call(method, url, { as: AYESHA })).status, 403, url);
  }
  assert.equal((await call('GET', '/courses', { as: ADMIN })).status, 403);
});

test('M2 verify: all 22 official cases', async () => {
  const cases = data('challan_verification_tests');
  assert.equal(cases.length, 22);
  for (const c of cases) {
    const r = await call('GET', `/fees/verify/${c.challanNumber}?code=${c.verificationCode}`);
    assert.equal(r.data.result, c.expectedResult, c.challanNumber);
    assert.equal(r.data.genuine, c.expectedResult === 'GENUINE_PAID');
    assert.equal('studentName' in r.data, c.expectedResult === 'GENUINE_PAID');
  }
  const paid = cases.find((c) => c.expectedResult === 'GENUINE_PAID');
  assert.equal((await call('GET', `/fees/verify/${paid.challanNumber}`)).data.result, 'INVALID_CODE');
});

test('M3 registration is refused with the right reason', async () => {
  expectFail(await join(SANA, 'CSC361'), 403, /unpaid/);
  expectFail(await join(BILAL, 'CSC363'), 409, /Credit limit/);
  expectFail(await join(MARYAM, 'CSC241'), 409, /window is closed/);
  expectFail(await join(USMAN, 'CSC363'), 409, /already registered/);
  expectFail(await join(HAMZA, 'CSC481'), 403, /semester 8/);
  expectFail(await join(HAMZA, 'CSC241'), 409, /window is closed/);
  const rejected = data('challans').find((c) => c.status === 'rejected'
    && data('users').some((u) => u.rollNumber === c.rollNumber && u.semester !== 4));
  expectFail(await join(rejected.rollNumber, 'PHY110'), 403, /rejected/);
  expectFail(await call('POST', '/registrations', { as: HAMZA, body: { courseId: 9999 } }), 404, /not found/);
  expectFail(await call('POST', '/registrations', { as: HAMZA, body: { courseId: 'abc' } }), 400, /valid id/);
  expectFail(await call('POST', '/registrations', { as: HAMZA }), 400, /valid id/);
});

test('M2 pay: parallel double click gives one payment; other challans are hidden', async () => {
  const { challan } = (await call('GET', '/fees/my-challan', { as: SANA })).data;
  assert.equal(challan.status, 'generated');
  expectFail(await call('POST', `/fees/pay/${challan._id}`, { as: HAMZA }), 404, /not found/);
  const paid = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    call('POST', `/fees/pay/${challan._id}`, { as: SANA, port: PORTS[i % 2] })));
  assert.equal(new Set(paid.map((r) => `${r.data.challan.verificationCode}|${r.data.challan.paidAt}`)).size, 1);
  assert.equal(paid.filter((r) => !r.data.alreadyPaid).length, 1);
  assert.equal(paid[0].data.challan.verificationCode.length, 8);
  const v = await call('GET', `/fees/verify/${challan.challanNumber}?code=${paid[0].data.challan.verificationCode}`);
  assert.equal(v.data.result, 'GENUINE_PAID');
  assert.equal((await join(SANA, 'CSC364')).data.status, 'registered');

  const noor = (await call('GET', '/fees/my-challan', { as: NOOR })).data.challan;
  assert.equal((await call('POST', `/fees/pay/${noor._id}`, { as: NOOR })).status, 200);
});

test('M3 last seat: Ayesha and Hamza at the same moment, exactly one wins', async () => {
  const r = await Promise.all([join(AYESHA, 'CSC363', PORTS[0]), join(HAMZA, 'CSC363', PORTS[1])]);
  assert.deepEqual(r.map((x) => x.data.status).sort(), ['registered', 'waitlisted']);
  assert.equal(r.find((x) => x.data.status === 'waitlisted').data.position, 1);
});

test('M3 same student clicks 10 times: one registration', async () => {
  const r = await Promise.all(Array.from({ length: 10 }, (_, i) => join(HAMZA, 'CSC367', PORTS[i % 2])));
  assert.equal(r.filter((x) => x.status === 201).length, 1);
  assert.equal(r.filter((x) => x.status === 409).length, 9);
  assert.equal(db.get('SELECT enrolledCount AS n FROM courses WHERE code = ?', 'CSC367').n, 2);
});

test('M3 fifty students, four seats, two servers: exactly four registered', async () => {
  const students = [...idleStudents(6), ...idleStudents(8)].filter((s) => s !== DANIYAL).slice(0, 50);
  assert.equal(students.length, 50);
  const r = await Promise.all(students.map((s, i) => join(s, 'CSC366', PORTS[i % 2])));
  const n = (s) => r.filter((x) => x.data?.status === s).length;
  assert.deepEqual([n('registered'), n('waitlisted')], [4, 46]);
  assert.deepEqual(r.filter((x) => x.data.position).map((x) => x.data.position).sort((a, b) => a - b),
    Array.from({ length: 46 }, (_, i) => i + 1));
  assert.deepEqual({ ...db.get('SELECT enrolledCount, totalSeats FROM courses WHERE code = ?', 'CSC366') }, { enrolledCount: 5, totalSeats: 5 });
});

test('M3 drop promotes the first waitlisted student and notifies', async () => {
  const queue = db.all(`SELECT u.rollNumber FROM registrations r JOIN users u ON u._id = r.studentId
    WHERE r.courseId = ? AND r.status = 'waitlisted' ORDER BY r._id`, courseId('CSC366')).map((x) => x.rollNumber);
  const seats = () => db.get('SELECT enrolledCount AS n FROM courses WHERE code = ?', 'CSC366').n;
  const mine = (await call('GET', '/registrations/my', { as: BILAL })).data;
  assert.equal(mine.totalCreditHours, 17);
  const reg = mine.registered.find((x) => x.code === 'CSC366');
  expectFail(await call('DELETE', `/registrations/${reg._id}`, { as: HAMZA }), 404, /not found/);
  const dropped = await call('DELETE', `/registrations/${reg._id}`, { as: BILAL });
  assert.equal(dropped.data.totalCreditHours, 14);
  expectFail(await call('DELETE', `/registrations/${reg._id}`, { as: BILAL }), 404, /not found/);
  assert.ok((await call('GET', '/registrations/my', { as: queue[0] })).data.registered.some((x) => x.code === 'CSC366'));
  assert.equal((await call('GET', '/registrations/my', { as: queue[1] })).data.waitlisted[0].position, 1);
  assert.match((await call('GET', '/notifications/my', { as: queue[0] })).data.notifications[0].message, /CSC366/);
  assert.equal(seats(), 5);

  // Leaving the waitlist must not free a seat; joining again goes to the end.
  const w = (await call('GET', '/registrations/my', { as: queue[1] })).data.waitlisted[0];
  await call('DELETE', `/registrations/${w._id}`, { as: queue[1] });
  assert.equal(seats(), 5);
  assert.equal((await join(queue[1], 'CSC366')).data.position, 45);

  // Two more seats: the next two students are promoted.
  const more = await call('PUT', `/admin/courses/${courseId('CSC366')}`, { as: ADMIN, body: { totalSeats: 7 } });
  assert.deepEqual(more.data.promotedFromWaitlist, [queue[2], queue[3]]);
});

test('M3 course list: status, seats, search, paging, window switch', async () => {
  const list = await call('GET', '/courses?limit=3&page=1', { as: AYESHA });
  assert.equal(list.data.courses.length, 3);
  assert.equal(list.data.pagination.total, 7);
  assert.equal(list.data.courses[0].registrationStatus, 'registered');
  assert.ok(list.data.slot.slotStart);
  assert.equal((await call('GET', '/courses?search=cloud', { as: AYESHA })).data.courses[0].code, 'CSC363');
  assert.equal((await call('GET', '/courses?page=-5&limit=abc', { as: AYESHA })).status, 200);
  await call('PATCH', '/admin/window', { as: ADMIN, body: { isOpen: false } });
  expectFail(await join(HAMZA, 'CSC364'), 409, /window is closed/);
  const reg = (await call('GET', '/registrations/my', { as: HAMZA })).data.registered[0];
  expectFail(await call('DELETE', `/registrations/${reg._id}`, { as: HAMZA }), 409, /window is closed/);
  await call('PATCH', '/admin/window', { as: ADMIN, body: { isOpen: true } });

  // Noor paid above but is still flagged; once the flag is cleared, registration works.
  expectFail(await join(NOOR, 'CSC241'), 403, /defaulter/);
  const noorId = db.get('SELECT _id FROM users WHERE rollNumber = ?', NOOR)._id;
  await call('PATCH', `/admin/students/${noorId}/defaulter`, { as: ADMIN, body: { feeDefaulter: false } });
  assert.equal((await join(NOOR, 'CSC241')).data.status, 'registered');
  expectFail(await call('PATCH', '/admin/window', { as: ADMIN, body: { isOpen: 'yes' } }), 400, /true or false/);
});

test('M4 date sheet: clashes block publishing until fixed', async () => {
  const { clashes } = (await call('GET', '/admin/datesheet/clashes', { as: ADMIN })).data;
  const has = (type, a, b) => clashes.some((c) => c.type === type && c.courses.includes(a) && c.courses.includes(b));
  assert.ok(has('room', 'CSC241', 'CSC361'));
  assert.ok(has('student', 'CSC362', 'CSC365')); // Bilal is registered in both
  expectFail(await call('PATCH', '/admin/datesheet/publish', { as: ADMIN }), 409, /Room clash/);
  assert.equal((await call('GET', '/exams/datesheet/my', { as: AYESHA })).data.exams.length, 0);

  const edit = (code, body, as = ADMIN) => call('PUT', `/admin/exams/${examOf(code, 'final')}`, { as, body });
  expectFail(await edit('CSC361', { room: 'LH-1' }), 409, /Room clash/); // moving into an occupied room
  expectFail(await edit('CSC365', { room: 'LH-9' }, TEACHER), 409, /Student clash/); // a new room does not help the student
  assert.equal((await edit('CSC361', { room: 'LH-5' })).status, 200);
  assert.equal((await edit('CSC365', { date: '2027-05-13' }, TEACHER)).status, 200);
  const pub = await call('PATCH', '/admin/datesheet/publish', { as: ADMIN });
  assert.equal(pub.status, 200, pub.text);
  assert.equal(pub.data.published, 24);

  let sheet = (await call('GET', '/exams/datesheet/my', { as: AYESHA })).data;
  assert.ok(sheet.exams.length >= 2 && sheet.exams.every((e) => !e.revised));
  assert.equal(sheet.examEntryBlocked, false);
  assert.deepEqual(sheet.exams.map((e) => e.date), sheet.exams.map((e) => e.date).sort());

  // Editing a published entry marks it revised and notifies.
  await edit('CSC361', { room: 'LH-6' });
  sheet = (await call('GET', '/exams/datesheet/my', { as: AYESHA })).data;
  assert.equal(sheet.exams.find((e) => e.courseCode === 'CSC361').revised, true);
  assert.match((await call('GET', '/notifications/my', { as: AYESHA })).data.notifications[0].message, /revised.*LH-6/);
});

test('M4 create exam: validation and clashes', async () => {
  const base = { courseCode: 'CSC481', title: 'Mid', type: 'midterm', date: '2027-05-10', startTime: '10:30', durationMinutes: 60, room: 'lh-1', totalMarks: 50 };
  const create = (extra) => call('POST', '/admin/exams', { as: TEACHER, body: { ...base, ...extra } });
  expectFail(await create({}), 409, /Room clash: CSC481 and PHY110/);
  expectFail(await create({ date: '2027-02-30' }), 400, /date/);
  expectFail(await create({ startTime: '25:00' }), 400, /startTime/);
  expectFail(await create({ startTime: '23:30' }), 400, /midnight/);
  expectFail(await create({ room: undefined }), 400, /room/);
  expectFail(await create({ courseCode: 'XXX' }), 404, /Course not found/);
  // Nobody is registered in CSC482 or CSC481, but semester 8 students take both.
  expectFail(await create({ startTime: '14:30', room: 'LH-20' }), 409, /Student clash: semester 8/);
  assert.equal((await create({ startTime: '11:00' })).status, 201); // PHY110 ends at 11:00: touching is not a clash

  const q = { question: 'Q', options: ['a', 'b', 'c', 'd'], correctIndex: 1, marks: 2 };
  const quiz = { courseCode: 'CSC481', title: 'Quiz', type: 'quiz', durationMinutes: 5, opensAt: '2026-01-01T00:00:00Z', closesAt: '2099-01-01T00:00:00Z', questions: Array(10).fill(q) };
  const made = await call('POST', '/admin/exams', { as: TEACHER, body: quiz });
  assert.equal(made.status, 201, made.text);
  assert.equal(made.data.exam.totalMarks, 20);
  expectFail(await call('POST', '/admin/exams', { as: TEACHER, body: { ...quiz, questions: Array(9).fill(q) } }), 400, /at least 10/);
  expectFail(await call('POST', '/admin/exams', { as: TEACHER, body: { ...quiz, questions: undefined } }), 400, /at least 10/);
  expectFail(await call('POST', '/admin/exams', { as: TEACHER, body: { ...quiz, totalMarks: 11 } }), 400, /sum/);
  expectFail(await call('POST', '/admin/exams', { as: TEACHER, body: { ...quiz, questions: Array(10).fill({ ...q, options: ['a'] }) } }), 400, /4 options/);
});

const key = data('online_exams').find((e) => e.courseCode === 'CSC361').questions.map((q) => q.correctIndex);

test('M4 online exam: start, refresh, autosave, submit, grade', async () => {
  const quiz = examOf('CSC361', 'quiz');
  expectFail(await call('POST', `/exams/${examOf('CSC362', 'quiz')}/start`, { as: AYESHA }), 409, /not opened yet/);
  expectFail(await call('POST', `/exams/${examOf('CSC241', 'quiz')}/start`, { as: NOOR }), 409, /closed/);
  expectFail(await call('POST', `/exams/${quiz}/start`, { as: USMAN }), 403, /not registered/);
  expectFail(await call('POST', `/exams/${examOf('CSC361', 'final')}/start`, { as: AYESHA }), 404, /not found/);
  // Registered in the course, but the fee is not paid.
  const setFee = (status) => db.run('UPDATE challans SET status = ? WHERE studentId = (SELECT _id FROM users WHERE rollNumber = ?)', status, BILAL);
  setFee('generated');
  expectFail(await call('POST', `/exams/${quiz}/start`, { as: BILAL }), 403, /unpaid/);
  setFee('paid');
  expectFail(await call('PATCH', `/exams/${quiz}/answers`, { as: AYESHA, body: { answers: [] } }), 404, /not started/);
  const list = (await call('GET', '/exams/my', { as: AYESHA })).data.exams;
  assert.equal(list.find((e) => e._id === quiz).canStart, true);
  assert.equal(list.find((e) => e.courseCode === 'CSC362').windowStatus, 'upcoming');

  const starts = await Promise.all(PORTS.map((port) => call('POST', `/exams/${quiz}/start`, { as: AYESHA, port })));
  assert.equal(starts[0].data.startedAt, starts[1].data.startedAt); // two tabs, one attempt
  const first = starts[0].data;
  assert.equal(first.questions.length, 10);
  assert.equal(Date.parse(first.deadline) - Date.parse(first.startedAt), 15 * 60000);

  const partial = [key[0], key[1], null, null, null, null, null, null, null, null];
  assert.equal((await call('PATCH', `/exams/${quiz}/answers`, { as: AYESHA, body: { answers: partial } })).status, 200);
  expectFail(await call('PATCH', `/exams/${quiz}/answers`, { as: AYESHA, body: { answers: [9] } }), 400, /Answer 1/);
  expectFail(await call('PATCH', `/exams/${quiz}/answers`, { as: AYESHA, body: { answers: 'x' } }), 400, /list/);
  const again = (await call('POST', `/exams/${quiz}/start`, { as: AYESHA })).data;
  assert.equal(again.resumed, true);
  assert.equal(again.startedAt, first.startedAt);
  assert.equal(again.deadline, first.deadline);
  assert.deepEqual(again.answers, partial);

  // 8 right, 1 empty, 1 wrong; submitted twice at the same moment.
  const answers = [...key.slice(0, 8), null, (key[9] + 1) % 4];
  const done = await Promise.all(PORTS.map((port) => call('POST', `/exams/${quiz}/submit`, { as: AYESHA, port, body: { answers } })));
  assert.deepEqual(done.map((d) => d.status).sort(), [200, 409]);
  const score = (roll) => db.get('SELECT score, status FROM exam_attempts a JOIN users u ON u._id = a.studentId WHERE u.rollNumber = ?', roll);
  assert.equal(score(AYESHA).score, 8);
  assert.equal(done.find((d) => d.status === 200).data.score, null); // hidden until published
  assert.equal((await call('GET', '/exams/my', { as: AYESHA })).data.exams.find((e) => e._id === quiz).score, null);
  expectFail(await call('POST', `/exams/${quiz}/start`, { as: AYESHA }), 409, /already attempted/);
});

test('M4 time over: late answers are ignored and saved answers are graded', async () => {
  const quiz = examOf('CSC361', 'quiz');
  const expire = () => db.run(`UPDATE exam_attempts SET startedAt = ? WHERE status = 'in-progress'`, new Date(Date.now() - 16 * 60000).toISOString());
  await call('POST', `/exams/${quiz}/start`, { as: HAMZA });
  await call('PATCH', `/exams/${quiz}/answers`, { as: HAMZA, body: { answers: [key[0], key[1], key[2]] } });
  expire();
  const late = await call('POST', `/exams/${quiz}/submit`, { as: HAMZA, body: { answers: key } });
  expectFail(late, 409, /rejected/);
  assert.deepEqual({ ...db.get('SELECT status, score FROM exam_attempts a JOIN users u ON u._id = a.studentId WHERE u.rollNumber = ?', HAMZA) },
    { status: 'auto-submitted', score: 3 });

  await call('POST', `/exams/${quiz}/start`, { as: BILAL });
  expire();
  expectFail(await call('PATCH', `/exams/${quiz}/answers`, { as: BILAL, body: { answers: key } }), 409, /Time is over/);
  expectFail(await call('POST', `/exams/${quiz}/submit`, { as: BILAL, body: { answers: key } }), 409, /already submitted/);
});

test('M5 CGPA matches all 200 official values', async () => {
  const expected = data('expected_cgpa');
  assert.equal(expected.length, 200);
  for (const e of expected) {
    const r = (await call('GET', '/results/cgpa', { as: e.rollNumber })).data;
    assert.equal(r.cgpa, e.expectedCGPA, e.rollNumber);
    assert.equal(r.totalCreditHours, e.totalCreditHours, e.rollNumber);
    assert.equal(r.semesters.length, e.completedSemesters, e.rollNumber);
    assert.equal(r.semesters.at(-1).runningCgpa, e.expectedCGPA, e.rollNumber);
  }
});

test('M5 results: hidden until published, correction changes CGPA', async () => {
  const quiz = examOf('CSC361', 'quiz');
  const cgpa = async () => (await call('GET', '/results/cgpa', { as: AYESHA })).data;
  const quizRow = async () => (await call('GET', '/results/my', { as: AYESHA })).data.semesters
    .flatMap((s) => s.results).find((r) => r.examType === 'quiz');
  const start = await cgpa();
  assert.equal(await quizRow(), undefined);
  expectFail(await call('PATCH', '/admin/results/publish', { as: ADMIN, body: { examId: examOf('CSC362', 'quiz') } }), 409, /no results/);
  assert.equal((await call('PATCH', '/admin/results/publish', { as: ADMIN, body: { examId: quiz } })).data.published, 3);
  const row = await quizRow();
  assert.deepEqual([row.marks, row.percentage, row.grade, row.gradePoints], [8, 80, 'A-', 3.67]);
  const published = await cgpa();
  assert.equal((await call('GET', '/exams/my', { as: AYESHA })).data.exams.find((e) => e._id === quiz).score, 8);
  assert.equal(published.totalCreditHours, start.totalCreditHours + 3);
  const fixed = await call('PATCH', `/admin/results/${row._id}`, { as: ADMIN, body: { marks: 2 } });
  assert.equal(fixed.data.result.grade, 'F');
  assert.ok((await cgpa()).cgpa < published.cgpa);
  const listed = (await call('GET', '/exams/my', { as: AYESHA })).data.exams.find((e) => e._id === quiz);
  assert.equal(listed.score, 2, 'the exam list shows the corrected marks');
  expectFail(await call('PATCH', `/admin/results/${row._id}`, { as: ADMIN, body: { marks: 11 } }), 400, /marks/);

  // Quiz + final of one course count its credit hours once.
  const final = examOf('CSC361', 'final');
  assert.equal((await call('POST', '/admin/results', { as: TEACHER, body: { examId: final, rollNumber: AYESHA, marks: 90 } })).status, 200);
  await call('PATCH', '/admin/results/publish', { as: ADMIN, body: { examId: final } });
  assert.equal((await cgpa()).totalCreditHours, start.totalCreditHours + 3);
  expectFail(await call('POST', '/admin/results', { as: TEACHER, body: { examId: final, rollNumber: USMAN, marks: 90 } }), 404, /not registered/);

  const stats = (await call('GET', `/admin/results/${courseId('CSC361')}?examId=${quiz}`, { as: TEACHER })).data;
  assert.deepEqual([stats.count, stats.highest, stats.lowest], [3, 30, 0]);
  const csv = await call('GET', `/admin/results/${courseId('CSC361')}/export`, { as: ADMIN });
  assert.match(csv.text, /^rollNumber,name/);
});

test('M6 admin: stats, search, courses, challans, CSV', async () => {
  const s = (await call('GET', '/admin/stats', { as: ADMIN })).data;
  assert.deepEqual([s.totalStudents, s.totalCourses, s.challansPaid, s.challansUnpaid, s.challansRejected], [200, 24, 153, 40, 7]);
  assert.ok(s.registrationsToday > 0 && s.nearlyFullCourses.some((c) => c.code === 'CSC363'));
  assert.equal((await call('GET', '/admin/students?search=ayesha malik', { as: ADMIN })).data.students[0].rollNumber, AYESHA);
  assert.equal((await call('GET', '/admin/students?search=%25', { as: ADMIN })).data.pagination.total, 0);
  const ch = (await call('GET', '/admin/challans?status=rejected&limit=5&page=2', { as: ADMIN })).data;
  assert.deepEqual([ch.challans.length, ch.pagination.total, ch.pagination.totalPages], [2, 7, 2]);
  expectFail(await call('GET', '/admin/challans?status=zzz', { as: ADMIN }), 400, /status/);

  const c = { code: 'csc999', title: 'New', creditHours: 3, semester: 6, totalSeats: 1 };
  const made = await call('POST', '/admin/courses', { as: ADMIN, body: c });
  assert.equal(made.status, 201, made.text);
  expectFail(await call('POST', '/admin/courses', { as: ADMIN, body: c }), 409, /already exists/);
  expectFail(await call('POST', '/admin/courses', { as: ADMIN, body: { ...c, code: 'A1', totalSeats: -1 } }), 400, /totalSeats/);
  assert.equal((await call('GET', '/courses?search=csc999', { as: AYESHA })).data.courses.length, 1);
  assert.equal((await call('DELETE', `/admin/courses/${made.data.course._id}`, { as: ADMIN })).status, 200);
  expectFail(await call('PUT', `/admin/courses/${courseId('CSC363')}`, { as: ADMIN, body: { totalSeats: 2 } }), 409, /less than/);
  expectFail(await call('DELETE', `/admin/courses/${courseId('CSC363')}`, { as: ADMIN }), 409, /cannot be deleted/);
  const csv = (await call('GET', `/admin/registrations/${courseId('CSC363')}/export`, { as: ADMIN })).text;
  assert.equal(csv.trim().split('\r\n').length, 5); // header + 3 registered + 1 waitlisted

  // Reject a paid challan: blocked everywhere; a new challan can be issued and paid.
  const { challan } = (await call('GET', '/fees/my-challan', { as: DANIYAL })).data;
  assert.equal((await call('PATCH', `/admin/challans/${challan._id}/reject`, { as: ADMIN })).status, 200);
  assert.equal((await call('GET', `/fees/verify/${challan.challanNumber}?code=${challan.verificationCode}`)).data.result, 'REJECTED');
  expectFail(await call('POST', `/fees/pay/${challan._id}`, { as: DANIYAL }), 409, /rejected/);
  expectFail(await join(DANIYAL, 'CSC485'), 403, /rejected/);
  assert.equal((await call('GET', '/exams/datesheet/my', { as: DANIYAL })).data.examEntryBlocked, true);
  const unpaid = await call('GET', '/exams/datesheet/my', { as: data('challans').find((x) => x.status === 'generated' && ![SANA, NOOR].includes(x.rollNumber)).rollNumber });
  assert.equal(unpaid.message, 'Exam entry blocked: fee unpaid');
  const issue = { as: ADMIN, body: { rollNumber: DANIYAL, amount: 64000, dueDate: '2027-01-10' } };
  const fresh = await call('POST', '/admin/challans', issue);
  assert.equal(fresh.data.challan.challanNumber, 'CH-2027S-00201');
  expectFail(await call('POST', '/admin/challans', issue), 409, /already has/);
  assert.equal((await call('POST', `/fees/pay/${fresh.data.challan._id}`, { as: DANIYAL })).status, 200);
  assert.equal((await join(DANIYAL, 'CSC485')).data.status, 'registered');
});

test("teacher cannot touch another teacher's course", async () => {
  db.run(`INSERT INTO users (name, rollNumber, email, passwordHash, role, createdAt, updatedAt)
          VALUES ('T2','TCH-002','t2@cite.test','x','teacher','','')`);
  const t2 = db.get(`SELECT _id FROM users WHERE rollNumber = 'TCH-002'`)._id;
  await call('PUT', `/admin/courses/${courseId('CSC362')}`, { as: ADMIN, body: { teacherId: t2 } });
  expectFail(await call('PUT', `/admin/exams/${examOf('CSC362', 'final')}`, { as: TEACHER, body: { room: 'LH-8' } }), 403, /another teacher/);
  expectFail(await call('GET', `/admin/results/${courseId('CSC362')}`, { as: TEACHER }), 403, /another teacher/);
  assert.ok(!(await call('GET', '/admin/exams', { as: TEACHER })).data.exams.some((e) => e.courseCode === 'CSC362'));
  assert.equal((await call('GET', `/admin/results/${courseId('CSC362')}`, { as: 'TCH-002' })).status, 200);
});

test('rate limits (last, because they block this IP)', async () => {
  const many = await Promise.all(Array.from({ length: 35 }, () => join(USMAN, 'CSC363')));
  assert.ok(many.some((r) => r.status === 429));
  const bad = [];
  for (let i = 0; i < 25; i += 1) {
    bad.push((await call('POST', '/auth/login', { body: { rollNumber: AYESHA, password: 'no' } })).status);
  }
  assert.equal(bad.at(-1), 429);
});

test('final integrity: no course is overbooked and counters equal the rows', () => {
  assert.equal(db.get(`SELECT COUNT(*) AS n FROM courses c WHERE enrolledCount > totalSeats OR enrolledCount <>
    (SELECT COUNT(*) FROM registrations r WHERE r.courseId = c._id AND r.status = 'registered')`).n, 0);
});
