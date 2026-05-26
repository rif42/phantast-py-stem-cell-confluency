import * as cv from '@techstark/opencv-js';
import { registerStep, type StepFunction } from './';

const process: StepFunction = (image) => {
  const channels = image.channels();
  if (channels === 1) {
    return image;
  }
  if (channels === 3) {
    const dst = new cv.Mat();
    cv.cvtColor(image, dst, cv.COLOR_BGR2GRAY);
    return dst;
  }
  if (channels === 4) {
    const dst = new cv.Mat();
    cv.cvtColor(image, dst, cv.COLOR_BGRA2GRAY);
    return dst;
  }
  return image.clone();
};

registerStep(
  'grayscale',
  'Converts color image to grayscale',
  '🔲',
  'image_processing',
  [],
  process
);
