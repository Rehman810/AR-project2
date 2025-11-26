import React, { useState } from 'react';
import { Camera, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { useCamera } from './hooks/useCamera';
import { useYOLODetector } from './hooks/useYOLODetector';
import { AROverlay } from './components/AROverlay';

// !!! INSTRUCTIONS FOR USER !!!
// 1. Install ultralytics: pip install ultralytics
// 2. Export your model: yolo export model=best.pt format=onnx opset=12
// 3. Place 'best.onnx' in the 'public' folder of this React project.
// 4. Update MODEL_PATH below if named differently.

const MODEL_PATH = './best.onnx'; 

export default function App() {
  const { videoRef, streaming, switchCamera, error: cameraError, facingMode } = useCamera();
  const { detections, isLoading, modelError, fps } = useYOLODetector(MODEL_PATH, videoRef, streaming);
  
  const [showDebug, setShowDebug] = useState(false);

  return (
    <div className="relative min-h-screen bg-black flex flex-col items-center justify-center overflow-hidden">
      
      {/* Header / Top Bar */}
      <div className="absolute top-0 left-0 right-0 p-4 z-20 flex justify-between items-start bg-gradient-to-b from-black/80 to-transparent">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider">
            AR <span className="text-green-400">PLATE</span> DETECTOR
          </h1>
          <p className="text-xs text-gray-400">YOLOv8 / ONNX Runtime</p>
        </div>
        
        <div className="flex flex-col gap-2 items-end">
          <button 
            onClick={() => setShowDebug(!showDebug)}
            className="text-xs text-white/70 bg-white/10 px-2 py-1 rounded hover:bg-white/20 transition"
          >
            {showDebug ? 'Hide Info' : 'Show Info'}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative w-full max-w-md aspect-[9/16] md:aspect-[3/4] bg-gray-900 overflow-hidden shadow-2xl rounded-xl md:my-4 border border-gray-800">
        
        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-30 bg-gray-900/90 text-white">
            <Loader2 className="w-10 h-10 animate-spin text-green-500 mb-4" />
            <p className="font-medium animate-pulse">Loading Neural Network...</p>
            <p className="text-xs text-gray-500 mt-2">Loading {MODEL_PATH}</p>
          </div>
        )}

        {/* Errors */}
        {(cameraError || modelError) && (
          <div className="absolute inset-0 z-40 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
            <div className="bg-red-900/30 border border-red-500/50 p-6 rounded-xl text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-white mb-2">System Error</h3>
              <p className="text-sm text-red-200">{cameraError || modelError}</p>
              {!modelError && (
                 <p className="text-xs text-gray-400 mt-4">Make sure you have allowed camera permissions.</p>
              )}
              {modelError && (
                 <div className="text-left text-xs text-gray-400 mt-4 bg-black/50 p-2 rounded">
                    <strong>Setup:</strong>
                    <ol className="list-decimal ml-4 mt-1 space-y-1">
                        <li>Run: <code>yolo export model=best.pt format=onnx</code></li>
                        <li>Move <code>best.onnx</code> to <code>/public</code></li>
                    </ol>
                 </div>
              )}
            </div>
          </div>
        )}

        {/* Camera Feed */}
        {/* We use object-cover to fill the container, acting as the viewfinder */}
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]" // mirror for user facing, logic handled in style if needed
          style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
          muted
          playsInline
        />

        {/* AR Overlay Layer */}
        {!isLoading && <AROverlay detections={detections} videoRef={videoRef} />}

        {/* Controls */}
        <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center gap-6 z-30">
          <button
            onClick={switchCamera}
            className="p-4 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white active:scale-95 transition-all hover:bg-white/20"
          >
            <RefreshCw className="w-6 h-6" />
          </button>
          
          <div className="w-16 h-16 rounded-full border-4 border-white/30 p-1 flex items-center justify-center">
             <div className="w-full h-full bg-red-500 rounded-full animate-pulse" />
          </div>

          <div className="w-14 h-14" /> {/* Spacer for symmetry */}
        </div>

        {/* Debug Panel */}
        {showDebug && (
            <div className="absolute top-20 left-4 bg-black/60 backdrop-blur text-white text-[10px] p-2 rounded font-mono border border-white/10 pointer-events-none z-20">
                <p>FPS: {fps}</p>
                <p>Objects: {detections.length}</p>
                <p>Cam: {facingMode}</p>
                <p>Res: {videoRef.current?.videoWidth}x{videoRef.current?.videoHeight}</p>
                <div className="mt-1 border-t border-white/20 pt-1">
                    {detections.map((d, i) => (
                        <div key={i} className="text-green-400">
                             {(d.score * 100).toFixed(1)}% [x:{d.bbox.x.toFixed(0)}, y:{d.bbox.y.toFixed(0)}]
                        </div>
                    ))}
                </div>
            </div>
        )}
      </div>

      <div className="mt-4 text-center max-w-sm px-4">
        <p className="text-gray-500 text-xs">
          Point camera at a vehicle number plate. Ensure good lighting.
        </p>
      </div>
    </div>
  );
}