# Requirements — distilled from the CITE 2026 brief

Source: `CITE_2026_Web_Competition.pdf` (8 pages). 180 minutes, 100 marks, any stack, AI
assistance permitted. Everything below is the graded surface — implement it in this order.

---

## 1. Scenario

8,000 students. Paper forms, long queues, the old server dies in the first hour of
registration day. Fake fee challans. Students registered without paying. Popular seats going
to whoever has the fastest internet.

Build a portal that makes registration **fair, fast and fraud-resistant**, and that keeps
working when many students act at once.

---

## 2. Seed data (repeatable seed script)

| Role | Minimum | Purpose |
| ---- | ------- | ------- |
| Student | 10 | at least 2 with **unpaid** fees, 1 with a **fee defaulter flag** |
| Admin | 1 | manage courses, fees, results, verify challans |
| Teacher (optional) | 1 | create exams and enter marks for own courses |

Also required:

- at least **8 courses**, of which at least **2 have very few seats** (3–5) to demo seat limits
- a **date sheet** of at least **6 scheduled exams** with rooms and times, including one
  **deliberate clash** for demonstration
- **1 ready-made MCQ exam** with at least 10 questions, opening for a short window so judges
  can test the exam flow

Synthetic data only: fictional students, courses, amounts. No real CNICs, phones, payment details.

---

## 3. Data model (required collections)

| Collection | Key fields |
| ---------- | ---------- |
| `users` | name, rollNumber, email, passwordHash, role, semester, department |
| `courses` | code, title, creditHours, semester, department, totalSeats, enrolledCount |
| `registrations` | student, course, status (registered / waitlisted / dropped), createdAt |
| `challans` | challanNumber (unique), student, amount, status (generated / paid / rejected), paidAt, verificationCode |
| `results` | exam, student, marks, grade, semester, publishedAt |
| `registrationWindows` | semester, startTime, endTime, isOpen |
| `exams` | course, title, type (midterm / final), date, startTime, durationMinutes, room, totalMarks, questions[], opensAt, closesAt, isDateSheetPublished, isResultPublished |
| `examAttempts` | exam, student, answers[], startedAt, submittedAt, score, status (in progress / submitted / auto-submitted) |

Extra fields are allowed; these are not.

---

## 4. Modules

### M1 — Authentication & roles (10)

- Login with roll number (or email) + password; passwords securely hashed.
- Token- or session-based auth; protected API routes and protected pages.
- Students see student pages, admins see admin pages. A student typing an admin URL is
  redirected or gets an access-denied page.
- Logout clears the session.

### M2 — Fee module & fraud prevention (20)

- Student dashboard shows their **current semester fee challan**: amount, due date, status.
- Simulated payment flow: student clicks Pay → challan marked paid → unique **verification
  code** generated.
- Every challan has a **unique challan number**; it cannot be reused, edited by a student, or
  paid twice.
- **Verify Challan** page (public or admin): enter challan number + verification code → see
  whether it is genuine / paid / unpaid / invalid. This is how a fake challan gets caught.
- Admin views all challans, filters by status, marks a challan rejected.
- Double-clicking Pay, or refreshing mid-payment, must **not** create a duplicate payment or a
  duplicate record.

### M3 — Course registration & fair seats (25) — the heart of it

- Students see courses available for their semester with remaining seats.
- A student can register only if:
  - the registration window is open,
  - their fee challan is **paid**,
  - the course has a free seat,
  - they are not already registered in that course,
  - they stay within the maximum credit hours (e.g. 18).
- **No overbooking.** 3 seats + 50 simultaneous clicks → exactly 3 succeed.
  Hint: atomic database update, not read-then-write.
- When a course is full, the student can join a **waitlist**. If a registered student drops,
  the first waitlisted student gets the seat automatically.
- A student can **drop** a course while the window is open, and sees an updated
  registered-courses list with total credit hours.
- Clear messages for every failure case: fee unpaid, course full, window closed, credit limit
  exceeded.

### M4 — Exam module & date sheet (10)

Date sheet:

- Admin creates exam entries: course, type (midterm/final), date, start time, duration, room.
- **Clash detection**: reject an entry when two exams use the same room at overlapping times,
  or when it would give a group of students two exams at the same time.
- Each student gets a **personalized date sheet** built from their registered courses only,
  sorted by date, printable.
- Date sheet stays hidden until the admin clicks **Publish**; after publishing, any change
  marks the entry **Revised** and notifies affected students in-app.
- Student with an unpaid challan sees the date sheet marked **"Exam entry blocked: fee unpaid"**.

Online exam:

- Admin (or teacher) creates an exam with ≥10 MCQs, marks per question, duration, and an
  open-to-close window.
- Student sees **Take Exam** only for registered courses, only inside the window, only if fees
  are paid, and **only once**.
- Visible countdown timer; answers saved as the student goes; **start time kept on the
  server**, so refresh loses no answers and does not reset the timer.
- Exam **auto-submits** at time end; server rejects submissions after the deadline.
- MCQs auto-graded; **correct answers never sent to the browser before submission**.

### M5 — Results & CGPA (5)

Separate from the exam module: consumes graded marks.

