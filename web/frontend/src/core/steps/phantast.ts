declare const cv: any;

import type { StepParameter } from '../../types/index.ts';
import { registerStep, type StepFunction } from './';

const PARAMETERS: StepParameter[] = [
  { name: 'sigma', type: 'number', default: 8.0, min: 1.0, max: 20.0, step: 0.1, description: 'Scale for local contrast filtering.' },
  { name: 'epsilon', type: 'number', default: 0.05, min: 0.01, max: 0.5, step: 0.01, description: 'Sensitivity threshold for local contrast.' },
  { name: 'contrast_stretch', type: 'boolean', default: true, description: 'Enable contrast stretching before segmentation.' },
  { name: 'contrast_saturation', type: 'number', default: 0.5, min: 0.0, max: 10.0, step: 0.1, description: 'Saturation percentage used during contrast stretching.' },
  { name: 'halo_removal', type: 'boolean', default: true, description: 'Enable PHANTAST halo removal refinement.' },
  { name: 'min_fill_area', type: 'number', default: 100, min: 0, max: 1000, step: 1, description: 'Maximum hole area to fill during halo removal.' },
  { name: 'remove_small_objects', type: 'boolean', default: true, description: 'Enable small object removal in final mask.' },
  { name: 'min_object_area', type: 'number', default: 100, min: 0, max: 1000, step: 1, description: 'Minimum connected-component area to keep.' },
  { name: 'max_removal_ratio', type: 'number', default: 0.3, min: 0.0, max: 1.0, step: 0.01, description: 'Maximum shrink ratio during halo removal.' },
];

function calculatePercentile(data: Float64Array, percentile: number): number {
  const sorted = new Float64Array(data);
  sorted.sort();
  const index = Math.floor((percentile / 100) * sorted.length);
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

function gaussianFilterSeparable(image: any, sigma: number): any {
  const kernelRadius = Math.ceil(2.9786 * sigma);
  const ksize = new cv.Size(2 * kernelRadius + 1, 2 * kernelRadius + 1);
  const dst = new cv.Mat();
  cv.GaussianBlur(image, dst, ksize, sigma, sigma, cv.BORDER_REPLICATE);
  return dst;
}

function contrastStretching(image: any, saturationPercentage: number): any {
  if (saturationPercentage === 0) {
    return image;
  }
  let work: any;
  let deleteWork = false;
  if (image.type() !== cv.CV_64FC1) {
    work = new cv.Mat();
    image.convertTo(work, cv.CV_64F);
    deleteWork = true;
    const { maxVal } = cv.minMaxLoc(image);
    if (maxVal > 1) {
      const arr = new Float64Array(work.data64F.buffer, work.data64F.byteOffset, work.rows * work.cols);
      for (let i = 0; i < arr.length; i++) {
        arr[i] /= 255.0;
      }
    }
  } else {
    work = image;
  }
  const data = new Float64Array(work.data64F.buffer, work.data64F.byteOffset, work.rows * work.cols);
  const lowPercentile = saturationPercentage / 2.0;
  const highPercentile = 100.0 - lowPercentile;
  const pLow = calculatePercentile(data, lowPercentile);
  const pHigh = calculatePercentile(data, highPercentile);
  const scale = 1.0 / (pHigh - pLow + 1e-8);
  const outData = new Float64Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const v = (data[i] - pLow) * scale;
    outData[i] = v < 0 ? 0 : (v > 1 ? 1 : v);
  }
  const dst = cv.matFromArray(work.rows, work.cols, cv.CV_64FC1, outData);
  if (deleteWork) {
    work.delete();
  }
  return dst;
}

