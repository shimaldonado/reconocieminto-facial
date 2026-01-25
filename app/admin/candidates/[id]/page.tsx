"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { adminService } from "@/services/admin.service";
import { CandidateDetail } from "@/types/admin";
import Card from "@/components/ui/Card";
import Skeleton from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/Motion";
import ScoreCard from "@/components/results/ScoreCard";
import BarChartSimple from "@/components/results/BarChartSimple";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminHeader from "@/components/admin/AdminHeader";

type QuestionConclusion = {
  order: number;
  question: string;
  transcription?: string;
  emotion_analysis?: Record<string, any>;
  speech_analysis?: Record<string, any>;
  llm_conclusion?: string;
};

export default function CandidateDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  
  const [data, setData] = useState<CandidateDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [questionConclusions, setQuestionConclusions] = useState<QuestionConclusion[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      const d = await adminService.getCandidate(id);
      if (mounted) {
        setData(d);
        
        // ✅ Cargar conclusiones por pregunta
        if (d && d.interviews && d.interviews.length > 0) {
          const lastInterview = d.interviews[0];
          if (lastInterview.questions) {
            setQuestionConclusions(lastInterview.questions as any);
          }
        }
      }
      setLoading(false);
    })();
    
    return () => {
      mounted = false;
    };
  }, [id]);

  const breakdownItems = data?.score_breakdown
    ? Object.entries(data.score_breakdown).map(([label, value]) => ({ label, value }))
    : [];

  return (
    <AdminGuard>
      <main className="min-h-screen p-6">
        <div className="max-w-6xl mx-auto space-y-4">
          <AdminHeader title="Detalle del candidato" />

          {loading ? (
            <FadeIn>
              <Card className="space-y-3 shadow-sm">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </Card>
            </FadeIn>
          ) : !data ? (
            <FadeIn>
              <Card className="shadow-sm">
                <p className="text-sm text-red-700">Candidato no encontrado.</p>
              </Card>
            </FadeIn>
          ) : (
            <>
              {/* INFO BÁSICA */}
              <FadeIn>
                <Card className="shadow-sm space-y-2">
                  <div className="text-sm text-gray-600">Nombre</div>
                  <div className="text-lg font-semibold">{data.fullName}</div>
                  <div className="grid md:grid-cols-3 gap-3 text-sm mt-2">
                    <div>
                      <div className="text-gray-600">Correo</div>
                      <div>{data.email}</div>
                    </div>
                    <div>
                      <div className="text-gray-600">Entrevista</div>
                      <div>
                        {data.interviewDate} {data.interviewTime}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-600">Estado</div>
                      <div>{data.status}</div>
                    </div>
                  </div>
                </Card>
              </FadeIn>

              {data.status === "Completed" ? (
                <>
                  {/* SCORE Y BREAKDOWN */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <FadeIn>
                      <ScoreCard
                        score={data.score}
                        summary={data.summary}
                        recommendations={data.recommendations}
                      />
                    </FadeIn>
                    
                    <FadeIn>
                      <Card className="shadow-sm">
                        {breakdownItems.length ? (
                          <BarChartSimple
                            title="Score breakdown"
                            items={breakdownItems}
                          />
                        ) : (
                          <p className="text-sm text-gray-700">
                            No hay score_breakdown aún en el reporte.
                          </p>
                        )}
                      </Card>
                    </FadeIn>
                  </div>

                  {/* ✅ CONCLUSIONES POR PREGUNTA (SOLO ADMIN) */}
                  {questionConclusions.length > 0 && (
                    <FadeIn>
                      <Card className="shadow-sm space-y-4">
                        <h2 className="text-lg font-semibold">
                          Análisis detallado por pregunta
                        </h2>
                        
                        {questionConclusions.map((qc) => (
                          <div
                            key={qc.order}
                            className="border rounded-lg p-4 space-y-2 bg-gray-50"
                          >
                            <div className="flex items-start justify-between">
                              <div className="font-medium">
                                Pregunta {qc.order}
                              </div>
                              <div className="text-xs text-gray-500">
                                {qc.speech_analysis?.fillerWords || 0} muletillas
                              </div>
                            </div>
                            
                            <div className="text-sm text-gray-800">
                              {qc.question}
                            </div>
                            
                            {qc.transcription && (
                              <div className="text-xs bg-white p-2 rounded border">
                                <div className="font-medium mb-1">Transcripción:</div>
                                <div className="text-gray-700">{qc.transcription}</div>
                              </div>
                            )}
                            
                            {qc.emotion_analysis && (
                              <div className="text-xs">
                                <div className="font-medium mb-1">Emociones:</div>
                                <div className="flex gap-2">
                                  {Object.entries(qc.emotion_analysis).map(([key, val]) => (
                                    <span
                                      key={key}
                                      className="px-2 py-1 rounded bg-blue-100 text-blue-800"
                                    >
                                      {key}: {typeof val === 'number' ? (val * 100).toFixed(0) : val}%
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            
                            {qc.speech_analysis && (
                              <div className="text-xs">
                                <div className="font-medium mb-1">Análisis de voz:</div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div>
                                    Velocidad: {qc.speech_analysis.speakingRate || "N/A"} ppm
                                  </div>
                                  <div>
                                    Pausas: {qc.speech_analysis.pauseCount || 0}
                                  </div>
                                  <div>
                                    Claridad: {qc.speech_analysis.clarity ? (qc.speech_analysis.clarity * 100).toFixed(0) : "N/A"}%
                                  </div>
                                </div>
                              </div>
                            )}
                            
                            {qc.llm_conclusion && (
                              <div className="text-sm bg-green-50 p-3 rounded border border-green-200">
                                <div className="font-medium mb-1 text-green-800">
                                  Conclusión del LLM:
                                </div>
                                <div className="text-gray-800">{qc.llm_conclusion}</div>
                              </div>
                            )}
                          </div>
                        ))}
                      </Card>
                    </FadeIn>
                  )}

                  {/* FEATURES RAW */}
                  {data.features && (
                    <FadeIn>
                      <Card className="shadow-sm">
                        <div className="text-sm font-medium mb-2">Features (raw)</div>
                        <pre className="text-xs overflow-auto p-3 bg-gray-50 rounded border">
                          {JSON.stringify(data.features, null, 2)}
                        </pre>
                      </Card>
                    </FadeIn>
                  )}
                </>
              ) : (
                <FadeIn>
                  <Card className="shadow-sm">
                    <p className="text-sm text-gray-700">
                      Este candidato aún no ha completado la entrevista.
                    </p>
                  </Card>
                </FadeIn>
              )}
            </>
          )}

          <Link href="/admin/candidates" className="text-sm underline text-gray-700">
            ← Volver a candidatos
          </Link>
        </div>
      </main>
    </AdminGuard>
  );
}