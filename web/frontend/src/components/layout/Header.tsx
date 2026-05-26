import { Link, useLocation } from 'react-router-dom';
import { FlaskConical, HelpCircle, User } from 'lucide-react';

export function Header() {
  const location = useLocation();
  const tabs = [
    { path: '/', label: 'Editor' },
    { path: '/results', label: 'Results' },
    { path: '/settings', label: 'Settings' },
  ];

  return (
    <header
      className="flex-none h-12 flex items-center justify-between px-4 border-b"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2">
        <FlaskConical className="w-5 h-5" style={{ color: 'var(--accent)' }} />
        <span className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
          Phantom Lab
        </span>
      </div>

      <nav className="flex items-center gap-1">
        {tabs.map((tab) => {
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className="px-3 py-1.5 rounded-md text-sm transition-colors"
              style={{
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                backgroundColor: active ? 'rgba(0,184,132,0.1)' : 'transparent',
              }}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-2">
        <button
          className="p-1.5 rounded-md hover:bg-[var(--bg-panel-hover)] transition-colors"
          style={{ color: 'var(--text-secondary)' }}
          title="Help"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{ backgroundColor: 'var(--bg-panel-hover)' }}
        >
          <User className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
        </div>
      </div>
    </header>
  );
}