function localContrastCv(image: any, sigma: number, epsilon: number): any {
  let work: any;
  let deleteWork = false;
  if (image.type() !== cv.CV_64FC1) {
    work = new cv.Mat();
    image.convertTo(work, cv.CV_64F);
    deleteWork = true;
    const { maxVal } = cv.minMaxLoc(image);
    if (maxVal > 1) {
      const arr = new Float64Array(work.data64F.buffer, work.data64F.byteOffset, work.rows * work.cols);
      for (let i = 0; i < arr.length; i++) {
        arr[i] /= 255.0;
      }
    }
  } else {
    work = image;
  }

  const mean = gaussianFilterSeparable(work, sigma);

  const imageSq = new cv.Mat();
  cv.multiply(work, work, imageSq, 1, cv.CV_64F);

  const meanSq = gaussianFilterSeparable(imageSq, sigma);

  const meanMulMean = new cv.Mat();
  cv.multiply(mean, mean, meanMulMean, 1, cv.CV_64F);

  const variance = new cv.Mat();
  cv.subtract(meanSq, meanMulMean, variance);

  const zeroMat = cv.Mat.zeros(variance.rows, variance.cols, cv.CV_64FC1);
  cv.max(variance, zeroMat, variance);
  zeroMat.delete();

  const stdDev = new cv.Mat();
  cv.sqrt(variance, stdDev);

  const denominator = new cv.Mat();
  mean.convertTo(denominator, -1, 1, 1e-8);

  const cvMap = new cv.Mat();
  cv.divide(stdDev, denominator, cvMap);

  const mask = new cv.Mat();
  cv.compare(cvMap, epsilon, mask, cv.CMP_GT);

  mean.delete();
  imageSq.delete();
  meanSq.delete();
  meanMulMean.delete();
  variance.delete();
  stdDev.delete();
  denominator.delete();
  cvMap.delete();
  if (deleteWork) {
    work.delete();
  }

  return mask;
}

function removeSmallObjectsMask(image: any, thresholdArea: number): any {
  const labels = new cv.Mat();
  const stats = new cv.Mat();
  const centroids = new cv.Mat();
  const numLabels = cv.connectedComponentsWithStats(image, labels, stats, centroids, 8, cv.CV_32S);
  const statsData = new Int32Array(stats.data32S.buffer, stats.data32S.byteOffset, stats.rows * stats.cols);
  const keep = new Uint8Array(numLabels);
  for (let i = 1; i < numLabels; i++) {
    keep[i] = statsData[i * 5 + 4] > thresholdArea ? 1 : 0;
  }
  const dst = cv.Mat.zeros(image.rows, image.cols, cv.CV_8UC1);
  const labelData = new Int32Array(labels.data32S.buffer, labels.data32S.byteOffset, labels.rows * labels.cols);
  const dstData = new Uint8Array(dst.data);
  for (let i = 0; i < labelData.length; i++) {
    if (keep[labelData[i]]) {
      dstData[i] = 255;
    }
  }
  labels.delete();
  stats.delete();
  centroids.delete();
  return dst;
}

function removeHoles(image: any, maxArea: number): any {
  const inv = new cv.Mat();
  cv.bitwise_not(image, inv);
  const labels = new cv.Mat();
  const stats = new cv.Mat();
  const centroids = new cv.Mat();
  const numLabels = cv.connectedComponentsWithStats(inv, labels, stats, centroids, 8, cv.CV_32S);
  const statsData = new Int32Array(stats.data32S.buffer, stats.data32S.byteOffset, stats.rows * stats.cols);
  const labelData = new Int32Array(labels.data32S.buffer, labels.data32S.byteOffset, labels.rows * labels.cols);
  const dst = new cv.Mat();
  image.copyTo(dst);
  const dstData = new Uint8Array(dst.data);
  const outerBgLabel = labelData[0];
  for (let i = 1; i < numLabels; i++) {
    if (i === outerBgLabel) continue;
    const area = statsData[i * 5 + 4];
    if (area <= maxArea) {
      for (let j = 0; j < labelData.length; j++) {
        if (labelData[j] === i) {
          dstData[j] = 255;
        }
      }
    }
  }
  inv.delete();
  labels.delete();
  stats.delete();
  centroids.delete();
  return dst;
}

