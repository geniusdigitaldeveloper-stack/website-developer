import { lazy, Suspense, useEffect } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { useData } from './context/DataContext.jsx';
import { useRoute, navigate } from './lib/router.js';
import Shell from './components/layout/Shell.jsx';
import Splash from './components/ui/Splash.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { FullScreenLoader, Spinner, EmptyState } from './components/ui/Misc.jsx';
import AuthPage from './pages/auth/AuthPage.jsx';
import SetPasswordPage from './pages/auth/SetPasswordPage.jsx';
import AdminLogin, { AccessDenied, BlockedScreen } from './pages/auth/AdminLogin.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Classes from './pages/Classes.jsx';
import ClassDetail from './pages/ClassDetail.jsx';

// Halaman yang lebih berat dimuat bila diperlukan (permulaan lebih pantas pada peranti lama)
const StudentDetail = lazy(() => import('./pages/StudentDetail.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

function PageLoader() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner size={28} />
    </div>
  );
}

function NotFound() {
  return (
    <EmptyState
      title="Halaman tidak dijumpai"
      text="Pautan ini mungkin sudah lapuk."
      action={
        <button type="button" className="btn btn-wine" onClick={() => navigate('/')}>
          Ke papan pemuka
        </button>
      }
    />
  );
}

function Page({ route }) {
  const { isAdmin, adminChecked } = useAuth();
  const [a, b] = route.parts;
  if (!a) return <Dashboard />;
  if (a === 'kelas') return b ? <ClassDetail id={b} /> : <Classes />;
  if (a === 'murid' && b) return <StudentDetail id={b} />;
  if (a === 'analitik') return <Analytics />;
  if (a === 'laporan') return <Reports />;
  if (a === 'tetapan') return <Settings />;
  if (a === 'admin') {
    if (!adminChecked) return <PageLoader />;
    return isAdmin ? <Admin /> : <AccessDenied text="Akaun ini tiada akses admin bagi sistem ini." />;
  }
  return <NotFound />;
}

export default function App() {
  const route = useRoute();
  const { loading, user, needsPassword } = useAuth();
  const { app, teacher } = useData();

  useEffect(() => {
    document.title = app.appName || 'Sistem Pemarkahan Akademik';
  }, [app.appName]);

  let content;
  if (loading) content = <FullScreenLoader text="Menyemak sesi…" />;
  else if (!user) content = route.parts[0] === 'admin' ? <AdminLogin /> : <AuthPage />;
  else if (needsPassword) content = <SetPasswordPage />;
  else if (teacher?.disabled) content = <BlockedScreen />;
  else
    content = (
      <Shell route={route}>
        <ErrorBoundary resetKey={route.path}>
          <Suspense fallback={<PageLoader />}>
            <Page route={route} />
          </Suspense>
        </ErrorBoundary>
      </Shell>
    );

  return (
    <>
      <div className="app-bg" aria-hidden="true" />
      <Splash logo={app.logo} appName={app.appName} tagline={app.tagline} />
      <ErrorBoundary resetKey={user ? 'in' : 'out'}>{content}</ErrorBoundary>
    </>
  );
}
