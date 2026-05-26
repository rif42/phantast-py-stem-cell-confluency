declare const cv: any;

import type { PipelineNode } from '../types';
import { getStep, type StepDefinition } from './steps';

export interface PipelineProgress {
  stepName: string;
  progress: number;
  message: string;
}

export interface PipelineCallbacks {
  onProgress?: (progress: PipelineProgress) => void;
  onStepCompleted?: (stepName: string, image: any) => void;
  onMaskSaved?: (imageName: string, maskDataUrl: string) => void;
  onFinished?: (result: PipelineResult) => void;
  onError?: (error: string) => void;
}

export interface PipelineResult {
  image: any;
  metadata: Record<string, unknown>;
  maskDataUrl?: string;
}

function createGreenMaskOverlay(binaryMask: any): any {
  const rows = binaryMask.rows;
  const cols = binaryMask.cols;
  const rgba = new cv.Mat(rows, cols, cv.CV_8UC4);
  const rgbaData = new Uint8Array(rgba.data);
  const maskData = new Uint8Array(binaryMask.data);

  for (let i = 0; i < rows * cols; i++) {
    if (maskData[i] > 0) {
      rgbaData[i * 4] = 0;
      rgbaData[i * 4 + 1] = 255;
      rgbaData[i * 4 + 2] = 0;
      rgbaData[i * 4 + 3] = 102;
    } else {
      rgbaData[i * 4] = 0;
      rgbaData[i * 4 + 1] = 0;
      rgbaData[i * 4 + 2] = 0;
      rgbaData[i * 4 + 3] = 0;
    }
  }

  return rgba;
}

function applyOverlayToImage(image: any, overlayRgba: any): any {
  let base: any;
  let deleteBase = false;

  if (image.channels() === 1) {
    base = new cv.Mat();
    cv.cvtColor(image, base, cv.COLOR_GRAY2BGR);
    deleteBase = true;
  } else if (image.channels() === 4) {
    base = new cv.Mat();
    cv.cvtColor(image, base, cv.COLOR_BGRA2BGR);
    deleteBase = true;
  } else {
    base = image;
  }

  const result = new cv.Mat(base.rows, base.cols, cv.CV_8UC3);
  const baseData = new Uint8Array(base.data);
  const overlayData = new Uint8Array(overlayRgba.data);
  const resultData = new Uint8Array(result.data);

  for (let i = 0; i < base.rows * base.cols; i++) {
    const alpha = overlayData[i * 4 + 3] / 255.0;
    for (let c = 0; c < 3; c++) {
      const baseVal = baseData[i * 3 + c];
      const overlayVal = overlayData[i * 4 + c];
      resultData[i * 3 + c] = Math.round(baseVal * (1 - alpha) + overlayVal * alpha);
    }
  }

  if (deleteBase) {
    base.delete();
  }

  return result;
}

function prepareForSave(processedImage: any): any {
  let work = processedImage;
  let deleteWork = false;

  // Handle boolean type: convert to uint8 (0/255)
  if (work.type() === cv.CV_8U && work.data.BYTES_PER_ELEMENT === 1) {
    // Could be bool or uint8; check if values are only 0/1
    const data = new Uint8Array(work.data);
    let isBool = true;
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== 0 && data[i] !== 1) {
        isBool = false;
        break;
      }
    }
    if (isBool && data.length > 1) {
      const converted = new cv.Mat();
      work.convertTo(converted, cv.CV_8U, 255, 0);
      if (deleteWork) work.delete();
      work = converted;
      deleteWork = true;
    }
  }

  // Handle non-uint8: normalize to 0-255
  const is8u = work.type() === cv.CV_8UC1 || work.type() === cv.CV_8UC3 || work.type() === cv.CV_8UC4;
  if (!is8u) {
    const normalized = new cv.Mat();
    cv.normalize(work, normalized, 0, 255, cv.NORM_MINMAX, cv.CV_8U);
    if (deleteWork) work.delete();
    work = normalized;
    deleteWork = true;
  }

  // Ensure 3-channel BGR
  const channels = work.channels();
  if (channels === 1) {
    const converted = new cv.Mat();
    cv.cvtColor(work, converted, cv.COLOR_GRAY2BGR);
    if (deleteWork) work.delete();
    work = converted;
    deleteWork = true;
  } else if (channels === 4) {
    const converted = new cv.Mat();
    cv.cvtColor(work, converted, cv.COLOR_BGRA2BGR);
    if (deleteWork) work.delete();
    work = converted;
    deleteWork = true;
  }

  return work;
}