function kirschEdgeDetection(image: any): [any, any] {
  const kernels = [
    [-3, -3, 5, -3, 0, 5, -3, -3, 5],
    [-3, 5, 5, -3, 0, 5, -3, -3, -3],
    [5, 5, 5, -3, 0, -3, -3, -3, -3],
    [5, 5, -3, 5, 0, -3, -3, -3, -3],
    [5, -3, -3, 5, 0, -3, 5, -3, -3],
    [-3, -3, -3, 5, 0, -3, 5, 5, -3],
    [-3, -3, -3, -3, 0, -3, 5, 5, 5],
    [-3, -3, -3, -3, 0, 5, -3, 5, 5],
  ];
  const responses: any[] = [];
  for (const k of kernels) {
    const kernel = cv.matFromArray(3, 3, cv.CV_32FC1, k);
    const dst = new cv.Mat();
    cv.filter2D(image, dst, cv.CV_32F, kernel);
    responses.push(dst);
    kernel.delete();
  }
  const rows = image.rows;
  const cols = image.cols;
  const size = rows * cols;
  const intensityData = new Float32Array(size);
  const directionData = new Uint8Array(size);
  const r0 = new Float32Array(responses[0].data32F.buffer, responses[0].data32F.byteOffset, size);
  for (let i = 0; i < size; i++) {
    intensityData[i] = r0[i];
    directionData[i] = 1;
  }
  for (let k = 1; k < 8; k++) {
    const rk = new Float32Array(responses[k].data32F.buffer, responses[k].data32F.byteOffset, size);
    for (let i = 0; i < size; i++) {
      if (rk[i] > intensityData[i]) {
        intensityData[i] = rk[i];
        directionData[i] = k + 1;
      }
    }
  }
  const intensityMat = cv.matFromArray(rows, cols, cv.CV_32FC1, intensityData);
  const directionMat = cv.matFromArray(rows, cols, cv.CV_8UC1, directionData);
  for (const r of responses) {
    r.delete();
  }
  return [intensityMat, directionMat];
}

interface ShrinkResult {
  considered: Uint8Array;
  toAddX: Int32Array;
  toAddY: Int32Array;
  toRemoveX: Int32Array;
  toRemoveY: Int32Array;
}

function shrinkRegion(
  pixelsX: Int32Array,
  pixelsY: Int32Array,
  gradientDirectionMap: Uint8Array,
  projectionCones: Int32Array[],
  considered: Uint8Array,
  directionOffsetsX: Int32Array,
  directionOffsetsY: Int32Array,
  binaryImage: Uint8Array,
  rows: number,
  cols: number
): ShrinkResult {
  const toAddX: number[] = [];
  const toAddY: number[] = [];
  const toRemoveX: number[] = [];
  const toRemoveY: number[] = [];
  const newConsidered = new Uint8Array(considered);
  const len = pixelsX.length;
  for (let idx = 0; idx < len; idx++) {
    const currentX = pixelsX[idx];
    const currentY = pixelsY[idx];
    if (currentX < 1 || currentY < 1 || currentX >= rows - 1 || currentY >= cols - 1) {
      continue;
    }
    const linearIdx = currentX * cols + currentY;
    const currentDirection = gradientDirectionMap[linearIdx];
    if (currentDirection < 1 || currentDirection > 8) continue;
    if (newConsidered[linearIdx]) continue;
    newConsidered[linearIdx] = 1;
    const cone = projectionCones[currentDirection - 1];
    let validPath = false;
    for (let k = 0; k < 3; k++) {
      const nextDir = cone[k];
      const dx = directionOffsetsX[nextDir - 1];
      const dy = directionOffsetsY[nextDir - 1];
      const nextX = currentX + dx;
      const nextY = currentY + dy;
      if (nextX < 0 || nextY < 0 || nextX >= rows || nextY >= cols) continue;
      if (binaryImage[nextX * cols + nextY]) {
        validPath = true;
        toAddX.push(nextX);
        toAddY.push(nextY);
      }
    }
    if (validPath) {
      toRemoveX.push(currentX);
      toRemoveY.push(currentY);
    }
  }
  return {
    considered: newConsidered,
    toAddX: new Int32Array(toAddX),
    toAddY: new Int32Array(toAddY),
    toRemoveX: new Int32Array(toRemoveX),
    toRemoveY: new Int32Array(toRemoveY),
  };
}

