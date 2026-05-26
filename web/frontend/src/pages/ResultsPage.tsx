import { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Trash2,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  X,
} from 'lucide-react';
import { db } from '../db';
import type { ResultRecord } from '../db';
import { useBatch } from '../context/BatchContext';
import type { BatchResult } from '../context/BatchContext';

type SortKey = 'filename' | 'confluency' | 'timestamp';
type SortDir = 'asc' | 'desc';

interface DisplayResult {
  id: string;
  imageName: string;
  confluency: number;
  sigma: string;
  epsilon: string;
  timestamp: string;
  processedUrl?: string;
  maskUrl?: string | null;
  source: 'db' | 'batch';
  dbId?: string;
}

function escapeCsvField(field: string): string {
  if (/[\,\"\n\r]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

function exportToCSV(results: DisplayResult[]): string {
  const headers = ['Filename', 'Confluency (%)', 'Sigma', 'Epsilon', 'Timestamp', 'UUID'];
  const rows = results.map((r) => [
    escapeCsvField(r.imageName),
    escapeCsvField(r.confluency.toFixed(2)),
    escapeCsvField(r.sigma),
    escapeCsvField(r.epsilon),
    escapeCsvField(r.timestamp),
    escapeCsvField(r.id),
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ResultsPage() {
  const [dbResults, setDbResults] = useState<ResultRecord[]>([]);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [loading, setLoading] = useState(true);
  const batch = useBatch();

  const loadResults = useCallback(async () => {
    try {
      const all = await db.results.toArray();
      setDbResults(all.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
    } catch (e) {
      console.error('Failed to load results:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const toDisplay = useCallback((r: ResultRecord): DisplayResult => {
    const meta = r.metadata || {};
    return {
      id: r.id,
      imageName: r.imageName,
      confluency: r.confluency,
      sigma: String(meta.sigma ?? ''),
      epsilon: String(meta.epsilon ?? ''),
      timestamp: r.createdAt.toISOString(),
      source: 'db',
      dbId: r.id,
    };
  }, []);

  const toDisplayBatch = useCallback((r: BatchResult): DisplayResult => {
    return {
      id: r.imageId,
      imageName: r.imageName,
      confluency: r.confluency,
      sigma: String(r.metadata.sigma ?? ''),
      epsilon: String(r.metadata.epsilon ?? ''),
      timestamp: String(r.metadata.timestamp ?? ''),
      processedUrl: r.processedUrl,
      maskUrl: r.maskUrl,
      source: 'batch',
    };
  }, []);

  const allResults: DisplayResult[] = (() => {
    const dbSet = new Set(dbResults.map((r) => r.imageName));
    const batchExtras: DisplayResult[] = [];

    if (batch.currentJob) {
      for (const r of batch.currentJob.results) {
        if (!dbSet.has(r.imageName)) {
          batchExtras.push(toDisplayBatch(r));
        }
      }
    }

    for (const job of batch.jobs) {
      for (const r of job.results) {
        if (!dbSet.has(r.imageName)) {
          batchExtras.push(toDisplayBatch(r));
        }
      }
    }

    return [...batchExtras, ...dbResults.map(toDisplay)];
  })();

  const filtered = allResults.filter((r) =>
    r.imageName.toLowerCase().includes(search.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'filename':
        cmp = a.imageName.localeCompare(b.imageName);
        break;
      case 'confluency':
        cmp = a.confluency - b.confluency;
        break;
      case 'timestamp':
        cmp = a.timestamp.localeCompare(b.timestamp);
        break;
    }
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleDelete = async (id: string, source: 'db' | 'batch') => {
    if (source === 'db') {
      try {
        await db.results.delete(id);
        await loadResults();
      } catch (e) {
        console.error('Failed to delete result:', e);
      }
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Clear all results? This cannot be undone.')) return;
    try {
      await db.results.clear();
      await loadResults();
    } catch (e) {
      console.error('Failed to clear results:', e);
    }
  };

  const handleExport = () => {
    if (sorted.length === 0) return;
    const csv = exportToCSV(sorted);
    const filename = `phantom-results-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadCSV(csv, filename);
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return <ArrowUpDown className="w-3 h-3 opacity-50" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3" />
    ) : (
      <ArrowDown className="w-3 h-3" />
    );
  };

  return (
    <div
      className="flex-1 flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <h1 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          Results
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={sorted.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: '#000' }}
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            onClick={handleClearAll}
            disabled={dbResults.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-50"
            style={{ backgroundColor: 'var(--bg-panel-hover)', color: 'var(--text-primary)' }}
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </button>
        </div>
      </div>

      {/* Search + Stats */}
      <div className="flex items-center gap-3 px-6 py-3">
        <div className="flex items-center gap-2 flex-1 max-w-md px-3 py-1.5 rounded border"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
          <input
            type="text"
            placeholder="Search by filename..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent text-xs outline-none w-full"
            style={{ color: 'var(--text-primary)' }}
          />
          {search && (
            <button onClick={() => setSearch('')} className="p-0.5 rounded hover:bg-black/20">
              <X className="w-3 h-3" style={{ color: 'var(--text-secondary)' }} />
            </button>
          )}
        </div>
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {sorted.length} result{sorted.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto px-6 pb-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Loading...</span>
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>No results yet</span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Run a batch from the Editor to generate results
            </span>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr
                className="border-b text-left"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                <th className="py-2 px-2 font-medium">Thumbnail</th>
                <th
                  className="py-2 px-2 font-medium cursor-pointer select-none"
                  onClick={() => handleSort('filename')}
                >
                  <div className="flex items-center gap-1">
                    Filename <SortIcon column="filename" />
                  </div>
                </th>
                <th
                  className="py-2 px-2 font-medium cursor-pointer select-none"
                  onClick={() => handleSort('confluency')}
                >
                  <div className="flex items-center gap-1">
                    Confluency (%) <SortIcon column="confluency" />
                  </div>
                </th>
                <th className="py-2 px-2 font-medium">Sigma</th>
                <th className="py-2 px-2 font-medium">Epsilon</th>
                <th
                  className="py-2 px-2 font-medium cursor-pointer select-none"
                  onClick={() => handleSort('timestamp')}
                >
                  <div className="flex items-center gap-1">
                    Timestamp <SortIcon column="timestamp" />
                  </div>
                </th>
                <th className="py-2 px-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr
                  key={r.id + r.source}
                  className="border-b transition-colors"
                  style={{
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <td className="py-2 px-2">
                    <div
                      className="w-12 h-12 rounded overflow-hidden flex items-center justify-center"
                      style={{ backgroundColor: 'var(--bg-panel)' }}
                    >
                      {r.processedUrl ? (
                        <img
                          src={r.processedUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>—</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-2 max-w-[200px] truncate" title={r.imageName}>
                    {r.imageName}
                  </td>
                  <td className="py-2 px-2 font-mono">{r.confluency.toFixed(2)}%</td>
                  <td className="py-2 px-2 font-mono">{r.sigma || '—'}</td>
                  <td className="py-2 px-2 font-mono">{r.epsilon || '—'}</td>
                  <td className="py-2 px-2" style={{ color: 'var(--text-secondary)' }}>
                    {r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}
                  </td>
                  <td className="py-2 px-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {r.processedUrl && (
                        <button
                          className="p-1.5 rounded transition-colors"
                          style={{ color: 'var(--text-secondary)' }}
                          title="View"
                          onClick={() => window.open(r.processedUrl, '_blank')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(r.dbId || r.id, r.source)}
                        disabled={r.source !== 'db'}
                        className="p-1.5 rounded transition-colors disabled:opacity-30"
                        style={{ color: 'var(--text-secondary)' }}
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
