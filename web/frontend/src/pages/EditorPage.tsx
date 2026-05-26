import { useState, useCallback, useEffect, useRef } from 'react';
import { Play, Square } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';
import { LeftPanel } from '../components/layout/LeftPanel';
import { CenterArea } from '../components/layout/CenterArea';
import { RightPanel } from '../components/layout/RightPanel';
import { PipelineProvider, usePipeline } from '../context/PipelineContext';
import { useBatch } from '../context/BatchContext';
import type { ImageFile } from '../types/ui';

function BatchProgressOverlay({ job, onCancel }: { job: import('../context/BatchContext').BatchJob | null; onCancel: () => void }) {
  if (!job || job.status !== 'running') return null;
  const pct = job.totalImages > 0 ? Math.round((job.processedImages / job.totalImages) * 100) : 0;
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="p-6 rounded-lg w-96"
        style={{ backgroundColor: 'var(--bg-panel)' }}>
        <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
          Processing Batch...
        </h3>
        <p className="text-sm mb-2 truncate" style={{ color: 'var(--text-secondary)' }}>
          {job.currentImage || 'Starting...'}
        </p>
        <div className="w-full rounded-full h-2 mb-2" style={{ backgroundColor: 'var(--bg-panel-hover)' }}>
          <div
            className="h-2 rounded-full transition-all"
            style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
        <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
          {job.processedImages} / {job.totalImages}
        </p>
        <button
          onClick={onCancel}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded text-sm font-medium transition-colors"
          style={{ backgroundColor: 'var(--bg-panel-hover)', color: 'var(--text-primary)' }}
        >
          <Square className="w-4 h-4" /> Cancel
        </button>
      </div>
    </div>
  );
}

function EditorToolbar({ files, onRunBatch }: { files: ImageFile[]; onRunBatch: () => void }) {
  const pipeline = usePipeline();
  const batch = useBatch();
  return (
    <div
      className="flex items-center justify-between px-4 py-2 border-b"
      style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {files.length} image{files.length !== 1 ? 's' : ''}
        </span>
      </div>
      <button
        onClick={onRunBatch}
        disabled={batch.isRunning || files.length === 0 || pipeline.isRunning}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          backgroundColor: 'var(--accent)',
          color: '#000',
        }}
      >
        <Play className="w-3.5 h-3.5" /> Run Batch
      </button>
    </div>
  );
}

function EditorContent({
  files,
  activeFile,
  activeFileId,
  onSelectFile,
  onLoadFiles,
  processedImageUrl,
  maskUrl,
  viewMode,
  onViewModeChange,
  showMask,
  onToggleMask,
  activeTool,
  onToolChange,
  zoom,
  onZoomChange,
}: {
  files: ImageFile[];
  activeFile: ImageFile | null;
  activeFileId: string | null;
  onSelectFile: (id: string) => void;
  onLoadFiles: (files: ImageFile[]) => void;
  processedImageUrl: string | null;
  maskUrl: string | null;
  viewMode: 'original' | 'processed';
  onViewModeChange: (mode: 'original' | 'processed') => void;
  showMask: boolean;
  onToggleMask: () => void;
  activeTool: 'pan' | 'ruler';
  onToolChange: (tool: 'pan' | 'ruler') => void;
  zoom: number;
  onZoomChange: (z: number) => void;
}) {
  const batch = useBatch();
  const pipeline = usePipeline();

  const handleRunBatch = useCallback(() => {
    if (files.length === 0) return;
    batch.startBatch(files, pipeline.pipeline);
  }, [files, pipeline.pipeline, batch]);

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <EditorToolbar files={files} onRunBatch={handleRunBatch} />
      <MainLayout
        left={
          <LeftPanel
            files={files}
            activeFile={activeFileId}
            onSelectFile={onSelectFile}
            onLoadFiles={onLoadFiles}
          />
        }
        center={
          <CenterArea
            image={activeFile}
            processedImageUrl={processedImageUrl}
            maskUrl={maskUrl}
            showMask={showMask}
            onToggleMask={onToggleMask}
            viewMode={viewMode}
            onViewModeChange={onViewModeChange}
            activeTool={activeTool}
            onToolChange={onToolChange}
            zoom={zoom}
            onZoomChange={onZoomChange}
          />
        }
        right={
          <RightPanel image={activeFile} />
        }
      />
      <BatchProgressOverlay job={batch.currentJob} onCancel={() => {}} />
    </div>
  );
}

export function EditorPage() {
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'original' | 'processed'>('original');
  const [showMask, setShowMask] = useState(false);
  const [activeTool, setActiveTool] = useState<'pan' | 'ruler'>('pan');
  const [zoom, setZoom] = useState(1);
  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
  const [maskUrl, setMaskUrl] = useState<string | null>(null);

  const objectUrlsRef = useRef<Map<string, string>>(new Map());

  const activeFile = files.find((f) => f.id === activeFileId) || null;

  const handleLoadFiles = useCallback((newFiles: ImageFile[]) => {
    setFiles((prev) => {
      const next = [...prev];
      for (const nf of newFiles) {
        const exists = next.some((p) => p.path === nf.path);
        if (!exists) {
          next.push(nf);
        } else {
          URL.revokeObjectURL(nf.objectUrl);
        }
      }
      return next;
    });
    setActiveFileId((prev) => prev ?? (newFiles.length ? newFiles[0].id : null));
  }, []);

  useEffect(() => {
    const currentIds = new Set(files.map((f) => f.id));
    objectUrlsRef.current.forEach((url, id) => {
      if (!currentIds.has(id)) {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(id);
      }
    });
    files.forEach((f) => {
      if (!objectUrlsRef.current.has(f.id)) {
        objectUrlsRef.current.set(f.id, f.objectUrl);
      }
    });
  }, [files]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear();
    };
  }, []);

  const handleSelectFile = useCallback((id: string) => {
    setActiveFileId(id);
  }, []);

  const handlePipelineResult = useCallback(
    (result: { processedUrl: string; maskUrl: string | null }) => {
      setProcessedImageUrl(result.processedUrl);
      setMaskUrl(result.maskUrl);
      setViewMode('processed');
    },
    []
  );

  return (
    <PipelineProvider activeFile={activeFile} onResult={handlePipelineResult}>
      <EditorContent
        files={files}
        activeFile={activeFile}
        activeFileId={activeFileId}
        onSelectFile={handleSelectFile}
        onLoadFiles={handleLoadFiles}
        processedImageUrl={processedImageUrl}
        maskUrl={maskUrl}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        showMask={showMask}
        onToggleMask={() => setShowMask((v) => !v)}
        activeTool={activeTool}
        onToolChange={setActiveTool}
        zoom={zoom}
        onZoomChange={setZoom}
      />
    </PipelineProvider>
  );
}
