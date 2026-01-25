"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onFinished: (videoBlob: Blob) => void;
};

export default function InterviewRecorder({ onFinished }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const [error, setError] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    return () => {
      // limpiar al salir
      stopTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopTracks() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function setupCamera() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: true,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsReady(true);
    } catch {
      setError("No se pudo acceder a cámara/micrófono. Revisa permisos del navegador.");
      setIsReady(false);
    }
  }

  function startRecording() {
    setError("");
    if (!streamRef.current) {
      setError("Primero enciende la cámara.");
      return;
    }

    chunksRef.current = [];

    const mimeType =
      MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";

    const recorder = new MediaRecorder(streamRef.current, { mimeType });

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "video/webm" });
      onFinished(blob);
    };

    recorderRef.current = recorder;
    recorder.start(1000); // 1s chunks
    setIsRecording(true);
  }

  function stopRecording() {
    const r = recorderRef.current;
    if (r && r.state !== "inactive") {
      r.stop();
    }
    setIsRecording(false);
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="border rounded-lg p-3">
        <video ref={videoRef} className="w-full rounded-md bg-black" playsInline muted />
      </div>

      <div className="flex flex-wrap gap-2">
        {!isReady ? (
          <button
            onClick={setupCamera}
            className="px-4 py-2 rounded-md bg-black text-white text-sm"
          >
            Encender cámara y micrófono
          </button>
        ) : (
          <>
            {!isRecording ? (
              <button
                onClick={startRecording}
                className="px-4 py-2 rounded-md bg-black text-white text-sm"
              >
                Iniciar grabación
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="px-4 py-2 rounded-md bg-black text-white text-sm"
              >
                Detener grabación
              </button>
            )}

            <button
              onClick={() => {
                stopRecording();
                stopTracks();
                setIsReady(false);
              }}
              className="px-4 py-2 rounded-md border text-sm"
            >
              Apagar cámara
            </button>
          </>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Tip: inicia la grabación y luego cambia preguntas con “Siguiente” sin detener el video.
      </p>
    </div>
  );
}