function haloRemoval(
  image: any,
  binaryImage: any,
  maxFillArea: number,
  kernelType: string,
  smallObjectRemovalArea: number,
  deleteRatio: number
): any {
  const directionOffsetsX = new Int32Array([0, -1, -1, -1, 0, 1, 1, 1]);
  const directionOffsetsY = new Int32Array([1, 1, 0, -1, -1, -1, 0, 1]);
  const projectionCones = [
    new Int32Array([1, 2, 8]),
    new Int32Array([2, 1, 3]),
    new Int32Array([3, 2, 4]),
    new Int32Array([4, 3, 5]),
    new Int32Array([5, 4, 6]),
    new Int32Array([6, 5, 7]),
    new Int32Array([7, 6, 8]),
    new Int32Array([8, 1, 7]),
  ];

  let workImage: any;
  let deleteWorkImage = false;
  if (image.type() !== cv.CV_64FC1) {
    workImage = new cv.Mat();
    image.convertTo(workImage, cv.CV_64F);
    deleteWorkImage = true;
    const { maxVal } = cv.minMaxLoc(image);
    if (maxVal > 1) {
      const arr = new Float64Array(workImage.data64F.buffer, workImage.data64F.byteOffset, workImage.rows * workImage.cols);
      for (let i = 0; i < arr.length; i++) {
        arr[i] /= 255.0;
      }
    }
  } else {
    workImage = image;
  }

  let binaryWork = removeSmallObjectsMask(binaryImage, smallObjectRemovalArea);
  if (maxFillArea > 0) {
    const filled = removeHoles(binaryWork, maxFillArea);
    binaryWork.delete();
    binaryWork = filled;
  }

  if (kernelType !== 'kirsch') {
    if (deleteWorkImage) workImage.delete();
    binaryWork.delete();
    throw new Error("Only 'kirsch' kernel type is implemented");
  }

  const [intensityMat, gradientDirection] = kirschEdgeDetection(workImage);
  const gradDirData = new Uint8Array(gradientDirection.data);

  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(binaryWork, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);

  const boundaryPixelsX: number[] = [];
  const boundaryPixelsY: number[] = [];
  for (let c = 0; c < contours.size(); c++) {
    const contour = contours.get(c);
    const data = contour.data32S;
    for (let i = 0; i < data.length; i += 2) {
      const x = data[i];
      const y = data[i + 1];
      boundaryPixelsX.push(y);
      boundaryPixelsY.push(x);
    }
    contour.delete();
  }
  contours.delete();
  hierarchy.delete();

  if (boundaryPixelsX.length === 0) {
    if (deleteWorkImage) workImage.delete();
    intensityMat.delete();
    gradientDirection.delete();
    return binaryWork;
  }

  let pixelsX = new Int32Array(boundaryPixelsX);
  let pixelsY = new Int32Array(boundaryPixelsY);

  const rows = binaryWork.rows;
  const cols = binaryWork.cols;
  let considered: Uint8Array = new Uint8Array(rows * cols);

  const origLabelsMat = new cv.Mat();
  const origStats = new cv.Mat();
  const origCentroids = new cv.Mat();
  cv.connectedComponentsWithStats(binaryWork, origLabelsMat, origStats, origCentroids, 8, cv.CV_32S);
  const origLabelData = new Int32Array(origLabelsMat.data32S.length);
  origLabelData.set(new Int32Array(origLabelsMat.data32S.buffer, origLabelsMat.data32S.byteOffset, origLabelsMat.data32S.length));
  const origStatsData = new Int32Array(origStats.data32S.length);
  origStatsData.set(new Int32Array(origStats.data32S.buffer, origStats.data32S.byteOffset, origStats.data32S.length));
  origLabelsMat.delete();
  origCentroids.delete();
  origStats.delete();

  const origLabelPixels = new Map<number, number[]>();
  for (let j = 0; j < origLabelData.length; j++) {
    const label = origLabelData[j];
    if (label > 0) {
      if (!origLabelPixels.has(label)) {
        origLabelPixels.set(label, []);
      }
      origLabelPixels.get(label)!.push(j);
    }
  }

  const binaryData = new Uint8Array(binaryWork.data);

  let go = true;
  let iteration = 0;
  const maxIterations = 100;

  while (go && iteration < maxIterations) {
    iteration++;
    const result = shrinkRegion(
      pixelsX,
      pixelsY,
      gradDirData,
      projectionCones,
      considered,
      directionOffsetsX,
      directionOffsetsY,
      binaryData,
      rows,
      cols
    );

    considered = result.considered;

    if (result.toRemoveX.length > 0) {
      for (let i = 0; i < result.toRemoveX.length; i++) {
        const rx = result.toRemoveX[i];
        const ry = result.toRemoveY[i];
        binaryData[rx * cols + ry] = 0;
      }
    }

    const currBinary = cv.matFromArray(rows, cols, cv.CV_8UC1, binaryData);
    const currLabelsMat = new cv.Mat();
    const currStats = new cv.Mat();
    const currCentroids = new cv.Mat();
    cv.connectedComponentsWithStats(currBinary, currLabelsMat, currStats, currCentroids, 8, cv.CV_32S);
    const currStatsData = new Int32Array(currStats.data32S.length);
    currStatsData.set(new Int32Array(currStats.data32S.buffer, currStats.data32S.byteOffset, currStats.data32S.length));
    currLabelsMat.delete();
    currCentroids.delete();
    currBinary.delete();

    const numCurrLabels = currStats.rows;
    for (let i = 1; i < numCurrLabels; i++) {
      const currArea = currStatsData[i * 5 + 4];
      const origArea = i < origStatsData.length / 5 ? origStatsData[i * 5 + 4] : 0;
      if (origArea > 0 && currArea < deleteRatio * origArea) {
        const pixels = origLabelPixels.get(i);
        if (pixels) {
          for (const idx of pixels) {
            considered[idx] = 1;
          }
        }
      }
    }
    currStats.delete();

    if (result.toAddX.length === 0) {
      go = false;
    } else {
      const added = new Set<string>();
      const uniqueX: number[] = [];
      const uniqueY: number[] = [];
      for (let i = 0; i < result.toAddX.length; i++) {
        const key = `${result.toAddX[i]},${result.toAddY[i]}`;
        if (!added.has(key)) {
          added.add(key);
          uniqueX.push(result.toAddX[i]);
          uniqueY.push(result.toAddY[i]);
        }
      }
      pixelsX = new Int32Array(uniqueX);
      pixelsY = new Int32Array(uniqueY);
    }
  }

  const finalBinary = cv.matFromArray(rows, cols, cv.CV_8UC1, binaryData);

  if (deleteWorkImage) workImage.delete();
  intensityMat.delete();
  gradientDirection.delete();
  binaryWork.delete();

  const majority = morphologyMajority(finalBinary, 20);
  finalBinary.delete();
  const cleaned = morphologyClean(majority);
  majority.delete();
  return cleaned;
}

