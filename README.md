# University Chaos — Smart Registration & Fee Portal

**CITE 2026 · Web Development Competition · COMSATS University Islamabad, Abbottabad Campus**

A full-stack portal that lets ~8,000 students pay fees, register for courses, sit online
exams and check results — while administrators manage courses, challans, exams and results.

The hard parts, and the reason this exists: **no overbooking under 50 simultaneous
registrations**, **no duplicate or fake fee challans**, and **fair seat allocation** instead of
"fastest internet wins".

---

## Team

| Name | GitHub | Role |
| ---- | ------ | ---- |
| TODO | @TODO | TODO |
| TODO | @TODO | TODO |
| TODO | @TODO | TODO |

---

## Tech stack

| Layer    | Choice | Why (one line) |
| -------- | ------ | -------------- |
| Frontend | TODO   | TODO           |
| Backend  | TODO   | TODO           |
| Database | TODO   | TODO           |

---

## Quick start (exact commands)

> Judging requirement: someone must be able to clone, install, seed and run this from the
> README alone. Keep these commands **correct and copy-pasteable**.

### Prerequisites

- Node.js >= 20 (or the relevant runtime for the chosen stack)
- A database instance (TODO: name it, and say whether Docker is required)

### 1. Configure environment

```bash
cp .env.example .env
# then fill in the values below
```

### 2. Install dependencies

```bash
# backend
cd backend && TODO npm install && cd ..
# frontend
cd frontend && TODO npm install && cd ..
```

### 3. Seed the database (repeatable)

```bash
TODO: seed command
```

Seeding is **repeatable**: running it twice must not duplicate or corrupt data.

### 4. Start the servers

```bash
# backend
cd backend && TODO start command
# frontend (second terminal)
cd frontend && TODO start command
```

| Service  | URL |
| -------- | --- |
| Frontend | TODO |
| API      | TODO |

### 5. Demo accounts

All data is **synthetic**. No real CNICs, phone numbers or payment details anywhere.

| Role    | Roll number / Email | Password | Notes |
| ------- | ------------------- | -------- | ----- |
| Student | TODO                | TODO     | paid challan |
| Student | TODO                | TODO     | unpaid challan |
| Student | TODO                | TODO     | fee defaulter flag |
| Admin   | TODO                | TODO     | |
| Teacher | TODO                | TODO     | owns at least one course |

---

## Grading scale (required in README)

Per-course percentage → letter grade → grade points. Semester GPA and total CGPA are
weighted by **course credit hours**.

| Percentage | Letter | Grade points |
| ---------- | ------ | ------------ |
| 90–100     | A+     | 4.00         |
| 85–89      | A      | 4.00         |
| 80–84      | A-     | 3.67         |
| 75–79      | B+     | 3.33         |
| 70–74      | B      | 3.00         |
| 65–69      | B-     | 2.67         |
| 60–64      | C+     | 2.33         |
| 55–59      | C      | 2.00         |
| 50–54      | D      | 1.00         |
| below 50   | F      | 0.00         |

GPA = Σ(grade points × credit hours) / Σ(credit hours), calculated over **published results only**.

---

## Load test (required)

Fires ~50 simultaneous registrations at a 5-seat course and prints how many succeeded.
**The answer must be exactly 5.**

```bash
TODO: load test command
```

Expected output:

```text
TODO: paste the real output here after running it
```

---

## Load-handling techniques used

Tick at least three and describe the real implementation (page 5 of the brief):

- [ ] Staggered registration slots by roll-number range or CGPA, with assigned slot shown to the student
- [ ] Pagination + filtering on all large lists (courses, students, challans)
- [ ] Database indexes on roll number, challan number, course code
- [ ] Course-list cache with a few seconds TTL
- [ ] Rate limiting on login and registration endpoints
- [ ] Lightweight API responses (no over-fetching)
- [ ] Loading states, retry messages, optimistic UI

**How it actually works:** TODO — one or two sentences per ticked item.

**Why seats cannot overbook:** TODO — explain the atomic operation
(e.g. conditional update / transaction with row lock / unique constraint), not a
read-then-write.

---

## Module checklist

Full requirements in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

| Module | Marks | Done |
| ------ | ----- | ---- |
| M1 Authentication & roles | 10 | [ ] |
| M2 Fee module & fraud prevention | 20 | [ ] |
| M3 Course registration & fair seats | 25 | [ ] |
| M4 Exam module & date sheet | 10 | [ ] |
| M5 Results & CGPA | 5 | [ ] |
| M6 Admin dashboard | 5 | [ ] |
| Load handling + load test | 10 | [ ] |
| UI / UX | 10 | [ ] |
| Code quality, README, explanation | 5 | [ ] |

---

## Repository layout

```text
backend/       API, data models, seed script, load test script
frontend/      web application
screenshots/   at least 8 screenshots (student, admin, verify-challan)
docs/          requirements, design notes
.env.example   every variable, no real secrets
```

---

## Known limitations & next steps

Be honest here — judges ask about it, and it is worth real marks.

- TODO: what is faked or simplified (e.g. payment is simulated, no real gateway by design)
- TODO: what would be improved with more time (e.g. real-time seat counter over WebSocket, PDF challans, dark mode)
