# Frontend

React 19 and Vite. Setup is in the [main README](../README.md).

| Path | Content |
|---|---|
| `src/App.jsx` | All routes and the role checks |
| `src/api.js` | Every request to the backend |
| `src/auth.jsx` | Login, logout and restoring the session after a refresh |
| `src/hooks.js` | Loading data, running actions, page titles |
| `src/pages/Landing.jsx`, `Login.jsx`, `Verify.jsx` | Public pages |
| `src/pages/PortalPage.jsx` | Loads the student pages or the admin pages, only when they are needed |
| `src/components/` | Shared parts: buttons, tables, dialogs, fee slip, seats, side menu |
| `src/components/Home.jsx` | Portal home with the boxes |
| `src/components/Loop.jsx` | The gold 3D loop (WebGL) |
| `src/components/Art.jsx` | The drawing of each section |
| `src/pages/student/` | Student pages |
| `src/pages/admin/` | Admin and teacher pages |
| `src/styles.css` | Basic styles: colours, forms, tables, fee slip |
| `src/theme.css` | The university look: marble, gold frames, 3D, small screens |

Requests to `/api` are forwarded to the backend. The port is read from `backend/.env`. After `npm run build` the backend serves the finished website itself.
