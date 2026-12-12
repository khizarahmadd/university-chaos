# loadtest/

Demonstrates the claim that seats cannot overbook: **50 simultaneous registration requests at a
5-seat course → exactly 5 succeed**.

## What the script must do

1. Log in 50 distinct seeded students (or mint 50 JWTs directly from the seed data).
2. Pick a course with exactly 5 free seats.
3. Fire all 50 `POST /api/registrations` calls **in the same tick** — `Promise.all`, not a
   sequential `for` loop with `await`. A sequential loop proves nothing.
4. Print the tally and exit non-zero if it is not 5.

Expected shape of the output:

```text
Course: CS-301 Data Structures   seats: 5   remaining before: 5
Firing 50 concurrent registrations...

success: 5
rejected (course full): 45
errors: 0
remaining seats: 0

PASS — no overbooking
```

## Notes

- Reset state between runs (`npm run seed`) or the course will already be full.
- Count only HTTP 2xx as success; a 409/400 with "course full" is a correct rejection.
- The point is that the **database** enforces the limit. If you removed the script the
  invariant would still hold — the script only observes it.
