import type { StepParameter } from '../../types/index.ts';

export type StepFunction = (image: any, ...args: unknown[]) => any;

export interface StepDefinition {
  name: string;
  description: string;
  icon: string;
  category: string;
  parameters: StepParameter[];
  fn: StepFunction;
}

const registry = new Map<string, StepDefinition>();

export function registerStep(
  name: string,
  description: string,
  icon: string,
  category: string,
  parameters: StepParameter[],
  fn: StepFunction
): void {
  registry.set(name, { name, description, icon, category, parameters, fn });
}

export function getStep(name: string): StepDefinition | undefined {
  return registry.get(name);
}

export function listSteps(): string[] {
  return Array.from(registry.keys());
}

export function initializeSteps(): void {
  // Modules self-register via side effects when imported
  void import('./grayscale');
  void import('./clahe');
  void import('./crop');
  void import('./saturation');
  void import('./phantast');
}