export function matToDataUrl(mat: any): string {
  const canvas = document.createElement('canvas');
  canvas.width = mat.cols;
  canvas.height = mat.rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get 2D context');
  }

  const imgData = ctx.createImageData(mat.cols, mat.rows);
  const channels = mat.channels();
  const data = new Uint8Array(mat.data);

  if (channels === 1) {
    for (let i = 0; i < mat.rows * mat.cols; i++) {
      const v = data[i];
      imgData.data[i * 4] = v;
      imgData.data[i * 4 + 1] = v;
      imgData.data[i * 4 + 2] = v;
      imgData.data[i * 4 + 3] = 255;
    }
  } else if (channels === 3) {
    for (let i = 0; i < mat.rows * mat.cols; i++) {
      imgData.data[i * 4] = data[i * 3 + 2];     // R
      imgData.data[i * 4 + 1] = data[i * 3 + 1]; // G
      imgData.data[i * 4 + 2] = data[i * 3];     // B
      imgData.data[i * 4 + 3] = 255;             // A
    }
  } else if (channels === 4) {
    for (let i = 0; i < mat.rows * mat.cols; i++) {
      imgData.data[i * 4] = data[i * 4 + 2];     // R
      imgData.data[i * 4 + 1] = data[i * 4 + 1]; // G
      imgData.data[i * 4 + 2] = data[i * 4];     // B
      imgData.data[i * 4 + 3] = data[i * 4 + 3]; // A
    }
  } else {
    throw new Error(`Unsupported channel count for data URL: ${channels}`);
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

function extractPositionalArgs(stepDef: StepDefinition, params: Record<string, unknown>): unknown[] {
  return stepDef.parameters.map((p) => {
    if (p.name in params) {
      return params[p.name];
    }
    return p.default;
  });
}

export class PipelineEngine {
  private callbacks: PipelineCallbacks;

  constructor(callbacks: PipelineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  processPipeline(
    inputImage: any,
    imageName: string,
    nodes: PipelineNode[]
  ): PipelineResult {
    const reportMetadata: Record<string, unknown> = {};
    let processedImage = inputImage;
    let maskDataUrl: string | undefined;

    const executableNodes = nodes.filter(
      (n) => n.enabled && !['input_single_image', 'input_image_folder'].includes(n.type)
    );

    const totalSteps = executableNodes.length;

    try {
      for (let stepIndex = 0; stepIndex < executableNodes.length; stepIndex++) {
        const node = executableNodes[stepIndex];
        const stepDef = getStep(node.type);

        if (!stepDef) {
          throw new Error(`Step "${node.type}" not found in registry`);
        }

        const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);
        this.callbacks.onProgress?.({
          stepName: node.type,
          progress: progressPct,
          message: `Running ${node.type}...`,
        });

        // Phantast special case: clone pre-step image before processing
        let preStepImage: any = null;
        if (node.type === 'phantast') {
          preStepImage = processedImage.clone();
        }

        // Execute step
        let resultImage: any;
        if (node.type === 'phantast') {
          // phantast expects (image, metadata, params)
          resultImage = stepDef.fn(processedImage, reportMetadata, node.parameters);
        } else {
          // Other steps expect positional args extracted from parameters
          const positionalArgs = extractPositionalArgs(stepDef, node.parameters);
          resultImage = stepDef.fn(processedImage, ...positionalArgs);
        }

        // Delete previous processed image if it was created by us (not input)
        if (processedImage !== inputImage && processedImage !== resultImage) {
          processedImage.delete();
        }
        processedImage = resultImage;

        // Phantast post-processing: create green overlay and composite
        if (node.type === 'phantast' && preStepImage) {
          if (processedImage.channels() === 1 || processedImage.ndim === 2) {
            const overlay = createGreenMaskOverlay(processedImage);
            maskDataUrl = matToDataUrl(overlay);
            this.callbacks.onMaskSaved?.(imageName, maskDataUrl);

            const composited = applyOverlayToImage(preStepImage, overlay);
            overlay.delete();
            processedImage.delete();
            processedImage = composited;
          }
          preStepImage.delete();
        }

        this.callbacks.onStepCompleted?.(node.type, processedImage);
      }

      // Prepare final image
      const outputImage = prepareForSave(processedImage);

      if (Object.keys(reportMetadata).length > 0) {
        const now = new Date();
        reportMetadata['timestamp'] = now.toISOString().replace('T', ' ').slice(0, 19);
        reportMetadata['basename'] = imageName;
      }

      const result: PipelineResult = {
        image: outputImage,
        metadata: reportMetadata,
        maskDataUrl,
      };

      this.callbacks.onFinished?.(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.callbacks.onError?.(errorMessage);
      throw err;
    }
  }
}
