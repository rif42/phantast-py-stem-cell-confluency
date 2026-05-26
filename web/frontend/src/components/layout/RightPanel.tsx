import { useState } from 'react';
import type { ReactNode } from 'react';
import { FileText, GitBranch, Image as ImageIcon } from 'lucide-react';
import type { ImageFile } from '../../types/ui';
import type { PipelineNode } from '../../types';

type TabKey = 'metadata' | 'pipeline';

interface RightPanelProps {
  image: ImageFile | null;
  activeNode: PipelineNode | null;
}

export function RightPanel({ image, activeNode }: RightPanelProps) {
  const [tab, setTab] = useState<TabKey>('metadata');

  const tabs: { key: TabKey; label: string; icon: ReactNode }[] = [
    { key: 'metadata', label: 'Metadata', icon: <FileText className="w-3.5 h-3.5" /> },
    { key: 'pipeline', label: 'Pipeline', icon: <GitBranch className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: 'var(--bg-panel)' }}>
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2"
            style={{
              color: tab === t.key ? 'var(--accent)' : 'var(--text-secondary)',
              borderColor: tab === t.key ? 'var(--accent)' : 'transparent',
              backgroundColor: tab === t.key ? 'rgba(0,184,132,0.05)' : 'transparent',
            }}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'metadata' && (
          <div className="space-y-3">
            {!image ? (
              <div
                className="flex flex-col items-center justify-center py-8 gap-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ImageIcon className="w-8 h-8 opacity-50" />
                <span className="text-xs">No image selected</span>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <label
                    className="text-[10px] uppercase tracking-wider font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Filename
                  </label>
                  <div className="text-xs break-all" style={{ color: 'var(--text-primary)' }}>
                    {image.name}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      className="text-[10px] uppercase tracking-wider font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Width
                    </label>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {image.width}px
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-[10px] uppercase tracking-wider font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Height
                    </label>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {image.height}px
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-[10px] uppercase tracking-wider font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Format
                    </label>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {image.format}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-[10px] uppercase tracking-wider font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Size
                    </label>
                    <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                      {(image.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <label
                    className="text-[10px] uppercase tracking-wider font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Path
                  </label>
                  <div className="text-xs break-all" style={{ color: 'var(--text-primary)' }}>
                    {image.path}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'pipeline' && (
          <div className="space-y-3">
            {activeNode ? (
              <div className="space-y-2">
                <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                  {activeNode.name}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {activeNode.description}
                </div>
                <div
                  className="text-[10px] uppercase tracking-wider font-medium mt-3"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Parameters
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Placeholder for parameter editors
                </div>
              </div>
            ) : (
              <div
                className="flex flex-col items-center justify-center py-8 gap-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                <GitBranch className="w-8 h-8 opacity-50" />
                <span className="text-xs">Select a pipeline step</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
