import { Tensor } from 'onnxruntime-web';
import { Detection } from '../types';

/**
 * Preprocess image data from an HTMLVideoElement or HTMLCanvasElement
 * into a Float32Array formatted for YOLO ([1, 3, 640, 640]).
 */
export const preprocess = (
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  modelWidth: number,
  modelHeight: number
): Tensor => {
  const matC = document.createElement('canvas');
  matC.width = modelWidth;
  matC.height = modelHeight;
  const ctx = matC.getContext('2d');
  
  if (!ctx) throw new Error("Could not create canvas context");

  // Draw and resize
  ctx.drawImage(source, 0, 0, modelWidth, modelHeight);
  
  const imgData = ctx.getImageData(0, 0, modelWidth, modelHeight).data;
  
  // Convert RGBA to Float32 RGB planar [1, 3, H, W]
  // Normalize to 0-1
  const float32Data = new Float32Array(3 * modelWidth * modelHeight);
  
  for (let i = 0; i < modelWidth * modelHeight; i++) {
    const r = imgData[i * 4] / 255.0;
    const g = imgData[i * 4 + 1] / 255.0;
    const b = imgData[i * 4 + 2] / 255.0;

    // HWC -> CHW
    float32Data[i] = r; // Red channel
    float32Data[i + modelWidth * modelHeight] = g; // Green channel
    float32Data[i + 2 * modelWidth * modelHeight] = b; // Blue channel
  }

  return new Tensor('float32', float32Data, [1, 3, modelHeight, modelWidth]);
};

/**
 * Calculate Intersection over Union (IoU) between two boxes.
 */
const iou = (box1: number[], box2: number[]): number => {
  const [x1, y1, w1, h1] = box1;
  const [x2, y2, w2, h2] = box2;

  const area1 = w1 * h1;
  const area2 = w2 * h2;

  const xx1 = Math.max(x1 - w1 / 2, x2 - w2 / 2);
  const yy1 = Math.max(y1 - h1 / 2, y2 - h2 / 2);
  const xx2 = Math.min(x1 + w1 / 2, x2 + w2 / 2);
  const yy2 = Math.min(y1 + h1 / 2, y2 + h2 / 2);

  const w = Math.max(0, xx2 - xx1);
  const h = Math.max(0, yy2 - yy1);
  const inter = w * h;

  return inter / (area1 + area2 - inter);
};

/**
 * Post-process the output tensor from YOLOv8/v11.
 * Expected output shape: [1, 5, 8400] (for 1 class) or [1, 4+nc, 8400]
 * Format: [cx, cy, w, h, score_class_0, score_class_1...]
 */
export const postprocess = (
  outputTensor: Tensor,
  imgWidth: number,
  imgHeight: number,
  scoreThreshold: number,
  iouThreshold: number
): Detection[] => {
  const boxes: number[][] = [];
  const scores: number[] = [];
  const classIds: number[] = [];

  const data = outputTensor.data as Float32Array;
  const [batch, channels, anchors] = outputTensor.dims; // e.g. [1, 5, 8400]

  // If the model was exported as [1, 8400, 5], we might need to transpose loops.
  // Standard YOLOv8 export is [1, 4+nc, 8400]
  
  // Iterate over anchors
  for (let i = 0; i < anchors; i++) {
    // Find maximum score among classes
    let maxScore = 0;
    let maxClass = -1;
    
    // Classes start at index 4 (0=cx, 1=cy, 2=w, 3=h)
    // However, data is flattened. 
    // access: value at channel c, anchor a => data[c * anchors + a] or data[a * channels + c]
    // Usually standard export is: 8400 columns, 5 rows. 
    // Row 0: cx, Row 1: cy, Row 2: w, Row 3: h, Row 4: score
    
    // Let's assume standard [1, 5, 8400] layout:
    // cx = data[0 * anchors + i]
    // cy = data[1 * anchors + i]
    // ...
    
    // Check classes (assuming 1 class for number plates)
    // If multiple classes, loop from 4 to channels-1
    const classScore = data[4 * anchors + i]; 
    
    if (classScore > scoreThreshold) {
      const cx = data[0 * anchors + i];
      const cy = data[1 * anchors + i];
      const w = data[2 * anchors + i];
      const h = data[3 * anchors + i];

      boxes.push([cx, cy, w, h]);
      scores.push(classScore);
      classIds.push(0); // Plate
    }
  }

  // Non-Maximum Suppression
  const finalIndices = nonMaxSuppression(boxes, scores, iouThreshold);

  return finalIndices.map(idx => {
    const [cx, cy, w, h] = boxes[idx];
    return {
      bbox: {
        x: cx - w / 2, // Convert center to top-left
        y: cy - h / 2,
        width: w,
        height: h
      },
      classId: classIds[idx],
      label: 'Plate',
      score: scores[idx],
      color: '#00FF00' // Green for plates
    };
  });
};

const nonMaxSuppression = (
  boxes: number[][],
  scores: number[],
  iouThresh: number
): number[] => {
  const indices = Array.from(Array(scores.length).keys());
  // Sort by score descending
  indices.sort((a, b) => scores[b] - scores[a]);

  const selected: number[] = [];
  
  while (indices.length > 0) {
    const current = indices[0];
    selected.push(current);
    // Remove current from list
    indices.splice(0, 1);

    // Filter out boxes with high IOU
    for (let i = indices.length - 1; i >= 0; i--) {
      const other = indices[i];
      if (iou(boxes[current], boxes[other]) > iouThresh) {
        indices.splice(i, 1);
      }
    }
  }
  return selected;
};