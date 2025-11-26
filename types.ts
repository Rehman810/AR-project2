export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Detection {
  bbox: BoundingBox;
  classId: number;
  label: string;
  score: number;
  color: string;
}

export interface ModelConfig {
  path: string;
  scoreThreshold: number;
  iouThreshold: number;
  inputShape: [number, number, number, number]; // Batch, Channels, Height, Width
}

// Represents the dimensions of the video stream and the display container
export interface Dimension {
  width: number;
  height: number;
}