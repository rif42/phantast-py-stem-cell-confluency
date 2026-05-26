import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useOpenCV } from './hooks/useOpenCV';
import { cn } from './utils';
import { Header } from './components/layout/Header';
import { EditorPage } from './pages/EditorPage';
import { ResultsPage } from './pages/ResultsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { BatchProvider } from './context/BatchContext';
import { AuthProvider } from './context/AuthContext';

function Spinner() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 min-h-screen">
      <div
        className={cn(
          'w-10 h-10 rounded-full border-4 border-transparent animate-spin'
        )}
        style={{
          borderTopColor: 'var(--accent)',
          borderRightColor: 'var(--accent)',
        }}
      />
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Loading OpenCV...
      </p>
    </div>
  );
}

function App() {
  const { ready, error } = useOpenCV();

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-3">
        <p className="text-red-400">Failed to load OpenCV</p>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {error.message}
        </p>
      </div>
    );
  }

  if (!ready) {
    return <Spinner />;
  }

  return (
    <AuthProvider>
      <BatchProvider>
        <BrowserRouter>
          <div
            className="flex flex-col h-screen"
            style={{ backgroundColor: 'var(--bg-primary)' }}
          >
            <Header />
            <Routes>
              <Route path="/" element={<EditorPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </div>
        </BrowserRouter>
      </BatchProvider>
    </AuthProvider>
  );
}

export default App;
