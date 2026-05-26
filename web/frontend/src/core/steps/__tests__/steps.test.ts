import { getStep, listSteps, initializeSteps } from '../';

initializeSteps();

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function test(name: string, fn: () => void): void {
  try {
    fn();
    // eslint-disable-next-line no-console
    console.log(`PASS: ${name}`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`FAIL: ${name} — ${err instanceof Error ? err.message : String(err)}`);
    throw err;
  }
}

test('all expected steps are registered', () => {
  const steps = listSteps();
  assert(steps.includes('grayscale'), 'grayscale');
  assert(steps.includes('clahe'), 'clahe');
  assert(steps.includes('crop'), 'crop');
  assert(steps.includes('saturation'), 'saturation');
});

test('grayscale metadata is correct', () => {
  const step = getStep('grayscale');
  assert(step !== undefined, 'step exists');
  assert(step!.name === 'grayscale', 'name');
  assert(step!.description === 'Converts color image to grayscale', 'description');
  assert(step!.parameters.length === 0, 'no params');
});

test('clahe metadata is correct', () => {
  const step = getStep('clahe');
  assert(step !== undefined, 'step exists');
  assert(step!.parameters.length === 2, 'two params');
  assert(step!.parameters[0].name === 'clip_limit', 'clip_limit');
  assert(step!.parameters[1].name === 'block_size', 'block_size');
});

test('crop metadata is correct', () => {
  const step = getStep('crop');
  assert(step !== undefined, 'step exists');
  assert(step!.parameters.length === 4, 'four params');
});

test('saturation metadata is correct', () => {
  const step = getStep('saturation');
  assert(step !== undefined, 'step exists');
  assert(step!.parameters.length === 1, 'one param');
  assert(step!.parameters[0].name === 'saturation', 'saturation');
});
