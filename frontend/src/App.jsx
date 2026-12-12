import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, homeFor, useAuth } from './auth';
import { ToastProvider } from './components/Toast';
import { InkFilter } from './components/Slip';
import { Skeleton } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import Verify from './pages/Verify';
import { AccessDenied, ErrorBoundary, NotFound, Offline } from './pages/Messages';
import Dashboard from './pages/student/Dashboard';
import Fee from './pages/student/Fee';
import Registration from './pages/student/Registration';
import MyCourses from './pages/student/MyCourses';
import DateSheet from './pages/student/DateSheet';
import Exams from './pages/student/Exams';
import TakeExam from './pages/student/TakeExam';
import Results from './pages/student/Results';
import Notifications from './pages/student/Notifications';
import AdminDashboard from './pages/admin/AdminDashboard';
import Courses from './pages/admin/Courses';
import Challans from './pages/admin/Challans';
import RegistrationReports from './pages/admin/RegistrationReports';
import ManageExams from './pages/admin/ManageExams';
import ManageResults from './pages/admin/ManageResults';
import Students from './pages/admin/Students';

// Pages that need a login.
function Protected() {
  const { user, status, restore } = useAuth();
  const location = useLocation();
  if (status === 'offline') return <Offline onRetry={restore} />;
  if (user) return <Outlet />;
  if (status === 'loading') return <main className="message-page"><Skeleton /></main>;
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

// Pages of one role. Typing the address of another role's page shows "access
// denied". The API checks the role again, so this is not the only protection.
const Only = ({ roles }) => (roles.includes(useAuth().user.role) ? <Outlet /> : <AccessDenied />);

const Home = () => <Navigate to={homeFor(useAuth().user)} replace />;

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <InkFilter />
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/verify" element={<Verify />} />
              <Route element={<Protected />}>
                <Route path="/" element={<Home />} />
                <Route element={<Layout />}>
                  <Route element={<Only roles={['student']} />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/fee" element={<Fee />} />
                    <Route path="/registration" element={<Registration />} />
                    <Route path="/my-courses" element={<MyCourses />} />
                    <Route path="/date-sheet" element={<DateSheet />} />
                    <Route path="/exams" element={<Exams />} />
                    <Route path="/exams/:id" element={<TakeExam />} />
                    <Route path="/results" element={<Results />} />
                    <Route path="/notifications" element={<Notifications />} />
                  </Route>
                  <Route element={<Only roles={['admin', 'teacher']} />}>
                    <Route path="/admin/exams" element={<ManageExams />} />
                    <Route path="/admin/results" element={<ManageResults />} />
                  </Route>
                  <Route element={<Only roles={['admin']} />}>
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/admin/courses" element={<Courses />} />
                    <Route path="/admin/challans" element={<Challans />} />
                    <Route path="/admin/registration" element={<RegistrationReports />} />
                    <Route path="/admin/students" element={<Students />} />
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
