import { useState, useEffect, useCallback } from 'react';
import {
  Save,
  Download,
  CloudUpload,
  Trash2,
  User,
  LogOut,
  FlaskConical,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBackendSync } from '../hooks/useBackendSync';
import { db } from '../db';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { syncPresetsToCloud, loadPresetsFromCloud, syncResultsToCloud } =
    useBackendSync();

  const [presetCount, setPresetCount] = useState(0);
  const [resultCount, setResultCount] = useState(0);
  const [syncLoading, setSyncLoading] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState('');

  const loadCounts = useCallback(async () => {
    try {
      const presets = await db.presets.toArray();
      const results = await db.results.toArray();
      setPresetCount(presets.length);
      setResultCount(results.length);
    } catch (e) {
      console.error('Failed to load storage counts:', e);
    }
  }, []);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const runSync = async (key: string, fn: () => Promise<unknown>) => {
    setSyncLoading(key);
    setSyncMsg('');
    try {
      await fn();
      setSyncMsg(`${key} succeeded`);
      if (key === 'Sync results to cloud') loadCounts();
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : `${key} failed`);
    } finally {
      setSyncLoading(null);
    }
  };

  const handleClearLocal = async () => {
    if (!confirm('Clear all local data? This cannot be undone.')) return;
    try {
      await db.presets.clear();
      await db.results.clear();
      await db.settings.clear();
      setPresetCount(0);
      setResultCount(0);
      setSyncMsg('Local data cleared');
    } catch (e) {
      setSyncMsg('Failed to clear local data');
    }
  };

  const Section = ({
    title,
    icon: Icon,
    children,
  }: {
    title: string;
    icon: React.ElementType;
    children: React.ReactNode;
  }) => (
    <div
      className="rounded-lg border p-5"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2 mb-4">
        <Icon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h2>
      </div>
      {children}
    </div>
  );

  return (
    <div
      className="flex-1 overflow-auto"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      <div className="max-w-2xl mx-auto px-6 py-8 flex flex-col gap-6">
        <h1
          className="text-xl font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          Settings
        </h1>

        {syncMsg && (
          <div
            className="rounded px-4 py-2 text-xs"
            style={{
              backgroundColor: syncMsg.includes('failed') || syncMsg.includes('Failed')
                ? 'rgba(239,68,68,0.15)'
                : 'rgba(0,184,132,0.15)',
              color: syncMsg.includes('failed') || syncMsg.includes('Failed')
                ? '#f87171'
                : 'var(--accent)',
            }}
          >
            {syncMsg}
          </div>
        )}

        <Section title="Account" icon={User}>
          {user ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Signed in as
                </span>
                <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {user.email}
                </span>
              </div>
              <button
                onClick={logout}
                className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors"
                style={{ backgroundColor: 'var(--bg-panel-hover)', color: 'var(--text-primary)' }}
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Not signed in.{' '}
              <a href="/login" className="underline" style={{ color: 'var(--accent)' }}>
                Sign in
              </a>{' '}
              to sync data to the cloud.
            </p>
          )}
        </Section>

        <Section title="Sync" icon={CloudUpload}>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => runSync('Save presets to cloud', syncPresetsToCloud)}
              disabled={!!syncLoading || !user}
              className="flex items-center gap-2 px-3 py-2 rounded text-xs font-medium transition-colors disabled:opacity-40 text-left"
              style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
            >
              <Save className="w-3.5 h-3.5" />
              {syncLoading === 'Save presets to cloud'
                ? 'Saving...'
                : 'Save presets to cloud'}
            </button>

            <button
              onClick={() => runSync('Load presets from cloud', loadPresetsFromCloud)}
              disabled={!!syncLoading || !user}
              className="flex items-center gap-2 px-3 py-2 rounded text-xs font-medium transition-colors disabled:opacity-40 text-left"
              style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
            >
              <Download className="w-3.5 h-3.5" />
              {syncLoading === 'Load presets from cloud'
                ? 'Loading...'
                : 'Load presets from cloud'}
            </button>

            <button
              onClick={() => runSync('Sync results to cloud', syncResultsToCloud)}
              disabled={!!syncLoading || !user}
              className="flex items-center gap-2 px-3 py-2 rounded text-xs font-medium transition-colors disabled:opacity-40 text-left"
              style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {syncLoading === 'Sync results to cloud'
                ? 'Syncing...'
                : 'Sync results to cloud'}
            </button>
          </div>
        </Section>

        <Section title="Storage" icon={Save}>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Saved presets
              </span>
              <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>
                {presetCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Stored results
              </span>
              <span className="text-sm font-mono" style={{ color: 'var(--text-primary)' }}>
                {resultCount}
              </span>
            </div>
            <button
              onClick={handleClearLocal}
              className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'rgba(239,68,68,0.15)',
                color: '#f87171',
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear local data
            </button>
          </div>
        </Section>

        <Section title="About" icon={Info}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Phantom Lab
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Version 0.0.1
            </p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Stem cell confluency analysis powered by PHANTAST.
            </p>
          </div>
        </Section>
      </div>
    </div>
  );
}
