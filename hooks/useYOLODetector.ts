import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as ort from 'onnxruntime-web';
import { Detection, Dimension } from '../types';
import { preprocess, postprocess } from '../utils/yolo';

// Configure ONNX Runtime to use WASM
// For production, you might want to serve the .wasm files from your public folder
ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web/dist/";

export const useYOLODetector = (
  modelPath: string,
  videoRef: React.RefObject<HTMLVideoElement>,
  streaming: boolean
) => {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fps, setFps] = useState(0);
  const [modelError, setModelError] = useState<string | null>(null);
  
  const sessionRef = useRef<ort.InferenceSession | null>(null);
  const requestRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  // Load Model
  useEffect(() => {
    const loadModel = async () => {
      setIsLoading(true);
      try {
        // Option 1: WebGPU (fastest, but needs COOP/COEP headers on server)
        // const session = await ort.InferenceSession.create(modelPath, { executionProviders: ['webgpu'] });
        
        // Option 2: WASM (standard, reliable)
        const session = await ort.InferenceSession.create(modelPath, { 
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'all' 
        });
        
        sessionRef.current = session;
        setIsLoading(false);
        console.log("Model loaded successfully");
      } catch (e: any) {
        console.error("Failed to load model:", e);
        setModelError(`Failed to load model: ${e.message}. Ensure .onnx file is in public folder.`);
        setIsLoading(false);
      }
    };

    loadModel();
  }, [modelPath]);

  // Inference Loop
  const detect = useCallback(async () => {
    if (
      !sessionRef.current || 
      !videoRef.current || 
      !streaming || 
      videoRef.current.readyState !== 4
    ) {
      requestRef.current = requestAnimationFrame(detect);
      return;
    }

    const video = videoRef.current;
    const modelWidth = 640;
    const modelHeight = 640;

    const startTime = performance.now();

    try {
      // 1. Preprocess
      const inputTensor = preprocess(video, modelWidth, modelHeight);

      // 2. Inference
      const feeds: Record<string, ort.Tensor> = {};
      // YOLOv8 usually expects input name 'images'. Check model.onnx inputs via Netron.app
      // If your model has a different input name, change 'images' below.
      const inputName = sessionRef.current.inputNames[0]; 
      feeds[inputName] = inputTensor;

      const outputMap = await sessionRef.current.run(feeds);
      
      // 3. Postprocess
      // YOLOv8 output name is usually 'output0'
      const outputName = sessionRef.current.outputNames[0];
      const outputTensor = outputMap[outputName];

      const results = postprocess(
        outputTensor,
        modelWidth, 
        modelHeight,
        0.5, // Confidence Threshold
        0.45 // IoU Threshold
      );

      setDetections(results);

      // Calculate FPS
      const endTime = performance.now();
      const delta = endTime - lastTimeRef.current;
      if (delta >= 1000) {
        setFps(Math.round(1000 / (endTime - startTime)));
        lastTimeRef.current = endTime;
      }

    } catch (e) {
      console.error("Inference Error:", e);
    }

    requestRef.current = requestAnimationFrame(detect);
  }, [streaming, videoRef]);

  useEffect(() => {
    if (streaming && !isLoading && !modelError) {
      requestRef.current = requestAnimationFrame(detect);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [streaming, isLoading, detect, modelError]);

  return {
    detections,
    isLoading,
    modelError,
    fps
  };
};