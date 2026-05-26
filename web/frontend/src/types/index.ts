export type ParameterType = 'number' | 'boolean' | 'string' | 'select' | 'range';

export interface StepParameter {
  name: string;
  type: ParameterType;
  default: unknown;
  min?: number;
  max?: number;
  step?: number;
  description?: string;
  options?: string[];
}

export interface StepMetadata {
  name: string;
  description: string;
  icon: string;
  parameters: StepParameter[];
  category: string;
}

export type NodeStatus = 'idle' | 'running' | 'success' | 'error';

export interface PipelineNode {
  id: string;
  type: string;
  name: string;
  description: string;
  icon: string;
  status: NodeStatus;
  enabled: boolean;
  parameters: Record<string, unknown>;
}

export interface Pipeline {
  id: string;
  name: string;
  nodes: PipelineNode[];
}

export interface ProcessingResult {
  imageId: string;
  confluency: number;
  maskDataUrl: string;
  metadata: Record<string, unknown>;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  defaultPipelineId?: string;
  autoSave: boolean;
}
