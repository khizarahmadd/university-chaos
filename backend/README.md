# backend/

API, data models, seed script and load test script.

Suggested layout (adapt to your stack):

```text
backend/
├── src/
│   ├── config/          env loading, db connection
│   ├── models/          users, courses, registrations, challans, exams, results
│   ├── routes/          auth, fees, courses, registrations, exams, admin
│   ├── middleware/      auth guard, role guard, rate limiter, error handler
│   └── services/        seat allocation, payment, grading, GPA
├── scripts/
│   ├── seed.js          repeatable seed — run twice, no duplicates
│   └── loadtest.js      50 concurrent registrations on a 5-seat course
└── .env                 local only, gitignored
```

## Non-negotiables

1. **Passwords hashed** (bcrypt/argon2), never stored or logged in plain text.
2. **Atomic seat allocation.** One conditional write, not read-then-write:
   ```sql
   UPDATE courses SET enrolledCount = enrolledCount + 1
   WHERE code = $1 AND enrolledCount < totalSeats;
   -- 0 rows affected => full, put the student on the waitlist
   ```
   With Mongo: `findOneAndUpdate({ code, $expr: { $lt: ['$enrolledCount', '$totalSeats'] } }, { $inc: { enrolledCount: 1 } })`.
   The 50-requests-3-seats test must print exactly 3.
3. **No duplicate payment.** Payment endpoint is idempotent: paying an already-paid challan
   returns the existing verification code instead of creating a second record.
4. **Never send answer keys** to the client before submission.
5. **Server-owned exam clock.** `startedAt` lives in the database; a refresh must not reset it.
6. Errors return JSON with a message the UI can show: `{ "error": "Fee unpaid" }`.

## Indexes worth adding

`users.rollNumber`, `challans.challanNumber` (unique), `courses.code` (unique),
`registrations(student, course)` unique, `exams(course, date)`.
