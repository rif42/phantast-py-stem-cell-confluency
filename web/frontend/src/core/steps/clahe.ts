import * as cv from '@techstark/opencv-js';
import { registerStep, type StepFunction } from './';

const process: StepFunction = (image, ...args) => {
  const clipLimit = Number(args[0] ?? 2.0);
  const blockSize = Number(args[1] ?? 8);

  const created: any[] = [];
  let gray: any;

  const channels = image.channels();
  if (channels === 1) {
    gray = image;
  } else if (channels === 3) {
    gray = new cv.Mat();
    created.push(gray);
    cv.cvtColor(image, gray, cv.COLOR_BGR2GRAY);
  } else if (channels === 4) {
    gray = new cv.Mat();
    created.push(gray);
    cv.cvtColor(image, gray, cv.COLOR_BGRA2GRAY);
  } else {
    gray = image;
  }

  const is8u = gray.type() === cv.CV_8UC1;
  let normalized: any;
  if (!is8u) {
    normalized = new cv.Mat();
    created.push(normalized);
    cv.normalize(gray, normalized, 0, 255, cv.NORM_MINMAX, cv.CV_8U);
  } else {
    normalized = gray;
  }

  const clahe = cv.createCLAHE(clipLimit, new cv.Size(blockSize, blockSize));
  const dst = new cv.Mat();
  clahe.apply(normalized, dst);
  clahe.delete();

  for (const m of created) {
    m.delete();
  }

  return dst;
};

registerStep(
  'clahe',
  'Applies CLAHE (adaptive histogram equalization)',
  '📊',
  'image_processing',
  [
    {
      name: 'clip_limit',
      type: 'number',
      default: 2.0,
      min: 0.1,
      max: 10.0,
      step: 0.1,
      description: 'Clip limit',
    },
    {
      name: 'block_size',
      type: 'number',
      default: 8,
      min: 2,
      max: 32,
      step: 1,
      description: 'Tile grid size',
    },
  ],
  process
);
