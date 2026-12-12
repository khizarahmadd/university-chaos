// Loads the official dataset from backend/data. Can be run again and again:
// it clears every table first, so the result is always the same.
// "--quick" is for a small cloud server, see below.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { run, get, transaction } = require('../src/config/db');
require('../src/models');

const load = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', `${name}.json`), 'utf8'));
const iso = (value) => new Date(value).toISOString(); // all times are stored in UTC
const orNull = (value) => (value === '' || value === undefined ? null : value);

// Turns a roll number / course code of the dataset into our database id.
function lookup(map, key, what) {
  if (!map.has(key)) throw new Error(`Dataset problem: ${what} ${key} does not exist`);
  return map.get(key);
}

async function seed() {
  const users = load('users');
  console.log(`Hashing ${users.length} passwords...`);
  // Every user gets an own salt. A small cloud server would need minutes for 200
  // hashes on every start, so "--quick" hashes each of the demo passwords once.
  const quick = process.argv.includes('--quick');
  const known = new Map();
  const hash = (password) => {
    if (!quick) return bcrypt.hash(password, 10);
    if (!known.has(password)) known.set(password, bcrypt.hash(password, 10));
    return known.get(password);
  };
  const hashes = await Promise.all(users.map((u) => hash(u.password)));
  const slots = new Map(load('registration_slots').map((s) => [s.rollNumber, s]));
  const titles = new Map(load('course_catalog').map((c) => [c.courseCode, c.title]));
  const now = iso(Date.now());

  transaction(() => {
    const tables = ['notifications', 'results', 'exam_attempts', 'exams', 'registrations', 'challans',
      'registration_windows', 'courses', 'users'];
    for (const table of tables) run(`DELETE FROM ${table}`);
    run('DELETE FROM sqlite_sequence'); // ids start from 1 again

    const userIds = new Map();
    const semesters = new Map();
    users.forEach((u, i) => {
      const slot = slots.get(u.rollNumber);
      const r = run(`INSERT INTO users (name, rollNumber, email, passwordHash, role, semester, department, program,
                       feeDefaulter, slotStart, slotEnd, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      u.name, u.rollNumber, u.email, hashes[i], u.role, orNull(u.semester), u.department, orNull(u.program),
      u.feeDefaulter ? 1 : 0, slot ? iso(slot.slotStart) : null, slot ? iso(slot.slotEnd) : null, now, now);
      userIds.set(u.rollNumber, Number(r.lastInsertRowid));
      semesters.set(u.rollNumber, u.semester);
    });

    for (const c of load('challans')) {
      run(`INSERT INTO challans (challanNumber, studentId, term, semester, amount, dueDate, status, paidAt,
             verificationCode, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      c.challanNumber, lookup(userIds, c.rollNumber, 'student'), c.term, semesters.get(c.rollNumber), c.amount, c.dueDate,
      c.status, c.paidAt ? iso(c.paidAt) : null, orNull(c.verificationCode), now, now);
    }

    const courses = new Map();
    for (const c of load('courses')) {
      const r = run(`INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount,
                       createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?)`,
      c.code, c.title, c.creditHours, c.semester, c.department, c.totalSeats, c.enrolledCount, now, now);
      courses.set(c.code, Number(r.lastInsertRowid));
    }

    for (const r of load('registrations')) {
      run('INSERT INTO registrations (studentId, courseId, status, createdAt, updatedAt) VALUES (?,?,?,?,?)',
        lookup(userIds, r.rollNumber, 'student'), lookup(courses, r.courseCode, 'course'), r.status, iso(r.createdAt), now);
    }

    for (const w of load('registration_windows')) {
      run('INSERT INTO registration_windows (semester, startTime, endTime, isOpen, updatedAt) VALUES (?,?,?,?,?)',
        w.semester, iso(w.opensAt), iso(w.closesAt), w.isOpen ? 1 : 0, now);
    }

    for (const e of load('date_sheet_exams')) {
      run(`INSERT INTO exams (courseId, title, type, date, startTime, durationMinutes, room, totalMarks,
             isDateSheetPublished, isResultPublished, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      lookup(courses, e.courseCode, 'course'), e.title, e.type, e.date, e.startTime, e.durationMinutes, e.room,
      e.totalMarks, e.isDateSheetPublished ? 1 : 0, e.isResultPublished ? 1 : 0, now, now);
    }

    const offset = (minutes) => iso(Date.parse(now) + minutes * 60000); // relative to the seed time
    for (const e of load('online_exams')) {
      const questions = e.questions.map((q) => ({ question: q.text, options: q.options, correctIndex: q.correctIndex, marks: q.marks }));
      const sum = questions.reduce((total, q) => total + q.marks, 0);
      if (sum !== e.totalMarks) throw new Error(`Dataset problem: marks of ${e.title} add up to ${sum}`);
      run(`INSERT INTO exams (courseId, title, type, durationMinutes, totalMarks, questions, opensAt, closesAt,
             createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      lookup(courses, e.courseCode, 'course'), e.title, e.type, e.durationMinutes, e.totalMarks, JSON.stringify(questions),
      offset(e.opensInMinutes), offset(e.closesInMinutes), now, now);
    }

    for (const r of load('results_history')) {
      run(`INSERT INTO results (studentId, courseId, courseCode, courseTitle, creditHours, semester, marks, totalMarks,
             percentage, grade, gradePoints, isPublished, publishedAt, createdAt, updatedAt)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      lookup(userIds, r.rollNumber, 'student'), courses.get(r.courseCode) ?? null, r.courseCode,
      titles.get(r.courseCode) ?? r.courseCode, r.creditHours, r.semester, r.marks, r.totalMarks,
      Math.round((r.marks / r.totalMarks) * 10000) / 100, r.grade, r.gradePoints, r.isPublished ? 1 : 0,
      r.isPublished ? now : null, now, now);
    }
  });

  console.log('\nSeed complete:');
  for (const table of ['users', 'challans', 'courses', 'registrations', 'registration_windows', 'exams', 'results']) {
    console.log(`  ${table.padEnd(22)}${get(`SELECT COUNT(*) AS n FROM ${table}`).n}`);
  }
  console.log('\nDemo accounts (synthetic data):');
  console.table([
    ['ADMIN-001', 'Admin@123', 'admin', 'Full access'],
    ['TCH-001', 'Teacher@123', 'teacher', 'Creates exams'],
    ['FA24-BCS-001', 'Student@123', 'student', 'Ayesha: sem 6, paid, in CSC361 + CSC362'],
    ['FA24-BCS-002', 'Student@123', 'student', 'Hamza: sem 6, paid, races for the last seat'],
    ['FA24-BCS-003', 'Student@123', 'student', 'Sana: UNPAID, blocked'],
    ['FA24-BAI-002', 'Student@123', 'student', 'Bilal: already 17 credit hours'],
    ['FA25-BCS-001', 'Student@123', 'student', 'Maryam: sem 4, window closed'],
    ['FA25-BCS-002', 'Student@123', 'student', 'Noor: unpaid + defaulter'],
    ['FA23-BCS-001', 'Student@123', 'student', 'Daniyal: sem 8, CGPA 3.68'],
  ].map(([rollNumber, password, role, note]) => ({ rollNumber, password, role, note })));
}

seed().catch((err) => {
  console.error('Seed failed, the old data was kept:', err.message);
  process.exit(1);
});
