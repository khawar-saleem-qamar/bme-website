// import React, { useEffect, useRef, useState } from 'react';
// import * as faceapi from 'face-api.js';

// export default function Camera() {
//   const [isCameraOpen, setIsCameraOpen] = useState(false);
//   const [modelsLoaded, setModelsLoaded] = useState(false);
//   const [error, setError] = useState(null);
//   const [isVideoReady, setIsVideoReady] = useState(false);
//   const videoRef = useRef(null);
//   const canvasRef = useRef(null);

//   // Load face-api.js models
//   useEffect(() => {
//     const loadModels = async () => {
//       try {
//         await Promise.all([
//           faceapi.nets.tinyFaceDetector.loadFromUri('https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights'),
//           faceapi.nets.faceExpressionNet.loadFromUri('https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights'),
//         ]);
//         setModelsLoaded(true);
//         console.log('Models loaded successfully');
//       } catch (error) {
//         console.error('Model loading error:', error);
//         setError('Failed to load face detection models. Check your internet or try refreshing.');
//       }
//     };
//     loadModels();
//   }, []);

//   // Start camera and wait for video to be ready
//   const startCamera = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({ video: true });
//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         videoRef.current.onloadedmetadata = () => {
//           setIsVideoReady(true);
//           setIsCameraOpen(true);
//           setError(null);
//           console.log('Camera started, video ready');
//         };
//       }
//     } catch (error) {
//       console.error('Camera access error:', error);
//       setError('Unable to access camera. Please grant camera permissions and try again.');
//     }
//   };

//   // Stop camera
//   const stopCamera = () => {
//     if (videoRef.current && videoRef.current.srcObject) {
//       const stream = videoRef.current.srcObject;
//       stream.getTracks().forEach(track => track.stop());
//       videoRef.current.srcObject = null;
//       setIsCameraOpen(false);
//       setIsVideoReady(false);
//       console.log('Camera stopped');
//     }
//   };

//   // Handle button click to toggle camera
//   const handleButtonClick = () => {
//     if (isCameraOpen) {
//       stopCamera();
//     } else {
//       startCamera();
//     }
//   };

//   // Detect faces and emotions
//   useEffect(() => {
//     if (!isCameraOpen || !modelsLoaded || !isVideoReady || !videoRef.current || !canvasRef.current) {
//       console.log('Detection skipped:', {
//         isCameraOpen,
//         modelsLoaded,
//         isVideoReady,
//         video: !!videoRef.current,
//         canvas: !!canvasRef.current,
//       });
//       return;
//     }

//     const detect = async () => {
//       const video = videoRef.current;
//       const canvas = canvasRef.current;
//       const displaySize = { width: video.videoWidth, height: video.videoHeight };

//       if (displaySize.width === 0 || displaySize.height === 0) {
//         console.warn('Invalid video dimensions:', displaySize);
//         setError('Video stream not ready. Please wait or refresh.');
//         return;
//       }

//       try {
//         faceapi.matchDimensions(canvas, displaySize);
//         const ctx = canvas.getContext('2d');
//         if (!ctx) {
//           console.error('Failed to get canvas context');
//           setError('Canvas rendering issue. Please refresh.');
//           return;
//         }
//         ctx.clearRect(0, 0, canvas.width, canvas.height);

//         const detections = await faceapi
//           .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
//           .withFaceExpressions();

//         console.log(`Detected ${detections.length} face(s)`);
//         if (detections.length === 0) {
//           setError('No faces detected. Ensure faces are visible in the camera.');
//         } else {
//           setError(null);
//         }

//         const resizedDetections = faceapi.resizeResults(detections, displaySize);
//         resizedDetections.forEach((detection, index) => {
//           const box = detection.detection.box;
//           const expressions = detection.expressions;
//           const maxExpression = Object.entries(expressions).reduce((a, b) => (b[1] > a[1] ? b : a), ['neutral', 0]);
//           const isSmiling = maxExpression[0] === 'happy' && maxExpression[1] > 0.6;
//           const isSad = maxExpression[0] === 'sad' && maxExpression[1] > 0.6;

//           ctx.beginPath();
//           ctx.lineWidth = 5;
//           ctx.strokeStyle = isSmiling ? 'rgba(0, 255, 0, 0.85)' : isSad ? 'rgba(255, 0, 0, 0.85)' : 'transparent';
//           ctx.shadowColor = isSmiling ? 'rgba(0, 255, 0, 0.6)' : isSad ? 'rgba(255, 0, 0, 0.6)' : 'transparent';
//           ctx.shadowBlur = 10;
//           ctx.rect(box.x, box.y, box.width, box.height);
//           ctx.stroke();

