import * as cv from '@techstark/opencv-js';
import { registerStep, type StepFunction } from './';

const process: StepFunction = (image, ...args) => {
  const x = Number(args[0] ?? 0);
  const y = Number(args[1] ?? 0);
  const width = Number(args[2] ?? 0);
  const height = Number(args[3] ?? 0);

  const imgWidth = image.cols;
  const imgHeight = image.rows;

  let w = width === 0 ? imgWidth - x : width;
  let h = height === 0 ? imgHeight - y : height;

  const x0 = Math.max(0, Math.min(x, imgWidth));
  const y0 = Math.max(0, Math.min(y, imgHeight));
  w = Math.max(0, Math.min(w, imgWidth - x0));
  h = Math.max(0, Math.min(h, imgHeight - y0));

  if (w === 0 || h === 0) {
    return new cv.Mat(0, 0, image.type());
  }

  const rect = new cv.Rect(x0, y0, w, h);
  const roi = image.roi(rect);
  const dst = roi.clone();
  roi.delete();
  return dst;
};

registerStep(
  'crop',
  'Crops image to specified region',
  '✂️',
  'image_processing',
  [
    { name: 'x', type: 'number', default: 0, min: 0, description: 'X offset' },
    { name: 'y', type: 'number', default: 0, min: 0, description: 'Y offset' },
    { name: 'width', type: 'number', default: 0, min: 0, description: 'Width (0 = full)' },
    { name: 'height', type: 'number', default: 0, min: 0, description: 'Height (0 = full)' },
  ],
  process
);
