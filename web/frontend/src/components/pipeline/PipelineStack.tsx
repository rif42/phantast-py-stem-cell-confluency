import { useState } from 'react';
import {
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Play,
  GripVertical,
} from 'lucide-react';
import type { PipelineNode } from '../../types';

interface PipelineStackProps {
  pipeline: PipelineNode[];
  activeNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  onToggleNode: (id: string) => void;
  onReorderNodes: (nodes: PipelineNode[]) => void;
  onAddNode: (type: string) => void;
  onRemoveNode: (id: string) => void;
  onRunPipeline: () => void;
  isRunning: boolean;
  progress: { stepName: string; progress: number } | null;
}

const AVAILABLE_STEPS = [
  { type: 'grayscale', name: 'Grayscale', icon: '🔲' },
  { type: 'clahe', name: 'CLAHE', icon: '⚙️' },
  { type: 'crop', name: 'Crop', icon: '✂️' },
  { type: 'saturation', name: 'Saturation', icon: '🎨' },
  { type: 'phantast', name: 'PHANTAST', icon: '🔬' },
];

function statusColor(status: string): string {
  switch (status) {
    case 'running':
      return '#F59E0B';
    case 'success':
      return '#00B884';
    case 'error':
      return '#EF4444';
    default:
      return '#6B7280';
  }
}

export function PipelineStack({
  pipeline,
  activeNodeId,
  onSelectNode,
  onToggleNode,
  onReorderNodes,
  onAddNode,
  onRemoveNode,
  onRunPipeline,
  isRunning,
  progress,
}: PipelineStackProps) {
  const [showAddMenu, setShowAddMenu] = useState(false);

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const next = [...pipeline];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onReorderNodes(next);
  };

  const handleMoveDown = (index: number) => {
    if (index === pipeline.length - 1) return;
    const next = [...pipeline];
    [next[index], next[index + 1]] = [next[index + 1], next[index]];
    onReorderNodes(next);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Run button */}
      <div className="p-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={onRunPipeline}
          disabled={isRunning || pipeline.length === 0}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
        >
          <Play className="w-3.5 h-3.5" />
          {isRunning ? 'Running...' : 'Run Pipeline'}
        </button>

        {isRunning && progress && (
          <div className="mt-2">
            <div
              className="flex justify-between text-[10px] mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span className="capitalize">{progress.stepName}</span>
              <span>{progress.progress}%</span>
            </div>
            <div
              className="w-full h-1 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-panel-hover)' }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${progress.progress}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Node list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {pipeline.map((node, index) => {
          const isActive = activeNodeId === node.id;
          return (
            <div
              key={node.id}
              onClick={() => onSelectNode(node.id)}
              className="group relative flex items-center gap-2 px-2 py-2.5 rounded cursor-pointer transition-colors"
              style={{
                backgroundColor: isActive
                  ? 'rgba(0,184,132,0.08)'
                  : 'transparent',
                border: '1px solid',
                borderColor: isActive ? 'var(--accent)' : 'transparent',
                borderLeftWidth: '3px',
                borderLeftColor: isActive ? 'var(--accent)' : 'transparent',
              }}
            >
              {/* Drag handle / reorder */}
              <div className="flex flex-col gap-0.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMoveUp(index);
                  }}
                  disabled={index === 0}
                  className="p-0.5 rounded hover:bg-[var(--bg-panel-hover)] disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMoveDown(index);
                  }}
                  disabled={index === pipeline.length - 1}
                  className="p-0.5 rounded hover:bg-[var(--bg-panel-hover)] disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              {/* Icon */}
              <span className="text-base flex-none">{node.icon}</span>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div
                  className="text-xs font-medium truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {node.name}
                </div>
                <div
                  className="text-[10px] truncate"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {node.description}
                </div>
              </div>

              {/* Status dot */}
              <div
                className="w-2 h-2 rounded-full flex-none"
                style={{ backgroundColor: statusColor(node.status) }}
                title={node.status}
              />

              {/* Toggle switch */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleNode(node.id);
                }}
                className="flex-none relative w-10 h-5 rounded-full transition-colors"
                style={{
                  backgroundColor: node.enabled ? 'var(--accent)' : '#4B5563',
                }}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                  style={{ left: node.enabled ? '20px' : '2px' }}
                />
              </button>

              {/* Remove */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveNode(node.id);
                }}
                className="p-1 rounded hover:bg-[var(--bg-panel-hover)] opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}

        {pipeline.length === 0 && (
          <div
            className="flex flex-col items-center justify-center py-8 gap-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            <GripVertical className="w-8 h-8 opacity-50" />
            <span className="text-xs">No pipeline steps</span>
          </div>
        )}
      </div>

      {/* Add step */}
      <div className="p-2 border-t" style={{ borderColor: 'var(--border)' }}>
        {showAddMenu ? (
          <div className="space-y-1">
            {AVAILABLE_STEPS.map((step) => (
              <button
                key={step.type}
                onClick={() => {
                  onAddNode(step.type);
                  setShowAddMenu(false);
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors hover:bg-[var(--bg-panel-hover)]"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="flex-none">{step.icon}</span>
                {step.name}
              </button>
            ))}
            <button
              onClick={() => setShowAddMenu(false)}
              className="w-full text-center text-[10px] py-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowAddMenu(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--bg-panel-hover)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Step
          </button>
        )}
      </div>
    </div>
  );
}
