import React from 'react';
import { Detection } from '../types';

interface AROverlayProps {
  detections: Detection[];
  videoRef: React.RefObject<HTMLVideoElement>;
}

export const AROverlay: React.FC<AROverlayProps> = ({ detections, videoRef }) => {
  if (!videoRef.current) return null;

  const video = videoRef.current;
  const displayedWidth = video.clientWidth;
  const displayedHeight = video.clientHeight;
  const naturalWidth = video.videoWidth;
  const naturalHeight = video.videoHeight;

  if (displayedWidth === 0 || naturalWidth === 0) return null;

  // Scaling factors to map 640x640 model output to actual displayed video size
  // Note: We preprocessed by resizing video to 640x640. 
  // The detections are relative to 640x640.
  // We need to scale them to the visual container.
  
  const scaleX = displayedWidth / 640;
  const scaleY = displayedHeight / 640;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
      {detections.map((det, index) => {
        const { bbox, label, score } = det;
        
        // Apply scaling
        const x = bbox.x * scaleX;
        const y = bbox.y * scaleY;
        const w = bbox.width * scaleX;
        const h = bbox.height * scaleY;

        return (
          <div key={index}>
            {/* Bounding Box */}
            <div
              className="absolute border-2 border-green-500 rounded-lg transition-all duration-75 ease-linear shadow-[0_0_10px_rgba(0,255,0,0.5)]"
              style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${w}px`,
                height: `${h}px`,
              }}
            />

            {/* AR Label / Badge */}
            <div
              className="absolute flex flex-col items-center justify-center animate-bounce-slight"
              style={{
                left: `${x + w / 2}px`,
                top: `${y - 45}px`, // Float above the box
                transform: 'translateX(-50%)',
              }}
            >
              <div className="bg-black/70 backdrop-blur-md text-white px-3 py-1 rounded-full text-sm font-bold border border-green-500/50 flex items-center gap-2 shadow-xl">
                 <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                 {label} {(score * 100).toFixed(0)}%
              </div>
              <div className="w-0.5 h-4 bg-green-500/50"></div>
            </div>
          </div>
        );
      })}
    </div>
  );
};