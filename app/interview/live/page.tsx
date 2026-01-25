"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { FadeIn } from "@/components/ui/Motion";
import { interviewService, InterviewQuestions } from "@/services/interview.service";
import { analyzeEmotionFrame, calculateAverageEmotions, EmotionAnalysis } from "@/services/emotion-analysis.service";
import { VoiceAnalyzer, VoiceAnalysisResult } from "@/services/voice-analysis.service";
import { useTTS } from "@/src/hooks/useTTS";

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center px-2 py-1 rounded border text-xs bg-gray-50">
      {children}
    </span>
  );
}

export default function InterviewLivePage() {
  const router = useRouter();
  const sp = useSearchParams();
  const interviewIdStr = sp.get("interviewId");
  const interviewId = useMemo(() => {
    const n = Number(interviewIdStr);
    return Number.isFinite(n) ? n : null;
  }, [interviewIdStr]);

  const [data, setData] = useState<InterviewQuestions | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);

  // ✅ VIDEO EN VIVO
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  // ✅ TRANSCRIPCIÓN EN TIEMPO REAL (Compañero 3)
  const [currentTranscript, setCurrentTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const voiceAnalyzerRef = useRef<VoiceAnalyzer | null>(null);
  const [voiceMetrics, setVoiceMetrics] = useState<VoiceAnalysisResult | null>(null);

  // ✅ ANÁLISIS DE EMOCIONES
  const [emotionHistory, setEmotionHistory] = useState<EmotionAnalysis[]>([]);
  const [currentEmotion, setCurrentEmotion] = useState<EmotionAnalysis | null>(null);
  const emotionIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!interviewId) {
      setLoading(false);
      setMsg("❌ interviewId inválido.");
      return;
    }

    let mounted = true;
    (async () => {
      setLoading(true);
      setMsg("");
      try {
        const d = await interviewService.getQuestions(interviewId);
        if (mounted) {
          setData(d);
          setCurrentIndex(0);
        }
      } catch (e: any) {
        setMsg(`❌ No se pudieron cargar preguntas: ${e?.message ?? "Error"}`);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
      stopCamera();
      stopEmotionAnalysis();
      stopVoiceAnalysis();
    };
  }, [interviewId]);

  // ✅ TTS (Text-to-Speech)
  const { supported: ttsSupported, speak, cancel } = useTTS({
    lang: data?.language === "en" ? "en-US" : "es-ES",
    rate: 1,
  });

  const questions = data?.questions ?? [];
  const current = questions[currentIndex];

  useEffect(() => {
    if (!current?.question) return;
    speak(current.question);
  }, [currentIndex, current?.question, speak]);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setMsg("✅ Cámara lista. Presiona 'Iniciar grabación'");
    } catch (e: any) {
      setMsg(`❌ No se pudo acceder a cámara: ${e?.message}`);
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setIsRecording(false);
    stopEmotionAnalysis();
  }

  function captureVideoFrame(): string | null {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  function startEmotionAnalysis() {
    if (emotionIntervalRef.current) return;

    emotionIntervalRef.current = setInterval(async () => {
      const frame = captureVideoFrame();
      if (!frame) return;

      try {
        const emotions = await analyzeEmotionFrame(frame);
        console.log("🎭 Emoción detectada:", emotions); 
        setCurrentEmotion(emotions);
        setEmotionHistory((prev) => [...prev, emotions]);
      } catch (error) {
        console.error("Error analizando emoción:", error);
      }
    }, 3000);

    console.log("🎭 Análisis de emociones iniciado");
  }

  function stopEmotionAnalysis() {
    if (emotionIntervalRef.current) {
      clearInterval(emotionIntervalRef.current);
      emotionIntervalRef.current = null;
    }
  }

  async function startVoiceAnalysis() {
    try {
      const analyzer = new VoiceAnalyzer(); // ✅ Usa .env automáticamente
      voiceAnalyzerRef.current = analyzer;

      await analyzer.start(
        (transcript: string, isFinal: boolean) => {
          if (isFinal) {
            setFinalTranscript((prev) => prev + " " + transcript);
            setCurrentTranscript("");
          } else {
            setCurrentTranscript(transcript);
          }
        },
        (result: VoiceAnalysisResult) => {
          console.log("📊 Resultado de análisis de voz:", result);
          setVoiceMetrics(result);
        }
      );

      console.log("🎤 Análisis de voz iniciado");
    } catch (error: any) {
      console.error("Error iniciando análisis de voz:", error);
      setMsg(`⚠️ No se pudo conectar al servidor de voz: ${error.message}`);
    }
  }

  async function stopVoiceAnalysis() {
    if (voiceAnalyzerRef.current) {
      await voiceAnalyzerRef.current.stop();
      voiceAnalyzerRef.current = null;
      console.log("🎤 Análisis de voz detenido");
    }
  }

  async function startRecording() {
    if (!cameraReady) {
      setMsg("❌ Primero enciende la cámara");
      return;
    }

    setIsRecording(true);
    setCurrentTranscript("");
    setFinalTranscript("");
    setEmotionHistory([]);
    setVoiceMetrics(null);

    startEmotionAnalysis();
    await startVoiceAnalysis();

    setMsg("🔴 Grabando... Responde la pregunta actual");
  }

  async function stopRecording() {
    setIsRecording(false);
    stopEmotionAnalysis();
    await stopVoiceAnalysis();
    setMsg("⏸️ Grabación pausada");
  }

  async function saveCurrentQuestionAnalysis() {
    if (!interviewId || !current) return;

    try {
      const avgEmotions = calculateAverageEmotions(emotionHistory);

      const speechAnalysis = voiceMetrics
        ? {
            comunicacion: voiceMetrics.comunicacion,
            confianza: voiceMetrics.confianza,
            claridad: voiceMetrics.claridad,
            profesionalismo: voiceMetrics.profesionalismo,
          }
        : {
            comunicacion: 0,
            confianza: 0,
            claridad: 0,
            profesionalismo: 0,
          };

      const fullTranscript = (finalTranscript + " " + currentTranscript).trim();
      
      await interviewService.saveQuestionAnalysis({
        interview_id: interviewId,
        question_order: current.order,
        transcription: fullTranscript || voiceMetrics?.transcripcion || "",
        emotion_analysis: avgEmotions,
        speech_analysis: speechAnalysis,
      });

      console.log(`✅ Análisis guardado para pregunta ${current.order}`);
    } catch (e: any) {
      console.error("Error guardando análisis:", e);
    }
  }

  async function nextQuestion() {
    if (!isRecording) {
      setMsg("❌ Debes estar grabando para pasar a la siguiente pregunta");
      return;
    }

    await saveCurrentQuestionAnalysis();

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setCurrentTranscript("");
      setFinalTranscript("");
      setEmotionHistory([]);
      setCurrentEmotion(null);
      setVoiceMetrics(null);
      setMsg("✅ Siguiente pregunta. La grabación continúa...");
    } else {
      setMsg("✅ Última pregunta completada");
    }
  }

  // ✅ ARREGLADO: Generar reporte final al terminar
  async function finishInterview() {
    if (!interviewId) return;

    stopRecording();
    await saveCurrentQuestionAnalysis();
    stopCamera();
    cancel();

    try {
      setMsg("⏳ Generando reporte final...");

      // ✅ PASO 1: Calcular promedios de todas las preguntas
      const avgVoice = voiceMetrics
        ? {
            comunicacion: voiceMetrics.comunicacion,
            confianza: voiceMetrics.confianza,
            claridad: voiceMetrics.claridad,
            profesionalismo: voiceMetrics.profesionalismo,
          }
        : { comunicacion: 50, confianza: 50, claridad: 50, profesionalismo: 50 };

      const avgEmotions = calculateAverageEmotions(emotionHistory);

      // ✅ PASO 2: Preparar features para el LLM
      const features = {
        voice_metrics: avgVoice,
        emotion_metrics: {
          neutral: avgEmotions.neutral,
          happy: avgEmotions.happy,
          fear: avgEmotions.fear,
        },
        interview_metadata: {
          role: data?.role || "Unknown",
          seniority: data?.seniority || "Unknown",
          language: data?.language || "es",
          total_questions: questions.length,
        },
      };

      // ✅ PASO 3: Generar resumen de transcripción
      const transcriptSummary = finalTranscript.slice(0, 500); // Primeros 500 chars

      // ✅ PASO 4: Llamar al endpoint /interview/report
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const response = await fetch(`${API_URL}/interview/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interview_id: interviewId,
          features,
          transcript_summary: transcriptSummary,
        }),
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      console.log("✅ Reporte generado exitosamente");
      setMsg("✅ Reporte generado. Redirigiendo a resultados...");

      // ✅ PASO 5: Redirigir a resultados
      setTimeout(() => {
        router.push(`/results?interviewId=${interviewId}`);
      }, 1000);

    } catch (e: any) {
      console.error("Error generando reporte:", e);
      setMsg(`❌ Error generando reporte: ${e?.message}`);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen p-6">
        <div className="max-w-6xl mx-auto">
          <p className="text-2xl text-cyan-400 font-semibold animate-pulse">Cargando entrevista...</p>
        </div>
      </main>
    );
  }

  if (msg.startsWith("❌") && !data) {
    return (
      <main className="min-h-screen p-6">
        <div className="max-w-6xl mx-auto">
          <Card>
            <p className="text-base text-red-400 font-medium">{msg}</p>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-linear-to-r from-cyan-400 to-blue-500">
              Entrevista en vivo
            </h1>
            <p className="text-base text-cyan-300 mt-1 font-medium">
              Video + análisis de emociones + análisis de voz en tiempo real
            </p>
          </div>
          <Button variant="outline" onClick={() => router.push("/interview/setup")}>
            Cancelar
          </Button>
        </div>

        {msg && (
          <FadeIn>
            <Card className="shadow-lg border-2 border-cyan-500/30 bg-slate-800/50 backdrop-blur-sm">
              <p className={msg.startsWith("❌") ? "text-base text-red-400 font-medium" : "text-base text-emerald-400 font-medium"}>
                {msg}
              </p>
            </Card>
          </FadeIn>
        )}

        <FadeIn>
          <div className="grid lg:grid-cols-3 gap-4">
            {/* PANEL PRINCIPAL: VIDEO + PREGUNTA */}
            <Card className="lg:col-span-2 space-y-3 shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
              <div className="flex flex-wrap gap-2">
                <Badge>Interview ID: {data?.interview_id}</Badge>
                <Badge>{data?.role}</Badge>
                <Badge>{data?.seniority}</Badge>
                <Badge>{data?.type}</Badge>
              </div>

              {/* VIDEO */}
              <div className="border-2 border-cyan-500/30 rounded-xl p-3 bg-black shadow-lg shadow-cyan-500/20">
                <video ref={videoRef} className="w-full rounded-lg" playsInline muted />
              </div>

              <div className="flex gap-2">
                {!cameraReady ? (
                  <Button onClick={startCamera}>Encender cámara</Button>
                ) : (
                  <>
                    {!isRecording ? (
                      <Button onClick={startRecording} className="btn-primary">
                        🔴 Iniciar grabación
                      </Button>
                    ) : (
                      <Button onClick={stopRecording} variant="outline">
                        ⏸️ Pausar grabación
                      </Button>
                    )}
                    <Button onClick={stopCamera} variant="outline">
                      Apagar cámara
                    </Button>
                  </>
                )}
              </div>

              {/* PREGUNTA ACTUAL */}
              <div className="border-2 border-blue-500/30 rounded-xl p-5 bg-linear-to-br from-slate-700 to-slate-800 shadow-lg">
                <div className="flex items-center justify-between mb-3 gap-2">
                  <div className="text-base text-cyan-300 font-semibold">
                    Pregunta {currentIndex + 1} de {questions.length}
                  </div>

                  <div className="flex gap-2">
                    {ttsSupported && current?.question && (
                      <>
                        <Button variant="outline" onClick={() => speak(current.question)}>
                          🔊 Repetir
                        </Button>
                        <Button variant="outline" onClick={cancel}>
                          🔇 Silenciar
                        </Button>
                      </>
                    )}

                    {current && (
                      <div className="flex gap-2">
                        <Badge>{current.tag}</Badge>
                        <Badge>{current.difficulty}</Badge>
                      </div>
                    )}
                  </div>
                </div>

                {current ? (
                  <p className="text-lg text-white leading-relaxed font-medium">{current.question}</p>
                ) : (
                  <p className="text-base text-gray-400">No hay preguntas.</p>
                )}
              </div>

              {/* TRANSCRIPCIÓN */}
              {isRecording && (
                <div className="border-2 border-blue-400/40 rounded-xl p-4 bg-linear-to-br from-blue-900/30 to-blue-800/30 shadow-lg backdrop-blur-sm">
                  <div className="text-base font-semibold mb-2 text-blue-300">🎤 Transcripción en tiempo real:</div>
                  <p className="text-base text-white leading-relaxed">
                    <strong className="text-blue-200">{finalTranscript}</strong>{" "}
                    <span className="text-blue-400/60 italic">{currentTranscript}</span>
                  </p>
                </div>
              )}

              {/* EMOCIONES */}
              {isRecording && currentEmotion && (
                <div className="border-2 border-purple-400/40 rounded-xl p-4 bg-linear-to-br from-purple-900/30 to-purple-800/30 shadow-lg backdrop-blur-sm">
                  <div className="text-base font-semibold mb-3 text-purple-300">😊 Emociones detectadas:</div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm text-purple-200">
                      <span className="font-medium">Neutral:</span>
                      <span className="font-mono font-bold">{(currentEmotion.neutral * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
                      <div
                        className="h-3 bg-linear-to-r from-blue-400 to-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${currentEmotion.neutral * 100}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-sm text-purple-200">
                      <span className="font-medium">Feliz:</span>
                      <span className="font-mono font-bold">{(currentEmotion.happy * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
                      <div
                        className="h-3 bg-linear-to-r from-green-400 to-green-600 rounded-full transition-all duration-300"
                        style={{ width: `${currentEmotion.happy * 100}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-sm text-purple-200">
                      <span className="font-medium">Miedo/Estrés:</span>
                      <span className="font-mono font-bold">{(currentEmotion.fear * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
                      <div
                        className="h-3 bg-linear-to-r from-orange-400 to-orange-600 rounded-full transition-all duration-300"
                        style={{ width: `${currentEmotion.fear * 100}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-sm text-purple-300 mt-3 font-medium">
                    Análisis: {emotionHistory.length} frames capturados
                  </p>
                </div>
              )}

              {/* MÉTRICAS DE VOZ */}
              {voiceMetrics && (
                <div className="border-2 border-green-400/40 rounded-xl p-4 bg-linear-to-br from-green-900/30 to-green-800/30 shadow-lg backdrop-blur-sm">
                  <div className="text-base font-semibold mb-3 text-green-300">🎤 Análisis de voz:</div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="text-green-200">
                      <span className="font-semibold">Comunicación:</span>{" "}
                      <span className="text-green-400 font-bold">{voiceMetrics.comunicacion.toFixed(1)}%</span>
                    </div>
                    <div className="text-green-200">
                      <span className="font-semibold">Confianza:</span>{" "}
                      <span className="text-green-400 font-bold">{voiceMetrics.confianza.toFixed(1)}%</span>
                    </div>
                    <div className="text-green-200">
                      <span className="font-semibold">Claridad:</span>{" "}
                      <span className="text-green-400 font-bold">{voiceMetrics.claridad.toFixed(1)}%</span>
                    </div>
                    <div className="text-green-200">
                      <span className="font-semibold">Profesionalismo:</span>{" "}
                      <span className="text-green-400 font-bold">{voiceMetrics.profesionalismo.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* NAVEGACIÓN */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="text-sm text-cyan-300 font-medium">
                  Al pasar de pregunta, se guarda el análisis automáticamente
                </div>
                <div className="flex gap-2">
                  {currentIndex < questions.length - 1 ? (
                    <Button onClick={nextQuestion} disabled={!isRecording}>
                      Siguiente pregunta →
                    </Button>
                  ) : (
                    <Button onClick={finishInterview} className="btn-secondary">
                      Finalizar entrevista ✓
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {/* PANEL LATERAL: LISTA DE PREGUNTAS */}
            <Card className="space-y-3 shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-cyan-400">Listado</h2>
                <Badge>{questions.length} preguntas</Badge>
              </div>
              <div className="space-y-2">
                {questions.map((q, i) => {
                  const active = i === currentIndex;
                  const answered = i < currentIndex;
                  return (
                    <div
                      key={q.order}
                      className={[
                        "w-full text-left border-2 rounded-xl p-3 text-sm transition-all duration-200 hover:scale-[1.02] cursor-pointer",
                        active
                          ? "bg-linear-to-br from-blue-600/30 to-blue-700/30 border-blue-400 shadow-lg shadow-blue-500/20"
                          : answered
                          ? "bg-linear-to-br from-green-600/20 to-green-700/20 border-green-500/40"
                          : "bg-slate-700/50 border-slate-600 hover:border-slate-500",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-semibold ${active ? 'text-cyan-300' : answered ? 'text-green-300' : 'text-gray-300'}`}>
                          {answered ? "✓ " : active ? "▶ " : ""}
                          Pregunta {q.order}
                        </span>
                        <span className={`text-xs px-2 py-1 rounded ${active ? 'bg-blue-500/30 text-blue-200' : 'bg-slate-600/50 text-gray-400'}`}>
                          {q.difficulty}
                        </span>
                      </div>
                      <div className={`text-xs mt-1 line-clamp-2 ${active ? 'text-blue-200' : answered ? 'text-green-200' : 'text-gray-400'}`}>
                        {q.question}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </FadeIn>
      </div>
    </main>
  );
}
























// "use client";

// import { useEffect, useMemo, useRef, useState } from "react";
// import { useRouter, useSearchParams } from "next/navigation";
// import Card from "@/components/ui/Card";
// import Button from "@/components/ui/Button";
// import { FadeIn } from "@/components/ui/Motion";
// import { interviewService, InterviewQuestions } from "@/services/interview.service";
// import { analyzeEmotionFrame, calculateAverageEmotions, EmotionAnalysis } from "@/services/emotion-analysis.service";
// import { VoiceAnalyzer, VoiceAnalysisResult } from "@/services/voice-analysis.service";
// import { useTTS } from "@/src/hooks/useTTS";

// function Badge({ children }: { children: React.ReactNode }) {
//   return (
//     <span className="inline-flex items-center px-2 py-1 rounded border text-xs bg-gray-50">
//       {children}
//     </span>
//   );
// }

// export default function InterviewLivePage() {
//   const router = useRouter();
//   const sp = useSearchParams();
//   const interviewIdStr = sp.get("interviewId");
//   const interviewId = useMemo(() => {
//     const n = Number(interviewIdStr);
//     return Number.isFinite(n) ? n : null;
//   }, [interviewIdStr]);

//   const [data, setData] = useState<InterviewQuestions | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [msg, setMsg] = useState("");
//   const [currentIndex, setCurrentIndex] = useState(0);

//   // ✅ VIDEO EN VIVO
//   const videoRef = useRef<HTMLVideoElement | null>(null);
//   const streamRef = useRef<MediaStream | null>(null);
//   const [isRecording, setIsRecording] = useState(false);
//   const [cameraReady, setCameraReady] = useState(false);

//   // ✅ TRANSCRIPCIÓN EN TIEMPO REAL (Compañero 3)
//   const [currentTranscript, setCurrentTranscript] = useState("");
//   const [finalTranscript, setFinalTranscript] = useState("");
//   const voiceAnalyzerRef = useRef<VoiceAnalyzer | null>(null);
//   const [voiceMetrics, setVoiceMetrics] = useState<VoiceAnalysisResult | null>(null);

//   // ✅ ANÁLISIS DE EMOCIONES
//   const [emotionHistory, setEmotionHistory] = useState<EmotionAnalysis[]>([]);
//   const [currentEmotion, setCurrentEmotion] = useState<EmotionAnalysis | null>(null);
//   const emotionIntervalRef = useRef<NodeJS.Timeout | null>(null);

//   useEffect(() => {
//     if (!interviewId) {
//       setLoading(false);
//       setMsg("❌ interviewId inválido.");
//       return;
//     }

//     let mounted = true;
//     (async () => {
//       setLoading(true);
//       setMsg("");
//       try {
//         const d = await interviewService.getQuestions(interviewId);
//         if (mounted) {
//           setData(d);
//           setCurrentIndex(0);
//         }
//       } catch (e: any) {
//         setMsg(`❌ No se pudieron cargar preguntas: ${e?.message ?? "Error"}`);
//       } finally {
//         if (mounted) setLoading(false);
//       }
//     })();

//     return () => {
//       mounted = false;
//       stopCamera();
//       stopEmotionAnalysis();
//       stopVoiceAnalysis();
//     };
//   }, [interviewId]);

//   // ✅ TTS (Text-to-Speech)
//   const { supported: ttsSupported, speak, cancel } = useTTS({
//     lang: data?.language === "en" ? "en-US" : "es-ES",
//     rate: 1,
//   });

//   const questions = data?.questions ?? [];
//   const current = questions[currentIndex];

//   useEffect(() => {
//     if (!current?.question) return;
//     speak(current.question);
//   }, [currentIndex, current?.question, speak]);

//   async function startCamera() {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: { facingMode: "user" },
//         audio: false, // ✅ Audio lo maneja VoiceAnalyzer
//       });

//       streamRef.current = stream;
//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         await videoRef.current.play();
//       }
//       setCameraReady(true);
//       setMsg("✅ Cámara lista. Presiona 'Iniciar grabación'");
//     } catch (e: any) {
//       setMsg(`❌ No se pudo acceder a cámara: ${e?.message}`);
//     }
//   }

//   function stopCamera() {
//     if (streamRef.current) {
//       streamRef.current.getTracks().forEach((t) => t.stop());
//       streamRef.current = null;
//     }
//     setCameraReady(false);
//     setIsRecording(false);
//     stopEmotionAnalysis();
//   }

//   function captureVideoFrame(): string | null {
//     const video = videoRef.current;
//     if (!video || !video.videoWidth) return null;

//     const canvas = document.createElement("canvas");
//     canvas.width = video.videoWidth;
//     canvas.height = video.videoHeight;
//     const ctx = canvas.getContext("2d");
//     if (!ctx) return null;

//     ctx.drawImage(video, 0, 0);
//     return canvas.toDataURL("image/jpeg", 0.8);
//   }

//   function startEmotionAnalysis() {
//     if (emotionIntervalRef.current) return;

//     emotionIntervalRef.current = setInterval(async () => {
//       const frame = captureVideoFrame();
//       if (!frame) return;

//       try {
//         const emotions = await analyzeEmotionFrame(frame);
//         console.log("🎭 Emoción detectada:", emotions); 
//         setCurrentEmotion(emotions);
//         setEmotionHistory((prev) => [...prev, emotions]);
//       } catch (error) {
//         console.error("Error analizando emoción:", error);
//       }
//     }, 3000);

//     console.log("🎭 Análisis de emociones iniciado");
//   }

//   function stopEmotionAnalysis() {
//     if (emotionIntervalRef.current) {
//       clearInterval(emotionIntervalRef.current);
//       emotionIntervalRef.current = null;
//     }
//   }

//   // ✅ ANÁLISIS DE VOZ (Compañero 3)
//   async function startVoiceAnalysis() {
//     try {
//       // ✅ Usar la URL del compañero
//       const WS_URL = process.env.NEXT_PUBLIC_VOICE_API_URL || "ws://26.217.38.161:8003";
//       const analyzer = new VoiceAnalyzer(`${WS_URL}/ws/transcribe`);
//       voiceAnalyzerRef.current = analyzer;
//       await analyzer.start(
//         // Callback de transcripción
//         (transcript: string, isFinal: boolean) => {
//           if (isFinal) {
//             setFinalTranscript((prev) => prev + " " + transcript);
//             setCurrentTranscript(""); // Limpiar texto temporal
//           } else {
//             setCurrentTranscript(transcript); // Mostrar en gris
//           }
//         },
//         // Callback de resultado final
//         (result: VoiceAnalysisResult) => {
//           console.log("📊 Resultado de análisis de voz:", result);
//           setVoiceMetrics(result);
//         }
//       );

//       console.log("🎤 Análisis de voz iniciado");
//     } catch (error: any) {
//       console.error("Error iniciando análisis de voz:", error);
//       setMsg(`⚠️ No se pudo conectar al servidor de voz: ${error.message}`);
//     }
//   }

//   async function stopVoiceAnalysis() {
//     if (voiceAnalyzerRef.current) {
//       await voiceAnalyzerRef.current.stop();
//       voiceAnalyzerRef.current = null;
//       console.log("🎤 Análisis de voz detenido");
//     }
//   }

//   async function startRecording() {
//     if (!cameraReady) {
//       setMsg("❌ Primero enciende la cámara");
//       return;
//     }

//     setIsRecording(true);
//     setCurrentTranscript("");
//     setFinalTranscript("");
//     setEmotionHistory([]);
//     setVoiceMetrics(null);

//     startEmotionAnalysis();
//     await startVoiceAnalysis();

//     setMsg("🔴 Grabando... Responde la pregunta actual");
//   }

//   async function stopRecording() {
//     setIsRecording(false);
//     stopEmotionAnalysis();
//     await stopVoiceAnalysis();
//     setMsg("⏸️ Grabación pausada");
//   }

//   async function saveCurrentQuestionAnalysis() {
//     if (!interviewId || !current) return;

//     try {
//       const avgEmotions = calculateAverageEmotions(emotionHistory);

//       // ✅ Usar métricas reales del Compañero 3
//       const speechAnalysis = voiceMetrics
//         ? {
//             comunicacion: voiceMetrics.comunicacion,
//             confianza: voiceMetrics.confianza,
//             claridad: voiceMetrics.claridad,
//             profesionalismo: voiceMetrics.profesionalismo,
//           }
//         : {
//             comunicacion: 0,
//             confianza: 0,
//             claridad: 0,
//             profesionalismo: 0,
//           };

//       const fullTranscript = (finalTranscript + " " + currentTranscript).trim();
//       console.log("💾 Guardando análisis:", { // ✅ DEBUG
//       avgEmotions,
//       speechAnalysis,
//       transcription: fullTranscript
//       });
      
//       await interviewService.saveQuestionAnalysis({
//         interview_id: interviewId,
//         question_order: current.order,
//         transcription: fullTranscript || voiceMetrics?.transcripcion || "",
//         emotion_analysis: avgEmotions,
//         speech_analysis: speechAnalysis,
//       });

//       console.log(`✅ Análisis guardado para pregunta ${current.order}`);
//       console.log("😊 Emociones promedio:", avgEmotions);
//       console.log("🎤 Métricas de voz:", speechAnalysis);
//       console.log("📝 Transcripción:", fullTranscript);
//     } catch (e: any) {
//       console.error("Error guardando análisis:", e);
//     }
//   }

//   async function nextQuestion() {
//     if (!isRecording) {
//       setMsg("❌ Debes estar grabando para pasar a la siguiente pregunta");
//       return;
//     }

//     await saveCurrentQuestionAnalysis();

//     if (currentIndex < questions.length - 1) {
//       setCurrentIndex((i) => i + 1);
//       setCurrentTranscript("");
//       setFinalTranscript("");
//       setEmotionHistory([]);
//       setCurrentEmotion(null);
//       setVoiceMetrics(null);
//       setMsg("✅ Siguiente pregunta. La grabación continúa...");
//     } else {
//       setMsg("✅ Última pregunta completada");
//     }
//   }

//   async function finishInterview() {
//     stopRecording();
//     await saveCurrentQuestionAnalysis();

//     stopCamera();
//     cancel();

//     try {
//       setMsg("⏳ Generando reporte final...");
//       router.push(`/results?interviewId=${interviewId}`);
//     } catch (e: any) {
//       setMsg(`❌ Error generando reporte: ${e?.message}`);
//     }
//   }

//   if (loading) {
//     return (
//       <main className="min-h-screen p-6">
//         <div className="max-w-6xl mx-auto">
//           <p className="text-2xl text-cyan-400 font-semibold animate-pulse">Cargando entrevista...</p>
//         </div>
//       </main>
//     );
//   }

//   if (msg.startsWith("❌") && !data) {
//     return (
//       <main className="min-h-screen p-6">
//         <div className="max-w-6xl mx-auto">
//           <Card>
//             <p className="text-base text-red-400 font-medium">{msg}</p>
//           </Card>
//         </div>
//       </main>
//     );
//   }

//   return (
//     <main className="min-h-screen p-6">
//       <div className="max-w-6xl mx-auto space-y-4">
//         <div className="flex items-center justify-between gap-3">
//           <div>
//             <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-linear-to-r from-cyan-400 to-blue-500">
//               Entrevista en vivo
//             </h1>
//             <p className="text-base text-cyan-300 mt-1 font-medium">
//               Video + análisis de emociones + análisis de voz en tiempo real
//             </p>
//           </div>
//           <Button variant="outline" onClick={() => router.push("/interview/setup")}>
//             Cancelar
//           </Button>
//         </div>

//         {msg && (
//           <FadeIn>
//             <Card className="shadow-lg border-2 border-cyan-500/30 bg-slate-800/50 backdrop-blur-sm">
//               <p className={msg.startsWith("❌") ? "text-base text-red-400 font-medium" : "text-base text-emerald-400 font-medium"}>
//                 {msg}
//               </p>
//             </Card>
//           </FadeIn>
//         )}

//         <FadeIn>
//           <div className="grid lg:grid-cols-3 gap-4">
//             {/* PANEL PRINCIPAL: VIDEO + PREGUNTA */}
//             <Card className="lg:col-span-2 space-y-3 shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
//               <div className="flex flex-wrap gap-2">
//                 <Badge>Interview ID: {data?.interview_id}</Badge>
//                 <Badge>{data?.role}</Badge>
//                 <Badge>{data?.seniority}</Badge>
//                 <Badge>{data?.type}</Badge>
//               </div>

//               {/* VIDEO */}
//               <div className="border-2 border-cyan-500/30 rounded-xl p-3 bg-black shadow-lg shadow-cyan-500/20">
//                 <video ref={videoRef} className="w-full rounded-lg" playsInline muted />
//               </div>

//               <div className="flex gap-2">
//                 {!cameraReady ? (
//                   <Button onClick={startCamera}>Encender cámara</Button>
//                 ) : (
//                   <>
//                     {!isRecording ? (
//                       <Button onClick={startRecording} className="btn-primary">
//                         🔴 Iniciar grabación
//                       </Button>
//                     ) : (
//                       <Button onClick={stopRecording} variant="outline">
//                         ⏸️ Pausar grabación
//                       </Button>
//                     )}
//                     <Button onClick={stopCamera} variant="outline">
//                       Apagar cámara
//                     </Button>
//                   </>
//                 )}
//               </div>

//               {/* PREGUNTA ACTUAL */}
//               <div className="border-2 border-blue-500/30 rounded-xl p-5 bg-linear-to-br from-slate-700 to-slate-800 shadow-lg">
//                 <div className="flex items-center justify-between mb-3 gap-2">
//                   <div className="text-base text-cyan-300 font-semibold">
//                     Pregunta {currentIndex + 1} de {questions.length}
//                   </div>

//                   <div className="flex gap-2">
//                     {ttsSupported && current?.question && (
//                       <>
//                         <Button variant="outline" onClick={() => speak(current.question)}>
//                           🔊 Repetir
//                         </Button>
//                         <Button variant="outline" onClick={cancel}>
//                           🔇 Silenciar
//                         </Button>
//                       </>
//                     )}

//                     {current && (
//                       <div className="flex gap-2">
//                         <Badge>{current.tag}</Badge>
//                         <Badge>{current.difficulty}</Badge>
//                       </div>
//                     )}
//                   </div>
//                 </div>

//                 {current ? (
//                   <p className="text-lg text-white leading-relaxed font-medium">{current.question}</p>
//                 ) : (
//                   <p className="text-base text-gray-400">No hay preguntas.</p>
//                 )}
//               </div>

//               {/* ✅ TRANSCRIPCIÓN EN TIEMPO REAL */}
//               {isRecording && (
//                 <div className="border-2 border-blue-400/40 rounded-xl p-4 bg-linear-to-br from-blue-900/30 to-blue-800/30 shadow-lg backdrop-blur-sm">
//                   <div className="text-base font-semibold mb-2 text-blue-300">🎤 Transcripción en tiempo real:</div>
//                   <p className="text-base text-white leading-relaxed">
//                     <strong className="text-blue-200">{finalTranscript}</strong>{" "}
//                     <span className="text-blue-400/60 italic">{currentTranscript}</span>
//                   </p>
//                 </div>
//               )}

//               {/* EMOCIONES */}
//               {isRecording && currentEmotion && (
//                 <div className="border-2 border-purple-400/40 rounded-xl p-4 bg-linear-to-br from-purple-900/30 to-purple-800/30 shadow-lg backdrop-blur-sm">
//                   <div className="text-base font-semibold mb-3 text-purple-300">😊 Emociones detectadas:</div>
//                   <div className="space-y-2">
//                     <div className="flex justify-between text-sm text-purple-200">
//                       <span className="font-medium">Neutral:</span>
//                       <span className="font-mono font-bold">{(currentEmotion.neutral * 100).toFixed(1)}%</span>
//                     </div>
//                     <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
//                       <div
//                         className="h-3 bg-linear-to-r from-blue-400 to-blue-600 rounded-full transition-all duration-300"
//                         style={{ width: `${currentEmotion.neutral * 100}%` }}
//                       />
//                     </div>

//                     <div className="flex justify-between text-sm text-purple-200">
//                       <span className="font-medium">Feliz:</span>
//                       <span className="font-mono font-bold">{(currentEmotion.happy * 100).toFixed(1)}%</span>
//                     </div>
//                     <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
//                       <div
//                         className="h-3 bg-linear-to-r from-green-400 to-green-600 rounded-full transition-all duration-300"
//                         style={{ width: `${currentEmotion.happy * 100}%` }}
//                       />
//                     </div>

//                     <div className="flex justify-between text-sm text-purple-200">
//                       <span className="font-medium">Miedo/Estrés:</span>
//                       <span className="font-mono font-bold">{(currentEmotion.fear * 100).toFixed(1)}%</span>
//                     </div>
//                     <div className="h-3 w-full bg-slate-700/50 rounded-full overflow-hidden">
//                       <div
//                         className="h-3 bg-linear-to-r from-orange-400 to-orange-600 rounded-full transition-all duration-300"
//                         style={{ width: `${currentEmotion.fear * 100}%` }}
//                       />
//                     </div>
//                   </div>
//                   <p className="text-sm text-purple-300 mt-3 font-medium">
//                     Análisis: {emotionHistory.length} frames capturados
//                   </p>
//                 </div>
//               )}

//               {/* ✅ MÉTRICAS DE VOZ */}
//               {voiceMetrics && (
//                 <div className="border-2 border-green-400/40 rounded-xl p-4 bg-linear-to-br from-green-900/30 to-green-800/30 shadow-lg backdrop-blur-sm">
//                   <div className="text-base font-semibold mb-3 text-green-300">🎤 Análisis de voz:</div>
//                   <div className="grid grid-cols-2 gap-3 text-sm">
//                     <div className="text-green-200">
//                       <span className="font-semibold">Comunicación:</span>{" "}
//                       <span className="text-green-400 font-bold">{voiceMetrics.comunicacion.toFixed(1)}%</span>
//                     </div>
//                     <div className="text-green-200">
//                       <span className="font-semibold">Confianza:</span>{" "}
//                       <span className="text-green-400 font-bold">{voiceMetrics.confianza.toFixed(1)}%</span>
//                     </div>
//                     <div className="text-green-200">
//                       <span className="font-semibold">Claridad:</span>{" "}
//                       <span className="text-green-400 font-bold">{voiceMetrics.claridad.toFixed(1)}%</span>
//                     </div>
//                     <div className="text-green-200">
//                       <span className="font-semibold">Profesionalismo:</span>{" "}
//                       <span className="text-green-400 font-bold">{voiceMetrics.profesionalismo.toFixed(1)}%</span>
//                     </div>
//                   </div>
//                 </div>
//               )}

//               {/* NAVEGACIÓN */}
//               <div className="flex items-center justify-between gap-2 pt-2">
//                 <div className="text-sm text-cyan-300 font-medium">
//                   Al pasar de pregunta, se guarda el análisis automáticamente
//                 </div>
//                 <div className="flex gap-2">
//                   {currentIndex < questions.length - 1 ? (
//                     <Button onClick={nextQuestion} disabled={!isRecording}>
//                       Siguiente pregunta →
//                     </Button>
//                   ) : (
//                     <Button onClick={finishInterview} className="btn-secondary">
//                       Finalizar entrevista ✓
//                     </Button>
//                   )}
//                 </div>
//               </div>
//             </Card>

//             {/* PANEL LATERAL: LISTA DE PREGUNTAS */}
//             <Card className="space-y-3 shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
//               <div className="flex items-center justify-between">
//                 <h2 className="text-xl font-bold text-cyan-400">Listado</h2>
//                 <Badge>{questions.length} preguntas</Badge>
//               </div>
//               <div className="space-y-2">
//                 {questions.map((q, i) => {
//                   const active = i === currentIndex;
//                   const answered = i < currentIndex;
//                   return (
//                     <div
//                       key={q.order}
//                       className={[
//                         "w-full text-left border-2 rounded-xl p-3 text-sm transition-all duration-200 hover:scale-[1.02] cursor-pointer",
//                         active
//                           ? "bg-linear-to-br from-blue-600/30 to-blue-700/30 border-blue-400 shadow-lg shadow-blue-500/20"
//                           : answered
//                           ? "bg-linear-to-br from-green-600/20 to-green-700/20 border-green-500/40"
//                           : "bg-slate-700/50 border-slate-600 hover:border-slate-500",
//                       ].join(" ")}
//                     >
//                       <div className="flex items-center justify-between gap-2">
//                         <span className={`font-semibold ${active ? 'text-cyan-300' : answered ? 'text-green-300' : 'text-gray-300'}`}>
//                           {answered ? "✓ " : active ? "▶ " : ""}
//                           Pregunta {q.order}
//                         </span>
//                         <span className={`text-xs px-2 py-1 rounded ${active ? 'bg-blue-500/30 text-blue-200' : 'bg-slate-600/50 text-gray-400'}`}>
//                           {q.difficulty}
//                         </span>
//                       </div>
//                       <div className={`text-xs mt-1 line-clamp-2 ${active ? 'text-blue-200' : answered ? 'text-green-200' : 'text-gray-400'}`}>
//                         {q.question}
//                       </div>
//                     </div>
//                   );
//                 })}
//               </div>
//             </Card>
//           </div>
//         </FadeIn>
//       </div>
//     </main>
//   );
// }