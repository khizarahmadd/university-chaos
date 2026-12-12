# Frontend

React 19 and Vite. Setup is in the [main README](../README.md).

| Path | Content |
|---|---|
| `src/App.jsx` | All routes and the role checks |
| `src/api.js` | Every request to the backend |
| `src/auth.jsx` | Login, logout and restoring the session after a refresh |
| `src/hooks.js` | Loading data, running actions, page titles |
| `src/components/` | Shared parts: buttons, tables, dialogs, fee slip, seats, layout |
| `src/pages/student/` | Student pages |
| `src/pages/admin/` | Admin and teacher pages |
| `src/styles.css` | All styles |

Requests to `/api` are forwarded to the backend. The port is read from `backend/.env`.
