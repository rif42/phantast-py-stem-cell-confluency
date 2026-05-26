import { useState, useRef, useCallback } from 'react';
import {
  FolderOpen,
  FileImage,
  Image as ImageIcon,
  Folder,
  GitBranch,
} from 'lucide-react';
import type { ImageFile } from '../../types/ui';
import { PipelineStack } from '../pipeline/PipelineStack';
import { usePipeline } from '../../context/PipelineContext';

interface LeftPanelProps {
  files: ImageFile[];
  activeFile: string | null;
  onSelectFile: (id: string) => void;
  onLoadFiles: (files: ImageFile[]) => void;
}

type LeftTab = 'files' | 'pipeline';

export function LeftPanel({
  files,
  activeFile,
  onSelectFile,
  onLoadFiles,
}: LeftPanelProps) {
  const [tab, setTab] = useState<LeftTab>('files');
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pipeline = usePipeline();

  const processFileList = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList) return;
      const list = Array.from(fileList).filter((f) =>
        f.type.startsWith('image/')
      );
      const imageFiles: ImageFile[] = [];

      await Promise.all(
        list.map(
          (file) =>
            new Promise<void>((resolve) => {
              const objectUrl = URL.createObjectURL(file);
              const img = new Image();
              img.onload = () => {
                imageFiles.push({
                  id: crypto.randomUUID(),
                  name: file.name,
                  path: (file as any).webkitRelativePath || file.name,
                  size: file.size,
                  width: img.naturalWidth,
                  height: img.naturalHeight,
                  format: file.type.split('/')[1]?.toUpperCase() || 'IMG',
                  file,
                  objectUrl,
                });
                resolve();
              };
              img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                resolve();
              };
              img.src = objectUrl;
            })
        )
      );

      if (imageFiles.length) onLoadFiles(imageFiles);
    },
    [onLoadFiles]
  );

  const handleFolderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFileList(e.target.files);
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFileList(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      {/* Tabs */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={() => setTab('files')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2"
          style={{
            color: tab === 'files' ? 'var(--accent)' : 'var(--text-secondary)',
            borderColor: tab === 'files' ? 'var(--accent)' : 'transparent',
            backgroundColor:
              tab === 'files' ? 'rgba(0,184,132,0.05)' : 'transparent',
          }}
        >
          <Folder className="w-3.5 h-3.5" />
          Files
        </button>
        <button
          onClick={() => setTab('pipeline')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2"
          style={{
            color:
              tab === 'pipeline' ? 'var(--accent)' : 'var(--text-secondary)',
            borderColor: tab === 'pipeline' ? 'var(--accent)' : 'transparent',
            backgroundColor:
              tab === 'pipeline' ? 'rgba(0,184,132,0.05)' : 'transparent',
          }}
        >
          <GitBranch className="w-3.5 h-3.5" />
          Pipeline
        </button>
      </div>

      {tab === 'files' && (
        <>
          <div className="p-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 mb-2">
              <FolderOpen
                className="w-4 h-4"
                style={{ color: 'var(--text-secondary)' }}
              />
              <span
                className="text-xs uppercase tracking-wider font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                Workspace
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => folderInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--bg-panel-hover)',
                  color: 'var(--text-primary)',
                }}
              >
                <FolderOpen className="w-3.5 h-3.5" /> Folder
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--bg-panel-hover)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileImage className="w-3.5 h-3.5" /> File
              </button>
            </div>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFolderChange}
              {...({ webkitdirectory: 'true', directory: 'true' } as any)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {files.length === 0 && (
              <div
                className="flex flex-col items-center justify-center py-8 gap-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                <ImageIcon className="w-8 h-8 opacity-50" />
                <span className="text-xs">No images loaded</span>
              </div>
            )}
            {files.map((file) => {
              const isActive = activeFile === file.id;
              return (
                <button
                  key={file.id}
                  onClick={() => onSelectFile(file.id)}
                  className="w-full flex items-center gap-2.5 px-2 py-2 rounded text-left transition-colors"
                  style={{
                    backgroundColor: isActive
                      ? 'rgba(0,184,132,0.1)'
                      : 'transparent',
                    border: isActive
                      ? '1px solid var(--accent)'
                      : '1px solid transparent',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded flex-none overflow-hidden flex items-center justify-center"
                    style={{ backgroundColor: 'var(--bg-primary)' }}
                  >
                    {file.objectUrl ? (
                      <img
                        src={file.objectUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon
                        className="w-5 h-5 opacity-50"
                        style={{ color: 'var(--text-secondary)' }}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className="text-xs font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {file.name}
                    </div>
                    <div
                      className="text-[10px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {file.width}×{file.height}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {tab === 'pipeline' && (
        <PipelineStack
          pipeline={pipeline.pipeline}
          activeNodeId={pipeline.activeNodeId}
          onSelectNode={pipeline.selectNode}
          onToggleNode={pipeline.toggleNode}
          onReorderNodes={pipeline.reorderNodes}
          onAddNode={pipeline.addNode}
          onRemoveNode={pipeline.removeNode}
          onRunPipeline={pipeline.runPipeline}
          isRunning={pipeline.isRunning}
          progress={pipeline.progress}
        />
      )}
    </div>
  );
}
