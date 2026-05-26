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

export function clearRegistry(): void {
  registry.clear();
}

// Dynamic imports avoid circular dependency TDZ issues
export async function initializeSteps(): Promise<void> {
  await import('./grayscale');
  await import('./clahe');
  await import('./crop');
  await import('./saturation');
  await import('./phantast');
}
