declare const cv: any;

import {
  createContext,
  useContext,
  useState,
  useCallback,
} from 'react';
import type { PipelineNode } from '../types';
import { PipelineEngine, matToDataUrl } from '../core/PipelineEngine';
import { loadImageToMat } from '../utils/imageLoader';
import type { ImageFile } from '../types/ui';
import { db } from '../db';

export interface BatchResult {
  imageId: string;
  imageName: string;
  confluency: number;
  processedUrl: string;
  maskUrl: string | null;
  metadata: Record<string, unknown>;
}

export interface BatchJob {
  id: string;
  name: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  totalImages: number;
  processedImages: number;
  currentImage: string | null;
  results: BatchResult[];
  error: string | null;
  createdAt: Date;
}

export interface BatchContextType {
  jobs: BatchJob[];
  currentJob: BatchJob | null;
  isRunning: boolean;
  startBatch: (files: ImageFile[], pipeline: PipelineNode[]) => Promise<void>;
  clearJobs: () => void;
  deleteJob: (id: string) => void;
}

const BatchContext = createContext<BatchContextType | null>(null);

export function useBatch() {
  const ctx = useContext(BatchContext);
  if (!ctx) throw new Error('useBatch must be used within BatchProvider');
  return ctx;
}

export function BatchProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [currentJob, setCurrentJob] = useState<BatchJob | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const startBatch = useCallback(async (files: ImageFile[], pipeline: PipelineNode[]) => {
    const job: BatchJob = {
      id: crypto.randomUUID(),
      name: `Batch ${new Date().toLocaleString()}`,
      status: 'running',
      totalImages: files.length,
      processedImages: 0,
      currentImage: null,
      results: [],
      error: null,
      createdAt: new Date(),
    };

    setCurrentJob(job);
    setIsRunning(true);

    for (const file of files) {
      job.currentImage = file.name;
      setCurrentJob({ ...job });

      let img: any;
      try {
        img = await loadImageToMat(file.objectUrl);

        const engine = new PipelineEngine();
        const result = engine.processPipeline(img, file.name, pipeline);
        const processedUrl = matToDataUrl(result.image);

        const batchResult: BatchResult = {
          imageId: file.id,
          imageName: file.name,
          confluency: Number(result.metadata.confluency) || 0,
          processedUrl,
          maskUrl: result.maskDataUrl || null,
          metadata: result.metadata,
        };

        job.results.push(batchResult);
        job.processedImages++;
        setCurrentJob({ ...job });

        await db.results.add({
          id: crypto.randomUUID(),
          imageName: file.name,
          confluency: batchResult.confluency,
          metadata: result.metadata,
          createdAt: new Date(),
        });

        result.image.delete();
        img.delete();
      } catch (err) {
        console.error(`Failed to process ${file.name}:`, err);
        job.error = String(err);
        setCurrentJob({ ...job });
      }
    }

    job.status = 'completed';
    setIsRunning(false);
    setJobs((prev) => [...prev, job]);
    setCurrentJob(null);
  }, []);

  const clearJobs = useCallback(() => {
    setJobs([]);
    setCurrentJob(null);
  }, []);

  const deleteJob = useCallback((id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  }, []);

  return (
    <BatchContext.Provider
      value={{
        jobs,
        currentJob,
        isRunning,
        startBatch,
        clearJobs,
        deleteJob,
      }}
    >
      {children}
    </BatchContext.Provider>
  );
}
