# University Chaos: Smart Registration & Fee Portal

CITE 2026 Web Competition, COMSATS Abbottabad. Students pay their fee, register for courses without overbooking, see their date sheet, take online exams and see their results. Admins and teachers manage all of it, and anyone can verify a fee challan. The portal is designed for a fictional university, the University of Infinite Loops.

**Two-page summary:** [docs/Project-Summary.pdf](docs/Project-Summary.pdf)

## Team

| Name | Registration number |
|---|---|
| Muhammad Ali | SP24-BCS-078 |
| Khizar Ahmad | SP24-BCS-062 |

## What it does

- **Portal home:** shows who you are, the one thing to do next, and a box for every section.
- **Fee and challan:** one challan per student and term, simulated payment, a unique verification code and a QR code. Anyone can check if a challan is genuine, unpaid, rejected or fake.
- **Course registration:** live seat numbers, an 18 credit hour limit, and a waitlist that gives free seats to the next student automatically.
- **Date sheet:** room and student clashes are detected before publishing, and later changes are marked as revised.
- **Online exams:** server-side timer, automatic saving, automatic submission and grading.
- **Results:** GPA, CGPA, grading scale, marks correction and CSV export.
- **Admin portal:** students, courses, challans, registration windows and reports.

## Technology

| Part | Technology |
|---|---|
| `frontend/` | React 19, Vite, React Router, GSAP and WebGL for the animations |
| `backend/` | Node.js, Express 5, SQLite (built into Node), JWT, bcrypt |
| `screenshots/` | Student, admin and verify pages |

## Setup

Needs Node.js 22.13 or newer. No database server is needed.

```bash
git clone https://github.com/khizarahmadd/university-chaos.git
cd university-chaos
```

**1. Backend** (first terminal)

```bash
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run seed             # creates the database and loads the official dataset
npm start
```

Set `JWT_SECRET` in `.env` to a long random text. If port 5000 is busy, change `PORT` there; the frontend reads the same file.

**2. Frontend** (second terminal)

```bash
cd frontend
npm install
npm run dev
```

Open the address that Vite prints, normally http://localhost:5173.

Run `npm run seed` again shortly before a demo. It resets all data and opens the CSC361 quiz for the next 4 hours.

To scan the QR code of a challan with a phone, start the frontend with `npm run dev -- --host` and open the "Network" address on the computer too. Both devices must be in the same network.

## Deploy

The backend serves the built frontend too, so the whole app is **one service** on one URL.

```bash
cd frontend && npm ci && npm run build   # creates frontend/dist
cd ../backend && npm start               # serves /api and the site on the same port
```

Step-by-step for Render (free), Railway (persistent volume) and a VPS: **[DEPLOY.md](DEPLOY.md)**.

## Demo accounts

| Roll number | Password | Role | Situation |
|---|---|---|---|
| ADMIN-001 | Admin@123 | admin | Full access |
| TCH-001 | Teacher@123 | teacher | Exams and results |
| FA24-BCS-001 | Student@123 | student | Ayesha, paid, has an open quiz |
| FA24-BCS-002 | Student@123 | student | Hamza, paid, races Ayesha for the last seat |
| FA24-BCS-003 | Student@123 | student | Sana, fee unpaid |
| FA24-BAI-002 | Student@123 | student | Bilal, already 17 credit hours |
| FA25-BCS-001 | Student@123 | student | Maryam, registration window closed |

Students log in at `/login/student`, admins and teachers at `/login/admin`. A login belongs to one browser tab, so two students can be logged in side by side in two tabs.

Challans for the verify page: `CH-2027S-00040` with code `T3VPD4EV` is genuine, `CH-2027S-00009` is unpaid, `CH-2027S-00045` is rejected, `CH-2027S-93939` does not exist.

## Screenshots

| Front page | Student portal |
|---|---|
| ![Front page](screenshots/01-landing.jpg) | ![Student portal](screenshots/05-student-portal.jpg) |
| **Course registration** | **Admin portal** |
| ![Course registration](screenshots/07-registration.jpg) | ![Admin portal](screenshots/12-admin-portal.jpg) |

All of them are in [screenshots/](screenshots/).

## Pages

- **Public:** front page, student log in, admin log in, verify a challan
- **Student:** portal home, fee and challan, course registration, my courses, my date sheet, take exam, my results, notifications
- **Admin:** portal home, courses, challans, registration and reports, exams and date sheet, results, students
- **Teacher:** exams and date sheet, results

## How the important parts work

- **No overbooking:** the check for a free seat and the +1 are one SQL statement, so two students can never get the same seat. The next one goes to the waitlist and gets a seat automatically when somebody drops.
- **Double click on Pay:** the payment only works on an unpaid challan. A second click returns the same result and the same code.
- **Exam timer:** the server sets the deadline. The browser only displays it, so a refresh or a wrong clock changes nothing. Every answer is saved at once, and the server submits the exam if the browser is closed.
- **Roles:** the frontend hides pages of other roles, and the API checks the role again on every request.

## Load test

With the backend running, in a second terminal:

```bash
cd backend
npm run loadtest
```

50 students register for 5 seats at the same moment: exactly 5 are registered and 45 are waitlisted.

Expected output:

```
Total requests : 50
Registered     : 5 (expected exactly 5)
Waitlisted     : 45
Seats in DB    : 5/5
PASS
```

## Load handling techniques

1. A staggered registration slot for every student (`ENFORCE_SLOTS=true` blocks early access)
2. Pagination and filters on large lists
3. Database indexes on the searched fields
4. A 5-second cache for the course list
5. Rate limits on login, registration and the whole API
6. Password checks wait in a short queue, so a rush of logins never slows down the other pages
7. Small answers, loading states and "Try again" messages on every page

Measured on one laptop with 200 students logging in and opening their portal at the same moment: 1,600 requests in about 5 seconds, none failed, and 95% of the course lists were answered within 15 ms.

## Grading scale

| Marks % | 85+ | 80 | 75 | 70 | 65 | 60 | 55 | 50 | below 50 |
|---|---|---|---|---|---|---|---|---|---|
| Grade | A | A- | B+ | B | B- | C+ | C | D | F |
| Points | 4.0 | 3.67 | 3.33 | 3.0 | 2.67 | 2.33 | 2.0 | 1.0 | 0 |

CGPA = sum(points x credit hours) / sum(credit hours)

## Tests

`npm test` in `backend/` runs 21 end-to-end tests on a separate database.

## Limitations

- The payment is simulated. No real money or card details are used.
- The cache and rate limits live in the memory of one server. Several servers would need Redis.
- SQLite allows one writer at a time, which is enough for this load. A larger system would use PostgreSQL or MongoDB.
- Seat numbers are refreshed every 5 seconds, not pushed live.
- `npm run dev` is for the demo. For production, run `npm run build` in `frontend/` and start
  the backend: it serves `frontend/dist` and `/api` on the same port (see [DEPLOY.md](DEPLOY.md)).

The full API list, all assumptions and a manual test checklist are in [backend/README.md](backend/README.md). The competition requirements are in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).