function morphologyMajority(image: any, iterations: number = 20): any {
  const kernel = cv.Mat.ones(3, 3, cv.CV_8UC1);
  const result = new cv.Mat();
  image.copyTo(result);
  const tmpConv = new cv.Mat();
  const tmpSub = new cv.Mat();
  const tmpCmp = new cv.Mat();
  const result32s = new cv.Mat();
  result.convertTo(result32s, cv.CV_32S);
  for (let i = 0; i < iterations; i++) {
    cv.filter2D(result, tmpConv, cv.CV_32S, kernel);
    cv.subtract(tmpConv, result32s, tmpSub);
    cv.compare(tmpSub, 1275, tmpCmp, cv.CMP_GE);
    cv.bitwise_or(result, tmpCmp, result);
    result.convertTo(result32s, cv.CV_32S);
  }
  kernel.delete();
  tmpConv.delete();
  tmpSub.delete();
  tmpCmp.delete();
  result32s.delete();
  return result;
}

function morphologyClean(image: any): any {
  const kernel = cv.Mat.ones(3, 3, cv.CV_8UC1);
  const conv = new cv.Mat();
  const sub = new cv.Mat();
  const isolatedMask = new cv.Mat();
  const isolated = new cv.Mat();
  const notIsolated = new cv.Mat();
  const result = new cv.Mat();
  const image32s = new cv.Mat();
  image.convertTo(image32s, cv.CV_32S);
  cv.filter2D(image, conv, cv.CV_32S, kernel);
  cv.subtract(conv, image32s, sub);
  cv.compare(sub, 0, isolatedMask, cv.CMP_EQ);
  cv.bitwise_and(image, isolatedMask, isolated);
  cv.bitwise_not(isolated, notIsolated);
  cv.bitwise_and(image, notIsolated, result);
  kernel.delete();
  conv.delete();
  sub.delete();
  isolatedMask.delete();
  isolated.delete();
  notIsolated.delete();
  image32s.delete();
  return result;
}

