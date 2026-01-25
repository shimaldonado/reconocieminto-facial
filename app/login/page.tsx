"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import { FadeIn } from "@/components/ui/Motion";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { interviewService } from "@/services/interview.service";
import { scheduleService } from "@/services/schedule.service";
import { useFaceDetection } from "@/src/hooks/useFaceDetection";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "face">("email");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);

  const { isLoading: modelLoading, faceDetected, startDetection, stopDetection } = useFaceDetection();

  function stopCamera() {
    try {
      stopDetection();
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
      console.warn("stopCamera error", e);
    } finally {
      setIsCameraOn(false);
    }
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) {
      setMessage("❌ Ingresa tu correo electrónico");
      return;
    }
    setStep("face");
  }

  async function startCamera() {
    setMessage("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
      
      streamRef.current = s;

      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play();
      }

      setIsCameraOn(true);
      
      setTimeout(() => {
        if (videoRef.current && canvasRef.current && !modelLoading) {
          startDetection(videoRef.current, canvasRef.current);
        }
      }, 500);
      
    } catch (e: any) {
      setMessage("❌ No se pudo acceder a la cámara.");
      stopCamera();
    }
  }

  function captureVideoFrame(): string | null {
  const video = videoRef.current;
  if (!video || !video.videoWidth || !video.videoHeight) {
    console.error("❌ Video no listo");
    return null;
  }

  const canvas = document.createElement("canvas");
  
  // ✅ MEJORA CRÍTICA: Usar dimensiones mayores
  const targetSize = 640; // Aumentado de 480 a 640
  canvas.width = targetSize;
  canvas.height = targetSize;

  const ctx = canvas.getContext("2d", { 
    alpha: false,
    willReadFrequently: false 
  });
  
  if (!ctx) return null;

  // ✅ Centro del rostro (crop cuadrado)
  const w = video.videoWidth;
  const h = video.videoHeight;
  const size = Math.min(w, h);
  const sx = (w - size) / 2;
  const sy = (h - size) / 2;

  // ✅ Calidad máxima
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  // Dibujar
  ctx.drawImage(video, sx, sy, size, size, 0, 0, targetSize, targetSize);

  // ✅ PNG para MEJOR calidad (sin compresión JPEG)
  const dataUrl = canvas.toDataURL("image/png");
  
  console.log("📸 Imagen capturada:", {
    tamañoKB: Math.round(dataUrl.length / 1024),
    dimensiones: `${canvas.width}x${canvas.height}`,
  });

  return dataUrl;
}

  async function verifyFace() {
    setMessage("");
    setLoading(true);

    const dataUrl = captureVideoFrame();
    if (!dataUrl) {
      setMessage("❌ Error capturando imagen");
      setLoading(false);
      return;
    }

    try {
      const result = await interviewService.verifyFace({
        candidate_email: email,
        photo_base64: dataUrl,
      });

      if (!result.verified) {
        setMessage(`❌ ${result.message}. Similitud: ${(result.similarity * 100).toFixed(1)}%`);
        return;
      }

      setMessage(`✅ Verificación exitosa (${(result.similarity * 100).toFixed(1)}%)`);

      localStorage.setItem("candidate_email", email);
      localStorage.removeItem("interview_id");
      localStorage.removeItem("candidate_photo_ok");
      localStorage.removeItem("candidate_photo");

      try {
        const mb = await scheduleService.getMyBooking(email);
        if (mb?.hasBooking && mb.date && mb.time) {
          localStorage.setItem("interview_date", mb.date);
          localStorage.setItem("interview_time", mb.time.slice(0, 5));
          localStorage.setItem("candidate_photo_ok", "1");
          
          stopCamera();
          setTimeout(() => router.push("/interview/setup"), 1000);
          return;
        }
      } catch (e) {}

      stopCamera();
      setTimeout(() => router.push("/schedule"), 1000);
      
    } catch (e: any) {
      setMessage(`❌ Error: ${e?.message ?? "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <FadeIn>
        <Card className="max-w-md w-full space-y-4 shadow-sm">
          <h1 className="text-2xl font-semibold">Iniciar sesión</h1>
          <p className="text-sm text-gray-600">
            {step === "email" ? "Ingresa tu correo" : "Verifica tu identidad"}
          </p>

          {step === "email" ? (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium">Correo electrónico</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                />
              </div>
              <Button type="submit" className="w-full">Continuar</Button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="border-2 rounded-lg overflow-hidden bg-black">
                <div className="relative w-full aspect-video">
                  <video 
                    ref={videoRef} 
                    className="absolute inset-0 w-full h-full object-cover" 
                    playsInline 
                    muted 
                  />
                  <canvas 
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />
                  
                  {isCameraOn && (
                    <div className="absolute top-3 right-3 bg-black/70 px-3 py-1 rounded-full">
                      <span className={`text-sm font-semibold ${faceDetected ? 'text-green-400' : 'text-red-400'}`}>
                        {faceDetected ? '✓ Rostro detectado' : '● Sin rostro'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {modelLoading && (
                <div className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg">
                  Cargando detector facial...
                </div>
              )}

              <div className="flex gap-2">
                {!isCameraOn ? (
                  <Button onClick={startCamera} className="w-full">
                    🎥 Encender cámara
                  </Button>
                ) : (
                  <>
                    <Button 
                      onClick={verifyFace} 
                      disabled={loading} 
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      {loading ? "Verificando..." : "✓ Verificar rostro"}
                    </Button>
                    <Button onClick={stopCamera} variant="outline">
                      Apagar
                    </Button>
                  </>
                )}
              </div>

              <Button variant="outline" onClick={() => { stopCamera(); setStep("email"); }} className="w-full">
                ← Volver
              </Button>
            </div>
          )}

          {message && (
            <div className={`text-sm p-3 rounded-lg ${message.startsWith("❌") ? "text-red-700 bg-red-50" : "text-green-700 bg-green-50"}`}>
              {message}
            </div>
          )}

          <p className="text-sm text-center">
            ¿No tienes cuenta? <Link href="/register" className="underline">Regístrate</Link>
          </p>
        </Card>
      </FadeIn>
    </main>
  );
}