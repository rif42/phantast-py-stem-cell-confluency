import {
  Maximize,
  Ruler,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  Move,
} from 'lucide-react';
import type { ImageFile } from '../../types/ui';
import ImageCanvas from '../canvas/ImageCanvas';

interface CenterAreaProps {
  image: ImageFile | null;
  processedImageUrl?: string | null;
  maskUrl?: string | null;
  showMask: boolean;
  onToggleMask: () => void;
  viewMode: 'original' | 'processed';
  onViewModeChange: (mode: 'original' | 'processed') => void;
  activeTool: 'pan' | 'ruler';
  onToolChange: (tool: 'pan' | 'ruler') => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
}

export function CenterArea({
  image,
  processedImageUrl,
  maskUrl,
  showMask,
  onToggleMask,
  viewMode,
  onViewModeChange,
  activeTool,
  onToolChange,
  zoom,
  onZoomChange,
}: CenterAreaProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        <div
          className="w-full h-full rounded-lg border flex items-center justify-center overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border)',
          }}
        >
          {image ? (
            <ImageCanvas
              imageUrl={image.objectUrl}
              processedUrl={processedImageUrl ?? null}
              maskUrl={maskUrl ?? null}
              viewMode={viewMode}
              showMask={showMask}
              activeTool={activeTool}
              zoom={zoom}
              onZoomChange={onZoomChange}
              className="w-full h-full"
            />
          ) : (
            <div
              className="flex flex-col items-center gap-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Maximize className="w-8 h-8 opacity-50" />
              <span className="text-sm">Open an image to begin</span>
            </div>
          )}
        </div>
      </div>

      <div
        className="flex-none h-10 flex items-center justify-between px-4 border-t"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewModeChange('original')}
            className="px-2 py-1 rounded text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                viewMode === 'original' ? 'var(--accent)' : 'var(--bg-panel-hover)',
              color: viewMode === 'original' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            Original
          </button>
          <button
            onClick={() => onViewModeChange('processed')}
            className="px-2 py-1 rounded text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                viewMode === 'processed'
                  ? 'var(--accent)'
                  : 'var(--bg-panel-hover)',
              color: viewMode === 'processed' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            Processed
          </button>
          <div
            className="w-px h-4 mx-1"
            style={{ backgroundColor: 'var(--border)' }}
          />
          <button
            onClick={onToggleMask}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors"
            style={{
              backgroundColor: showMask
                ? 'rgba(0,184,132,0.15)'
                : 'var(--bg-panel-hover)',
              color: showMask ? 'var(--accent)' : 'var(--text-secondary)',
              border: showMask
                ? '1px solid var(--accent)'
                : '1px solid transparent',
            }}
          >
            {showMask ? (
              <Eye className="w-3 h-3" />
            ) : (
              <EyeOff className="w-3 h-3" />
            )}
            Mask
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onToolChange('pan')}
            className="p-1.5 rounded transition-colors"
            style={{
              backgroundColor:
                activeTool === 'pan' ? 'var(--bg-panel-hover)' : 'transparent',
              color:
                activeTool === 'pan'
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
            }}
            title="Pan"
          >
            <Move className="w-4 h-4" />
          </button>
          <button
            onClick={() => onToolChange('ruler')}
            className="p-1.5 rounded transition-colors"
            style={{
              backgroundColor:
                activeTool === 'ruler'
                  ? 'var(--bg-panel-hover)'
                  : 'transparent',
              color:
                activeTool === 'ruler'
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
            }}
            title="Ruler"
          >
            <Ruler className="w-4 h-4" />
          </button>
          <div
            className="w-px h-4 mx-1"
            style={{ backgroundColor: 'var(--border)' }}
          />
          <button
            onClick={() => onZoomChange(Math.max(0.1, zoom - 0.1))}
            className="p-1 rounded hover:bg-[var(--bg-panel-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span
            className="text-xs w-12 text-center tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => onZoomChange(Math.min(5, zoom + 0.1))}
            className="p-1 rounded hover:bg-[var(--bg-panel-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
