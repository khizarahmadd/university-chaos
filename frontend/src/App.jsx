import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, homeFor, useAuth } from './auth';
import { ToastProvider } from './components/Toast';
import { InkFilter } from './components/Slip';
import { Skeleton } from './components/ui';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Verify from './pages/Verify';
import { AccessDenied, ErrorBoundary, NotFound, Offline } from './pages/Messages';
import PortalPage from './pages/PortalPage';

const Loading = () => <main className="message-page"><Skeleton /></main>;

// A logged-in user has no use for the front page: "/" leads to their portal.
function FrontPage() {
  const { user, status } = useAuth();
  if (user) return <Navigate to={homeFor(user)} replace />;
  return status === 'loading' ? <Loading /> : <Landing />;
}

const student = (name) => <PortalPage kind="student" name={name} />;
const admin = (name) => <PortalPage kind="admin" name={name} />;

// Pages that need a login.
function Protected() {
  const { user, status, restore } = useAuth();
  const location = useLocation();
  if (status === 'offline') return <Offline onRetry={restore} />;
  if (user) return <Outlet />;
  if (status === 'loading') return <Loading />;
  const door = location.pathname.startsWith('/admin') ? 'admin' : 'student';
  // After an expired session the user returns to the same page. After "Log out"
  // the next person starts at their own portal home.
  const from = status === 'left' ? undefined : location.pathname + location.search;
  return <Navigate to={`/login/${door}`} replace state={{ from }} />;
}

// Pages of one role. Typing the address of another role's page shows "access
// denied". The API checks the role again, so this is not the only protection.
const Only = ({ roles }) => (roles.includes(useAuth().user.role) ? <Outlet /> : <AccessDenied />);

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <InkFilter />
            <Routes>
              <Route path="/" element={<FrontPage />} />
              <Route path="/login" element={<Navigate to="/login/student" replace />} />
              <Route path="/login/:kind" element={<Login />} />
              <Route path="/verify" element={<Verify />} />
              <Route element={<Protected />}>
                <Route element={<Layout />}>
                  <Route element={<Only roles={['student']} />}>
                    <Route path="/dashboard" element={student('Dashboard')} />
                    <Route path="/fee" element={student('Fee')} />
                    <Route path="/registration" element={student('Registration')} />
                    <Route path="/my-courses" element={student('MyCourses')} />
                    <Route path="/date-sheet" element={student('DateSheet')} />
                    <Route path="/exams" element={student('Exams')} />
                    <Route path="/exams/:id" element={student('TakeExam')} />
                    <Route path="/results" element={student('Results')} />
                    <Route path="/notifications" element={student('Notifications')} />
                  </Route>
                  <Route element={<Only roles={['admin', 'teacher']} />}>
                    <Route path="/admin/exams" element={admin('ManageExams')} />
                    <Route path="/admin/results" element={admin('ManageResults')} />
                  </Route>
                  <Route element={<Only roles={['admin']} />}>
                    <Route path="/admin" element={admin('AdminDashboard')} />
                    <Route path="/admin/courses" element={admin('Courses')} />
                    <Route path="/admin/challans" element={admin('Challans')} />
                    <Route path="/admin/registration" element={admin('RegistrationReports')} />
                    <Route path="/admin/students" element={admin('Students')} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
