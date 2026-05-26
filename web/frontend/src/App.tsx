import { useOpenCV } from './hooks/useOpenCV';
import { cn } from './utils';

function Header() {
  return (
    <header
      className="flex items-center justify-between px-6 py-4 border-b"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-3">
        <span className="text-lg font-semibold" style={{ color: 'var(--accent)' }}>
          Phantom Lab
        </span>
      </div>
      <nav className="flex items-center gap-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
        <a href="#" className="hover:opacity-80" style={{ color: 'var(--text-primary)' }}>Editor</a>
        <a href="#" className="hover:opacity-80">Results</a>
        <a href="#" className="hover:opacity-80">Settings</a>
      </nav>
    </header>
  );
}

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
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{error.message}</p>
      </div>
    );
  }

  if (!ready) {
    return <Spinner />;
  }

  return (
    <div className="flex flex-col min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <Header />
      <main className="flex-1 flex">
        <aside
          className="w-64 border-r p-4 hidden md:block"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          <p className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
            Files
          </p>
          <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>No images loaded</div>
        </aside>
        <section className="flex-1 p-4">
          <div
            className="w-full h-full rounded-lg border flex items-center justify-center"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
          >
            <p style={{ color: 'var(--text-secondary)' }}>Canvas placeholder</p>
          </div>
        </section>
        <aside
          className="w-72 border-l p-4 hidden lg:block"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          <p className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
            Properties
          </p>
          <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>Select a step to edit</div>
        </aside>
      </main>
    </div>
  );
}

export default App;