- **My Results** lists every published exam: course, marks, total, percentage, grade.
- Results hidden until admin clicks **Publish results** for an exam.
- Semester GPA and total CGPA computed automatically from published results, weighted by
  credit hours. Grading scale shown on the page and written in the README.
- Results semester by semester with a running CGPA.
- Correcting a mark updates GPA and CGPA automatically.
- A student sees only their own results.
- Admin sees results per course (average, highest, lowest) and can **export CSV**.

### M6 — Admin dashboard (5)

- Summary cards: total students, challans paid vs unpaid, registrations today, courses nearly full.
- Manage courses: add, edit, change seat counts.
- Open/close the registration window.
- Registrations list per course, export as **CSV**.
- Search students by name or roll number.

---

## 5. Load handling (10)

Implement **at least three** and be ready to explain them:

- staggered registration slots (by roll-number range or CGPA), assigned slot shown to the
  student, early access blocked
- pagination + filtering on all large lists
- database indexes on roll number, challan number, course code
- course-list caching for a few seconds
- rate limiting on login and registration
- lightweight API responses
- loading states, retry messages, optimistic UI

**Load demonstration (required):** a small script (or documented procedure) that fires ~50
simultaneous registration requests at a 5-seat course and prints how many succeeded —
**exactly 5**.

---

## 6. Required API routes (minimum)

| Method | Route | Purpose |
| ------ | ----- | ------- |
| POST | `/api/auth/login` | log in, return JWT |
| GET | `/api/auth/me` | current user |
| GET | `/api/fees/my-challan` | student's current challan |
| POST | `/api/fees/pay/:challanId` | simulated payment |
| GET | `/api/fees/verify/:challanNumber` | verify a challan (with code) |
| GET | `/api/courses` | courses for the student's semester |
| POST | `/api/registrations` | register for a course |
| DELETE | `/api/registrations/:id` | drop a course |
| GET | `/api/registrations/my` | registered and waitlisted courses |
| GET | `/api/results/my` | published results |
| POST | `/api/admin/exams` | create an exam / date-sheet entry |
| PATCH | `/api/admin/window` | open or close registration |
| GET | `/api/admin/stats` | dashboard numbers |
| GET | `/api/exams/datesheet/my` | personalized date sheet |
| POST | `/api/exams/:id/start` | start attempt (server records start time) |
| POST | `/api/exams/:id/submit` | submit answers (rejected after deadline) |
| PATCH | `/api/admin/datesheet/publish` | publish date sheet (clash check first) |
| PATCH | `/api/admin/results/publish` | publish results for an exam |
| GET | `/api/results/cgpa` | semester GPA and total CGPA |

Names may differ; equivalent functionality must exist.

---

## 7. Required frontend pages (minimum)

**Public:** Login, Verify Challan.

**Student:** Dashboard, Fee & Challan, Course Registration, My Courses, My Date Sheet,
Take Exam, My Results.

**Admin:** Admin Dashboard, Manage Courses, Challan Management, Registration Window &
Reports, Manage Exams & Date Sheet, Publish Results.

Responsive (usable on a phone), clear success/error messages, consistent layout with
navigation. Usability over styling.

---

## 8. Edge cases the judges will test

1. Student with an unpaid challan tries to register.
2. Two students try to take the last seat at the same time.
3. A student clicks Register twice on the same course.
4. A student drops a course and a waitlisted student gets the seat.
5. A student opens an admin page by typing the URL.
6. A student tries to view another student's results or challan.
7. Someone enters a challan number that does not exist, or a wrong verification code.
8. Registration window is closed, but a student calls the API directly.
9. A student goes above the credit-hour limit.
10. The server returns an error and the user still sees a friendly message, not a blank page.

Exam and date-sheet cases: two exams in the same room at the same time; a student given two
exams in the same hour; a student refreshing mid-exam; a late submission; an exam opened for
a course they did not register in; an unpaid student trying to start an exam; a request for
the answer key before submission.

---

## 9. Rubric (100)

| Area | Breakdown | Marks |
| ---- | --------- | ----- |
| Auth & roles | hashed passwords (3), JWT login (3), role-protected API + pages (4) | 10 |
| Fee & fraud | challan view + payment (6), unique challan + no duplicate payment (6), verify page (5), admin challan management (3) | 20 |
| Registration | eligibility (7), no overbooking under simultaneous requests (8), waitlist + auto-promotion (5), drop + credit limit (5) | 25 |
| Exams & date sheet | date sheet + clash detection + personalized view (4), timer/auto-submit/auto-grade (4), eligibility checks (2) | 10 |
| Results & CGPA | published results (2), GPA/CGPA (2), own results only (1) | 5 |
| Admin dashboard | stats (2), manage courses + window (2), CSV export (1) | 5 |
| Load handling | ≥3 techniques (6), working load test with correct result (4) | 10 |
| UI / UX | responsive layout, clear messages, loading and error states | 10 |
| Code quality, README | clean structure (2), runnable package + README (2), clear explanation of own work (1) | 5 |

Tie-break: registration score → fee score → UI score. Partial credit for independently
working components.

---

## 10. Submission checklist

One ZIP named `TeamID_UniversityChaos.zip` containing `backend/`, `frontend/`,
`screenshots/` (≥8, covering student/admin/verify-challan), `.env.example`,
`README.md` — **no generated dependency folders** (`node_modules`, `.venv`, `dist`).
