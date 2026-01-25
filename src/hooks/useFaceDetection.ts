"use client";

import { useEffect, useRef, useState } from "react";

export function useFaceDetection() {
  const [isLoading, setIsLoading] = useState(true);
  const [faceDetected, setFaceDetected] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const faceMeshRef = useRef<any>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const { FaceMesh } = await import("@mediapipe/face_mesh");

        if (!mounted) return;

        const faceMesh = new FaceMesh({
          locateFile: (file) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: false,
          minDetectionConfidence: 0.2,
          minTrackingConfidence: 0.2,
        });

        faceMesh.onResults((results: any) => {
          if (!mounted) return;

          const detected = results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0;
          setFaceDetected(detected);

          if (canvasRef.current && videoRef.current) {
            const canvas = canvasRef.current;
            const video = videoRef.current;
            
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              
              if (detected) {
                const landmarks = results.multiFaceLandmarks[0];
                
                // Puntos verdes
                ctx.fillStyle = '#00ff00';
                landmarks.forEach((landmark: any) => {
                  const x = landmark.x * canvas.width;
                  const y = landmark.y * canvas.height;
                  ctx.beginPath();
                  ctx.arc(x, y, 1, 0, 2 * Math.PI);
                  ctx.fill();
                });

                // Contorno verde
                ctx.strokeStyle = '#00ff00';
                ctx.lineWidth = 2;
                const faceOval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
                
                ctx.beginPath();
                faceOval.forEach((index, i) => {
                  if (landmarks[index]) {
                    const x = landmarks[index].x * canvas.width;
                    const y = landmarks[index].y * canvas.height;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                  }
                });
                ctx.closePath();
                ctx.stroke();
              }
            }
          }
        });

        faceMeshRef.current = faceMesh;
        setIsLoading(false);
      } catch (e: any) {
        console.error("Error MediaPipe:", e);
        setIsLoading(false);
      }
    }

    init();

    return () => {
      mounted = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  async function processVideo(video: HTMLVideoElement) {
    if (!faceMeshRef.current || !video || video.readyState !== 4) {
      animationFrameRef.current = requestAnimationFrame(() => processVideo(video));
      return;
    }

    try {
      await faceMeshRef.current.send({ image: video });
    } catch (e) {}

    animationFrameRef.current = requestAnimationFrame(() => processVideo(video));
  }

  function startDetection(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
    videoRef.current = video;
    canvasRef.current = canvas;

    const start = () => {
      if (faceMeshRef.current) processVideo(video);
    };

    if (video.readyState >= 2) start();
    else video.addEventListener("loadeddata", start, { once: true });
  }

  function stopDetection() {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setFaceDetected(false);
  }

  return { isLoading, faceDetected, startDetection, stopDetection };
}