//           // Add expression label for debugging
//           ctx.font = '16px Arial';
//           ctx.fillStyle = isSmiling ? 'rgba(0, 255, 0, 0.9)' : isSad ? 'rgba(255, 0, 0, 0.9)' : 'rgba(255, 255, 255, 0.9)';
//           ctx.fillText(
//             `${maxExpression[0]} (${(maxExpression[1] * 100).toFixed(1)}%)`,
//             box.x,
//             box.y - 10
//           );

//           console.log(`Face ${index + 1}: ${maxExpression[0]} (confidence: ${maxExpression[1]}) at (${box.x}, ${box.y})`);
//         });
//       } catch (error) {
//         console.error('Face detection error:', error);
//         setError('Error detecting faces. Please try again.');
//       }
//     };

//     const interval = setInterval(detect, 100);
//     return () => clearInterval(interval);
//   }, [isCameraOpen, modelsLoaded, isVideoReady]);

//   return (
//     <div
//       style={{
//         display: 'flex',
//         flexDirection: 'column',
//         alignItems: 'center',
//         justifyContent: 'center',
//         padding: '30px',
//         background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
//         minHeight: '100vh',
//         fontFamily: "'Poppins', Arial, sans-serif",
//       }}
//     >
//       <button
//         onClick={handleButtonClick}
//         style={{
//           padding: '15px 30px',
//           fontSize: '18px',
//           fontWeight: '600',
//           color: '#ffffff',
//           background: isCameraOpen
//             ? 'linear-gradient(90deg, #ef4444, #b91c1c)'
//             : 'linear-gradient(90deg, #3b82f6, #1e40af)',
//           border: 'none',
//           borderRadius: '12px',
//           cursor: 'pointer',
//           transition: 'all 0.3s ease',
//           boxShadow: '0 6px 15px rgba(0, 0, 0, 0.3)',
//           transform: isCameraOpen ? 'scale(1)' : 'scale(1.02)',
//           outline: 'none',
//           letterSpacing: '1px',
//         }}
//         onMouseOver={(e) => {
//           e.target.style.transform = 'scale(1.08)';
//           e.target.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.4)';
//         }}
//         onMouseOut={(e) => {
//           e.target.style.transform = isCameraOpen ? 'scale(1)' : 'scale(1.02)';
//           e.target.style.boxShadow = '0 6px 15px rgba(0, 0, 0, 0.3)';
//         }}
//       >
//         {isCameraOpen ? 'Stop Camera' : 'Open Camera'}
//       </button>
//       {error && (
//         <div
//           style={{
//             marginTop: '20px',
//             padding: '12px 24px',
//             backgroundColor: 'rgba(254, 202, 202, 0.9)',
//             color: '#7f1d1d',
//             borderRadius: '8px',
//             border: '1px solid #f87171',
//             fontSize: '15px',
//             maxWidth: '600px',
//             textAlign: 'center',
//             boxShadow: '0 4px 10px rgba(0, 0, 0, 0.2)',
//           }}
//         >
//           {error}
//         </div>
//       )}
//       <div
//         style={{
//           position: 'relative',
//           marginTop: '25px',
//           width: '640px',
//           height: '480px',
//           borderRadius: '15px',
//           overflow: 'hidden',
//           boxShadow: '0 10px 25px rgba(0, 0, 0, 0.4)',
//           backgroundColor: '#1f2937',
//           display: isCameraOpen ? 'block' : 'none',
//           transition: 'opacity 0.5s ease-in-out',
//           opacity: isCameraOpen ? 1 : 0,
//         }}
//       >
//         <video
//           ref={videoRef}
//           width="640"
//           height="480"
//           autoPlay
//           playsInline
//           style={{
//             borderRadius: '15px',
//             objectFit: 'cover',
//             width: '100%',
//             height: '100%',
//             backgroundColor: '#000',
//           }}
//         />
//         <canvas
//           ref={canvasRef}
//           width="640"
//           height="480"
//           style={{
//             position: 'absolute',
//             top: 0,
//             left: 0,
//             width: '100%',
//             height: '100%',
//           }}
//         />
//       </div>
//       {!error && isCameraOpen && (
//         <div
//           style={{
//             marginTop: '15px',
//             color: '#ffffff',
//             fontSize: '14px',
//             opacity: 0.8,
//             textAlign: 'center',
//           }}
//         >
//           {isVideoReady ? 'Detecting faces...' : 'Waiting for video stream...'}
//         </div>
//       )}
//     </div>
//   );
// }


