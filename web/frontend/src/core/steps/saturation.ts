import * as cv from '@techstark/opencv-js';
import { registerStep, type StepFunction } from './';

const process: StepFunction = (image, ...args) => {
  const saturation = Number(args[0] ?? 100);
  const channels = image.channels();

  if (channels === 1) {
    return image;
  }

  if (channels === 4) {
    const planes = new cv.MatVector();
    cv.split(image, planes);
    const b = planes.get(0);
    const g = planes.get(1);
    const r = planes.get(2);
    const a = planes.get(3);

    const bgrVec = new cv.MatVector();
    bgrVec.push_back(b);
    bgrVec.push_back(g);
    bgrVec.push_back(r);
    const bgrMat = new cv.Mat();
    cv.merge(bgrVec, bgrMat);
    b.delete();
    g.delete();
    r.delete();
    bgrVec.delete();
    planes.delete();

    const hsv = new cv.Mat();
    cv.cvtColor(bgrMat, hsv, cv.COLOR_BGR2HSV);
    bgrMat.delete();

    const data = hsv.data;
    const factor = saturation / 100.0;
    for (let i = 1; i < data.length; i += 3) {
      data[i] = Math.min(255, Math.max(0, Math.round(data[i] * factor)));
    }

    const bgrResult = new cv.Mat();
    cv.cvtColor(hsv, bgrResult, cv.COLOR_HSV2BGR);
    hsv.delete();

    const resultPlanes = new cv.MatVector();
    cv.split(bgrResult, resultPlanes);
    bgrResult.delete();
    resultPlanes.push_back(a);
    const result = new cv.Mat();
    cv.merge(resultPlanes, result);
    resultPlanes.delete();
    a.delete();

    return result;
  }

  if (channels === 3) {
    const hsv = new cv.Mat();
    cv.cvtColor(image, hsv, cv.COLOR_BGR2HSV);

    const data = hsv.data;
    const factor = saturation / 100.0;
    for (let i = 1; i < data.length; i += 3) {
      data[i] = Math.min(255, Math.max(0, Math.round(data[i] * factor)));
    }

    const result = new cv.Mat();
    cv.cvtColor(hsv, result, cv.COLOR_HSV2BGR);
    hsv.delete();
    return result;
  }

  return image.clone();
};

registerStep(
  'saturation',
  'Adjusts image saturation',
  '🎨',
  'image_processing',
  [
    {
      name: 'saturation',
      type: 'number',
      default: 100,
      min: 0,
      max: 200,
      step: 1,
      description: 'Saturation percentage',
    },
  ],
  process
);
