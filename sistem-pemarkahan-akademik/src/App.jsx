import { lazy, Suspense, useEffect } from 'react';
import { useData } from './context/DataContext.jsx';
import { useRoute, navigate } from './lib/router.js';
import Shell from './components/layout/Shell.jsx';
import Splash from './components/ui/Splash.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { FullScreenLoader, Spinner, EmptyState } from './components/ui/Misc.jsx';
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
  const [a, b] = route.parts;
  if (!a) return <Dashboard />;
  if (a === 'kelas') return b ? <ClassDetail id={b} /> : <Classes />;
  if (a === 'murid' && b) return <StudentDetail id={b} />;
  if (a === 'analitik') return <Analytics />;
  if (a === 'laporan') return <Reports />;
  if (a === 'tetapan') return <Settings />;
  if (a === 'admin') return <Admin />;
  return <NotFound />;
}

export default function App() {
  const route = useRoute();
  const { app, loaded } = useData();

  useEffect(() => {
    document.title = app.appName || 'Sistem Pemarkahan Akademik';
  }, [app.appName]);

  let content;
  if (!loaded.teacher) content = <FullScreenLoader text="Memuat data…" />;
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
      <ErrorBoundary resetKey="app">{content}</ErrorBoundary>
    </>
  );
}