function calculateConfluency(mask: any): number {
  const nonZero = cv.countNonZero(mask);
  return (nonZero / (mask.rows * mask.cols)) * 100.0;
}

export function processPhantom(image: any, params: Record<string, unknown>): { confluency: number; mask: any } {
  const sigma = Number(params['sigma'] ?? 8.0);
  const epsilon = Number(params['epsilon'] ?? 0.05);
  const doContrastStretching = Boolean(params['contrast_stretch'] ?? true);
  const contrastStretchingSaturation = Number(params['contrast_saturation'] ?? 0.5);
  const doHaloRemoval = Boolean(params['halo_removal'] ?? true);
  const minimumFillArea = Number(params['min_fill_area'] ?? 100);
  const doRemoveSmallObjects = Boolean(params['remove_small_objects'] ?? true);
  const minimumObjectArea = Number(params['min_object_area'] ?? 100);
  const maxRemovalRatio = Number(params['max_removal_ratio'] ?? 0.3);

  const tempMats: any[] = [];

  let imageGray: any;
  const channels = image.channels();
  if (channels === 3) {
    imageGray = new cv.Mat();
    cv.cvtColor(image, imageGray, cv.COLOR_BGR2GRAY);
    tempMats.push(imageGray);
  } else if (channels === 4) {
    imageGray = new cv.Mat();
    cv.cvtColor(image, imageGray, cv.COLOR_BGRA2GRAY);
    tempMats.push(imageGray);
  } else if (channels === 1) {
    imageGray = image;
  } else {
    const splitChannels = new cv.MatVector();
    cv.split(image, splitChannels);
    imageGray = splitChannels.get(0).clone();
    for (let i = 0; i < splitChannels.size(); i++) {
      splitChannels.get(i).delete();
    }
    splitChannels.delete();
    tempMats.push(imageGray);
  }

  let workImage: any;
  if (doContrastStretching) {
    workImage = contrastStretching(imageGray, contrastStretchingSaturation);
    tempMats.push(workImage);
  } else {
    workImage = imageGray;
  }

  let mask = localContrastCv(workImage, sigma, epsilon);

  if (doHaloRemoval) {
    const newMask = haloRemoval(workImage, mask, minimumFillArea, 'kirsch', 100, maxRemovalRatio);
    mask.delete();
    mask = newMask;
  }

  if (doRemoveSmallObjects) {
    const newMask = removeSmallObjectsMask(mask, minimumObjectArea);
    mask.delete();
    mask = newMask;
  }

  const majorityMask = morphologyMajority(mask, 20);
  mask.delete();
  const cleanMask = morphologyClean(majorityMask);
  majorityMask.delete();

  const confluency = calculateConfluency(cleanMask);

  for (const m of tempMats) {
    m.delete();
  }

  return { confluency, mask: cleanMask };
}

export const process: StepFunction = (image, ...args) => {
  const _metadata = args[0] as Record<string, unknown> | undefined;
  const params = args[1] as Record<string, unknown> | undefined;
  const { confluency, mask } = processPhantom(image, params ?? {});
  if (_metadata) {
    _metadata['confluency'] = confluency;
    _metadata['sigma'] = params?.['sigma'] ?? 8.0;
    _metadata['epsilon'] = params?.['epsilon'] ?? 0.05;
    _metadata['uuid'] = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  }
  return mask;
};

registerStep(
  'phantast',
  'Detects stem cell confluency using PHANTAST',
  '🔬',
  'segmentation',
  PARAMETERS,
  process
);
