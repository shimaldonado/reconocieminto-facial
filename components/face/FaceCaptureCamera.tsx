"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onCaptured: (dataUrl: string) => void; // foto en base64 (dataURL)
};

export default function FaceCaptureCamera({ onCaptured }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // ✅ CAMBIO CLAVE: stream en ref (no state)
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [error, setError] = useState<string>("");

  // ✅ Función única y segura para apagar cámara
  function stopCamera() {
    try {
      const s = streamRef.current;
      if (s) {
        s.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const v = videoRef.current;
      if (v) {
        v.pause?.();
        v.srcObject = null;
      }
    } catch (e: any) {
      console.warn("Error stopping camera:", e?.message ?? e);
    } finally {
      setIsCameraOn(false);
    }
  }

  useEffect(() => {
    // ✅ APAGAR cámara SIEMPRE al salir / desmontar
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startCamera() {
    setError("");
    try {
      // Si ya hay stream, no crear otro
      if (streamRef.current) {
        setIsCameraOn(true);
        return;
      }

      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });

      streamRef.current = s;

      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
      }

      setIsCameraOn(true);
    } catch (e: any) {
      setError("No se pudo acceder a la cámara. Revisa permisos del navegador.");
      setIsCameraOn(false);
      stopCamera();
    }
  }

  function capture() {
    setError("");
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    const w = video.videoWidth;
    const h = video.videoHeight;

    if (!w || !h) {
      setError("La cámara aún no está lista. Intenta de nuevo en 1 segundo.");
      return;
    }

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    onCaptured(dataUrl);

    // ✅ RECOMENDADO: apagar cámara tras capturar (evita que quede prendida)
    stopCamera();
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="border rounded-lg p-3">
        <video
          ref={videoRef}
          className="w-full rounded-md bg-black"
          playsInline
          muted
        />
        {/* canvas oculto para capturar */}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      <div className="flex gap-2">
        {!isCameraOn ? (
          <button
            onClick={startCamera}
            className="px-4 py-2 rounded-md bg-black text-white text-sm"
          >
            Encender cámara
          </button>
        ) : (
          <>
            <button
              onClick={capture}
              className="px-4 py-2 rounded-md bg-black text-white text-sm"
            >
              Tomar foto
            </button>
            <button
              onClick={stopCamera}
              className="px-4 py-2 rounded-md border text-sm"
            >
              Apagar cámara
            </button>
          </>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Nota: aquí todavía no hay “detección de rostro”. En el siguiente paso lo
        mejoramos para bloquear “Tomar foto” hasta detectar cara.
      </p>
    </div>
  );
}
