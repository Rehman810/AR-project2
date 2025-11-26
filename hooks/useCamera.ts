import { useState, useEffect, useRef, useCallback } from 'react';

export const useCamera = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streaming, setStreaming] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [error, setError] = useState<string | null>(null);

  const startCamera = useCallback(async () => {
    if (!videoRef.current) return;

    // Stop existing tracks
    if (videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }

    try {
      const constraints = {
        video: {
          facingMode: facingMode,
          // Prefer HD, fallback to standard
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      videoRef.current.srcObject = stream;
      
      // Wait for metadata to load to ensure dimensions are correct
      videoRef.current.onloadedmetadata = () => {
        videoRef.current!.play();
        setStreaming(true);
        setError(null);
      };

    } catch (err: any) {
      console.error("Camera Error:", err);
      setError("Unable to access camera. Please allow permissions.");
      setStreaming(false);
    }
  }, [facingMode]);

  useEffect(() => {
    startCamera();
    
    return () => {
      // Cleanup
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [startCamera]);

  const switchCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  };

  return {
    videoRef,
    streaming,
    facingMode,
    switchCamera,
    error,
    startCamera
  };
};