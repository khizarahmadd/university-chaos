# University Chaos: Smart Registration & Fee Portal (backend)

CITE 2026, COMSATS Abbottabad. REST API built with Node.js, Express 5 and SQLite.

## Setup

Needs Node.js 22.13 or newer. No database server is needed: SQLite is built into Node and the data is one file, `storage/university_chaos.db`.

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env   (then set JWT_SECRET)
npm run seed             # loads the official dataset from data/, can be repeated
npm start                # http://localhost:5000/api/health
```

If port 5000 is busy, change `PORT` in `.env`. Deployment is described in [DEPLOY.md](../DEPLOY.md).

| Command | What it does |
|---|---|
| `npm test` | 21 end-to-end tests on a separate database, with two server processes |
| `npm run loadtest` | 50 simultaneous registrations (the server must be running) |
| `npm run dev` | Server with automatic restart |

## Demo accounts

| Roll number | Password | Role | Situation |
|---|---|---|---|
| ADMIN-001 | Admin@123 | admin | Full access |
| TCH-001 | Teacher@123 | teacher | Creates exams |
| FA24-BCS-001 | Student@123 | student | Ayesha, semester 6, paid, in CSC361 and CSC362 |
| FA24-BCS-002 | Student@123 | student | Hamza, semester 6, paid, races for the last seat |
| FA24-BCS-003 | Student@123 | student | Sana, unpaid, blocked |
| FA24-BAI-002 | Student@123 | student | Bilal, already 17 credit hours |
| FA25-BCS-001 | Student@123 | student | Maryam, semester 4, window closed |
| FA25-BCS-002 | Student@123 | student | Noor, unpaid and defaulter |
| FA23-BCS-001 | Student@123 | student | Daniyal, semester 8, CGPA 3.68 |

## API

Send `Authorization: Bearer <token>` with every route except login, verify and health. Every record id is a number in the field `_id`.

Success: `{ "success": true, "data": {...}, "message": "..." }`
Error: `{ "success": false, "message": "reason" }`
CSV exports return a file instead of JSON.

**Public**

| Method | Route | Notes |
|---|---|---|
| GET | /api/health | |
| POST | /api/auth/login | `{ rollNumber, password }`; an email also works |
| GET | /api/fees/verify/:challanNumber?code= | `data.result`: GENUINE_PAID, INVALID_CODE, UNPAID, REJECTED, NOT_FOUND |

**Any logged-in user**

| Method | Route | Notes |
|---|---|---|
| GET | /api/auth/me | |
| POST | /api/auth/logout | |
| GET | /api/notifications/my | |
| PATCH | /api/notifications/read | Marks all as read |

**Student**

| Method | Route | Notes |
|---|---|---|
| GET | /api/fees/my-challan | |
| POST | /api/fees/pay/:challanId | Idempotent |
| GET | /api/courses?search=&page=&limit= | Own semester, with seats, my status, window and slot |
| POST | /api/registrations | `{ courseId }`; returns `status` registered or waitlisted, and `position` |
| GET | /api/registrations/my | |
| DELETE | /api/registrations/:id | Drops the course and promotes the waitlist |
| GET | /api/exams/datesheet/my | |
| GET | /api/exams/my | Online exams |
| POST | /api/exams/:id/start | Also resumes after a page refresh |
| PATCH | /api/exams/:id/answers | `{ answers: [1, null, 3] }` in question order, null = not answered |
| POST | /api/exams/:id/submit | Same body; without `answers` the saved ones are used. Rejected after the deadline (409) |
| GET | /api/results/my | By semester, with GPA, running CGPA and the grading scale |
| GET | /api/results/cgpa | |

**Admin and teacher**

| Method | Route | Notes |
|---|---|---|
| GET | /api/admin/courses | |
| GET, POST | /api/admin/exams | Clash detection when creating; an online exam needs at least 10 questions |
| PUT | /api/admin/exams/:id | Clash detection again; marks a published entry as revised |
| POST | /api/admin/results | `{ examId, rollNumber, marks }` for written exams |
| GET | /api/admin/results/:courseId?examId= | Average, highest, lowest (percentages) |
| GET | /api/admin/results/:courseId/export | CSV |

**Admin only**

| Method | Route | Notes |
|---|---|---|
| GET | /api/admin/stats | |
| GET, POST | /api/admin/challans | Filter `?status=`; POST `{ rollNumber, amount, dueDate }` issues a new one |
| PATCH | /api/admin/challans/:id/reject | |
| GET | /api/admin/students?search=&page=&limit= | |
| PATCH | /api/admin/students/:id/defaulter | `{ feeDefaulter }` |
| POST | /api/admin/courses | |
| PUT, DELETE | /api/admin/courses/:id | |
| GET, PATCH | /api/admin/window | `{ isOpen, semester }`; without `semester` it changes all |
| GET | /api/admin/registrations/:courseId | |
| GET | /api/admin/registrations/:courseId/export | CSV |
| GET | /api/admin/datesheet/clashes | Lists every clash |
| PATCH | /api/admin/datesheet/publish | Refused while clashes exist |
| PATCH | /api/admin/results/publish | `{ examId }` |
| PATCH | /api/admin/results/:resultId | `{ marks }` corrects a mark |

## How the important parts work

**Atomic seat booking** (`src/models/Course.js`, `src/controllers/registrationController.js`)
The check "is a seat free?" and the +1 are one SQL statement: `UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE _id = ? AND enrolledCount < totalSeats`. If it changed one row, the student has the seat; if it changed none, the course is full and the student is waitlisted. The seat and the registration row are saved in one transaction, so a failure gives the seat back. A `CHECK` rule on the table also refuses overbooking.

**Idempotent payment** (`src/models/Challan.js`)
Payment is `UPDATE ... SET status = 'paid' ... WHERE status = 'generated'`. Only the first click matches this. A second click changes nothing and returns the same challan with the same verification code.

**Exam timer** (`src/utils/examGrading.js`)
The server stores `startedAt` and calculates the deadline from it. A refresh returns the same attempt, so the timer never restarts. A submission after the deadline is rejected, and the answers saved in time are graded. A timer on the server also submits for students who closed the browser (checked every 15 seconds).

## Load test

```bash
npm start
npm run loadtest              # in a second terminal
```

It creates a temporary course with 5 seats, sends 50 registrations at the same moment, prints the result and removes the course again. It can be repeated without seeding. Expected output:

```
Total requests : 50
Registered     : 5 (expected exactly 5)
Waitlisted     : 45
Seats in DB    : 5/5
PASS
```

The courses of the dataset work too, on fresh data: `npm run loadtest -- CSC366` (5 seats, 1 taken, so exactly 4 succeed) and `npm run loadtest -- CSC485` (4 seats, 25 eligible students). Run `npm run seed` before repeating these.

## Load handling techniques

1. Pagination and filtering on courses, students and challans (at most 100 per page).
2. Database indexes on rollNumber, challanNumber, course code, (student, course) and (exam, student).
3. Rate limits: 20 failed logins per 15 minutes per IP, 30 registrations per minute per student, 1500 requests per minute per IP in total.
4. 5-second in-memory cache for the course list, cleared when seats change. Lists select only the needed fields.
5. A staggered registration slot for every student.
6. At most 3 passwords are checked at the same time (`src/utils/checkPassword.js`). bcrypt uses Node's 4 background threads, so without this queue a rush of logins would block every other answer.

## Grading scale (`data/grading_scale.json`)

| Marks % | 85+ | 80 | 75 | 70 | 65 | 60 | 55 | 50 | below 50 |
|---|---|---|---|---|---|---|---|---|---|
| Grade | A | A- | B+ | B | B- | C+ | C | D | F |
| Points | 4.0 | 3.67 | 3.33 | 3.0 | 2.67 | 2.33 | 2.0 | 1.0 | 0 |

CGPA = sum(points x credit hours) / sum(credit hours). It is calculated on every request, never stored. All 200 values in `expected_cgpa.json` match.

## Date sheet demo

The seeded date sheet has deliberate clashes, so publishing is refused. To fix them as admin:

1. `GET /api/admin/datesheet/clashes` shows CSC241/CSC361 (room) and CSC362/CSC365 (room and student).
2. `PUT /api/admin/exams/:id` for the CSC361 final with `{ "room": "LH-5" }`.
3. `PUT /api/admin/exams/:id` for the CSC365 final with `{ "date": "2027-05-13" }`.
4. `PATCH /api/admin/datesheet/publish` now works.

## Assumptions

- **Database:** SQLite is used in place of MongoDB, so nothing has to be installed on the demo computer.
- **Registration window:** `isOpen` decides. The dates in the dataset are in January 2027 and are only displayed.
- **Slots:** shown to the student. With `ENFORCE_SLOTS=true` early access is blocked; it is off by default because the slots are in January 2027.
- **Student clash:** two exams of the same semester at the same time, or students registered in both courses.
- **Scores:** hidden, also right after submitting, until the admin publishes the results.
- **Login limit:** counts failed logins only, so a full lab behind one IP can still log in.
- **Semesters:** students can take courses of their own semester or a lower one. Both windows must be open.
- **Defaulters:** stay blocked after paying the current challan until an admin clears the flag.
- **Waitlist:** a student who became ineligible (fee or 18-hour limit) is skipped when a seat becomes free.
- **Several exams in one course:** marks of published exams are added together, so credit hours count once in the CGPA.
- **Teachers:** can manage only their own courses. Seeded courses have no teacher, so every teacher can manage those.
- **Course statistics:** include past results of the same course; use `?examId=` for one exam.

## Limitations and future work

- Payment is simulated; a real bank gateway would confirm it.
- Cache and rate limits live in the memory of one server. Several servers would need Redis.
- SQLite allows one writer at a time. That is enough for this load; a larger system would use PostgreSQL or MongoDB.
- A repeated course counts as a second course in the CGPA.
- Logout deletes the token in the browser only; the token itself stays valid until it expires (8 hours).

## Manual test checklist

Run `npm run seed` first.

1. Log in as Sana and register in CSC361: refused, fee unpaid. Pay twice: same verification code. Register again: works.
2. Verify her challan with the right code (genuine), a wrong code (invalid) and a fake number (not found).
3. Log in as Ayesha and Hamza in two browsers and register both in CSC363: one is registered, one is waitlisted.
4. The winner drops CSC363: the other one is registered automatically and gets a notification.
5. Register twice in the same course: the second is refused.
6. Bilal registers in CSC363: refused, 18-hour limit. Maryam registers in CSC241: refused, window closed.
7. Call `/api/admin/stats` with a student token: 403.
8. Ayesha starts the CSC361 quiz, answers some questions and refreshes: answers and timer are kept. The response has no `correctIndex`.
9. Ayesha starts the CSC362 quiz: refused, not open yet. Usman (FA24-BSE-001) starts the CSC361 quiz: refused, not registered.
10. Admin publishes the date sheet: refused because of clashes. Fix them as shown above and publish.
