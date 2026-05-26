import { useState, useCallback, useEffect, useRef } from 'react';
import { MainLayout } from '../components/layout/MainLayout';
import { LeftPanel } from '../components/layout/LeftPanel';
import { CenterArea } from '../components/layout/CenterArea';
import { RightPanel } from '../components/layout/RightPanel';
import { PipelineProvider } from '../context/PipelineContext';
import type { ImageFile } from '../types/ui';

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
      <MainLayout
        left={
          <LeftPanel
            files={files}
            activeFile={activeFileId}
            onSelectFile={handleSelectFile}
            onLoadFiles={handleLoadFiles}
          />
        }
        center={
          <CenterArea
            image={activeFile}
            processedImageUrl={processedImageUrl}
            maskUrl={maskUrl}
            showMask={showMask}
            onToggleMask={() => setShowMask((v) => !v)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            activeTool={activeTool}
            onToolChange={setActiveTool}
            zoom={zoom}
            onZoomChange={setZoom}
          />
        }
        right={
          <RightPanel
            image={activeFile}
          />
        }
      />
    </PipelineProvider>
  );
}
