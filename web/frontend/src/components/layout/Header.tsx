import { Link, useLocation } from 'react-router-dom';
import { FlaskConical, HelpCircle, User, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Header() {
  const location = useLocation();
  const { user, logout } = useAuth();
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

        {user ? (
          <div className="flex items-center gap-2">
            <span 
              className="text-xs hidden sm:inline px-2 py-0.5 rounded-full" 
              style={{ 
                color: user.id === 0 ? 'var(--accent)' : 'var(--text-secondary)',
                backgroundColor: user.id === 0 ? 'rgba(0,184,132,0.1)' : 'transparent',
              }}
            >
              {user.id === 0 ? 'Guest' : user.email}
            </span>
            {user.id !== 0 && (
              <button
                onClick={logout}
                className="p-1.5 rounded-md hover:bg-[var(--bg-panel-hover)] transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <Link
            to="/login"
            className="flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-colors hover:bg-[var(--bg-panel-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <User className="w-4 h-4" />
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
