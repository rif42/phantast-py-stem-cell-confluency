declare const cv: any;

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import type { PipelineNode } from '../types';
import { PipelineEngine, matToDataUrl } from '../core/PipelineEngine';
import { getStep, initializeSteps } from '../core/steps';
import type { ImageFile } from '../types/ui';
import { db } from '../db';

const DEFAULT_PIPELINE: PipelineNode[] = [
  {
    id: '1',
    type: 'grayscale',
    name: 'Grayscale',
    description: 'Convert to grayscale',
    icon: '🔲',
    status: 'idle',
    enabled: true,
    parameters: {},
  },
  {
    id: '2',
    type: 'phantast',
    name: 'PHANTAST',
    description: 'Detect stem cell confluency',
    icon: '🔬',
    status: 'idle',
    enabled: true,
    parameters: {
      sigma: 8.0,
      epsilon: 0.05,
      contrast_stretch: true,
      contrast_saturation: 0.5,
      halo_removal: true,
      min_fill_area: 100,
      remove_small_objects: true,
      min_object_area: 100,
      max_removal_ratio: 0.3,
    },
  },
];

function loadImageToMat(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get 2D context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, img.width, img.height);
      const mat = cv.matFromImageData(imageData);
      resolve(mat);
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
}

export interface PipelineProgress {
  stepName: string;
  progress: number;
}

export interface PipelineResult {
  processedUrl: string;
  maskUrl: string | null;
  metadata: Record<string, unknown>;
}

export interface PipelineContextType {
  pipeline: PipelineNode[];
  activeNodeId: string | null;
  isRunning: boolean;
  progress: PipelineProgress | null;
  confluency: number | null;
  setPipeline: (nodes: PipelineNode[]) => void;
  selectNode: (id: string | null) => void;
  toggleNode: (id: string) => void;
  updateNodeParams: (id: string, params: Record<string, unknown>) => void;
  addNode: (type: string) => void;
  removeNode: (id: string) => void;
  reorderNodes: (nodes: PipelineNode[]) => void;
  runPipeline: () => Promise<void>;
}

const PipelineContext = createContext<PipelineContextType | null>(null);

export function usePipeline() {
  const ctx = useContext(PipelineContext);
  if (!ctx) throw new Error('usePipeline must be used within PipelineProvider');
  return ctx;
}

interface PipelineProviderProps {
  activeFile: ImageFile | null;
  children: React.ReactNode;
  onResult?: (result: PipelineResult) => void;
}

export function PipelineProvider({
  activeFile,
  children,
  onResult,
}: PipelineProviderProps) {
  const [pipeline, setPipeline] = useState<PipelineNode[]>(DEFAULT_PIPELINE);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [confluency, setConfluency] = useState<number | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    initializeSteps();

    db.presets
      .get('default')
      .then((preset) => {
        if (preset && preset.nodes.length > 0) {
          setPipeline(preset.nodes);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    db.presets
      .put({
        id: 'default',
        name: 'Default',
        nodes: pipeline,
        createdAt: new Date(),
      })
      .catch(() => {});
  }, [pipeline]);

  const selectNode = useCallback((id: string | null) => {
    setActiveNodeId(id);
  }, []);

  const toggleNode = useCallback((id: string) => {
    setPipeline((prev) =>
      prev.map((n) => (n.id === id ? { ...n, enabled: !n.enabled } : n))
    );
  }, []);

  const updateNodeParams = useCallback(
    (id: string, params: Record<string, unknown>) => {
      setPipeline((prev) =>
        prev.map((n) => (n.id === id ? { ...n, parameters: params } : n))
      );
    },
    []
  );

  const addNode = useCallback((type: string) => {
    const step = getStep(type);
    if (!step) return;
    const newNode: PipelineNode = {
      id: crypto.randomUUID(),
      type,
      name: step.name,
      description: step.description,
      icon: step.icon,
      status: 'idle',
      enabled: true,
      parameters: Object.fromEntries(
        step.parameters.map((p) => [p.name, p.default])
      ),
    };
    setPipeline((prev) => [...prev, newNode]);
  }, []);

  const removeNode = useCallback((id: string) => {
    setPipeline((prev) => prev.filter((n) => n.id !== id));
    setActiveNodeId((prev) => (prev === id ? null : prev));
  }, []);

  const reorderNodes = useCallback((nodes: PipelineNode[]) => {
    setPipeline(nodes);
  }, []);

  const runPipeline = useCallback(async () => {
    if (!activeFile) return;
    setIsRunning(true);
    setProgress(null);
    setConfluency(null);

    let img: any;
    try {
      img = await loadImageToMat(activeFile.objectUrl);

      const engine = new PipelineEngine({
        onProgress: (p) =>
          setProgress({ stepName: p.stepName, progress: p.progress }),
        onFinished: (result) => {
          const processedUrl = matToDataUrl(result.image);
          onResult?.({
            processedUrl,
            maskUrl: result.maskDataUrl || null,
            metadata: result.metadata,
          });
          if (result.metadata.confluency != null) {
            setConfluency(Number(result.metadata.confluency));
          }
          result.image.delete();
          if (img) img.delete();
          setIsRunning(false);
          setProgress(null);
        },
        onError: (err) => {
          console.error('Pipeline error:', err);
          if (img) img.delete();
          setIsRunning(false);
          setProgress(null);
        },
      });

      engine.processPipeline(img, activeFile.name, pipeline);
    } catch (err) {
      console.error('Pipeline error:', err);
      if (img) img.delete();
      setIsRunning(false);
      setProgress(null);
    }
  }, [activeFile, pipeline, onResult]);

  return (
    <PipelineContext.Provider
      value={{
        pipeline,
        activeNodeId,
        isRunning,
        progress,
        confluency,
        setPipeline,
        selectNode,
        toggleNode,
        updateNodeParams,
        addNode,
        removeNode,
        reorderNodes,
        runPipeline,
      }}
    >
      {children}
    </PipelineContext.Provider>
  );
}
