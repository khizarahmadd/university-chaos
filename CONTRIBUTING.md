# Working together (3 hours, 3 people)

The clock is the constraint. Merge often, in small pieces, and never let `main` break.

## Branching

```bash
git switch main && git pull          # start from latest
git switch -c feat/fee-challan       # one branch per module
git add -A && git commit -m "feat(fees): generate challan on seed"
git push -u origin feat/fee-challan
```

Open a pull request, have one teammate skim it, squash-merge. Delete the branch after merging.

Branch names: `feat/<module>`, `fix/<bug>`, `chore/<thing>`, `docs/<thing>`.

## Suggested split (matches the rubric)

| Person | Owns | Marks |
| ------ | ---- | ----- |
| A | Auth, roles, seed data, admin dashboard, CSV export | 20 |
| B | Fees, challans, verify-challan, no-duplicate-payment | 20 |
| C | Registration, atomic seats, waitlist, credits, load test | 35 |
| — | Exams, date sheet, results/CGPA split after the core flow works | 20 |

Build the **seed script first** — everything else depends on test data. Then get one flow
working end to end (login → pay → register) before adding breadth.

## Commit messages

`type(scope): what changed` — e.g. `feat(registration): atomic seat decrement with waitlist`.
One idea per commit. Commit as you go; judges read the history.

## Before you push

- `git status` shows no `.env`, no `node_modules`, no database dumps (see `.gitignore`)
- the app still starts from a clean clone
- the README commands still match reality — update them as you go, not at 179 minutes

## Ownership of conflicts

Never resolve a conflict in someone else's module silently. Ask them; a wrong merge in the
registration or fee logic costs marks that no amount of UI polish recovers.
