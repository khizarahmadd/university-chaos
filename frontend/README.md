# frontend/

Web application for students, admins and the public verify-challan page.

## Pages required

**Public:** Login, Verify Challan

**Student:** Dashboard, Fee & Challan, Course Registration, My Courses, My Date Sheet,
Take Exam, My Results

**Admin:** Admin Dashboard, Manage Courses, Challan Management, Registration Window &
Reports, Manage Exams & Date Sheet, Publish Results

## Non-negotiables

- **Responsive** — usable on a phone. Judges will resize the window.
- **Every failure gets a sentence**, not a blank page or a spinner forever: fee unpaid, course
  full, window closed, credit limit exceeded, access denied.
- **Role guard on the client** as well as the API. Typing `/admin/...` as a student must land
  on an access-denied screen.
- **Loading states** for every list and every submit button (disable it while in flight —
  this also prevents the double-register case).
- **Exam page**: visible countdown, answers saved as you go, refresh loses nothing.
- Do not store secrets or answer keys in the bundle.

## Routing sketch

```text
/login            /verify                  public
/dashboard        /fees       /register    student
/courses          /datesheet  /exam/:id
/results
/admin            /admin/courses           admin
/admin/challans   /admin/window
/admin/exams      /admin/results
```

A working plain interface beats a broken beautiful one. Ship the flow, then polish.
