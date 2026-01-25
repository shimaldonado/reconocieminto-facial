"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Card from "@/components/ui/Card";
import BarChartSimple from "@/components/results/BarChartSimple";
import { FadeIn } from "@/components/ui/Motion";

type ResultData = {
  score: number;
  summary: string;
  score_breakdown: {
    communication: number;
    confidence: number;
    clarity: number;
    professionalism: number;
  };
  emotion_metrics: Array<{ label: string; value: number }>;
};

export default function ResultsPage() {
  const sp = useSearchParams();
  const interviewId = sp.get("interviewId");
  
  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!interviewId) {
      setLoading(false);
      return;
    }

    // ✅ USAR ENDPOINT REAL
    const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    
    fetch(`${API_URL}/interview/${interviewId}/report`)
      .then(res => {
        if (!res.ok) {
          throw new Error(`Error ${res.status}: ${res.statusText}`);
        }
        return res.json();
      })
      .then(data => {
        setData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error cargando reporte:", err);
        setMsg(`❌ Error cargando reporte: ${err.message}`);
        setLoading(false);
      });
  }, [interviewId]);

  if (loading) {
    return (
      <main className="min-h-screen p-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-2xl text-cyan-400 font-semibold animate-pulse">Cargando resultados...</p>
        </div>
      </main>
    );
  }

  if (msg || !data) {
    return (
      <main className="min-h-screen p-6">
        <div className="max-w-5xl mx-auto">
          <Card className="bg-slate-800/80 backdrop-blur-sm border-2 border-red-500/40">
            <p className="text-base text-red-400 font-medium">
              {msg || "No se encontraron resultados"}
            </p>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-linear-to-r from-cyan-400 to-blue-500">
              Tus Resultados
            </h1>
            <p className="text-base text-cyan-300 mt-1 font-medium">
              Análisis de tu desempeño en la entrevista
            </p>
          </div>
          <Link
            className="px-4 py-2 rounded-lg border-2 border-cyan-500/50 text-sm text-cyan-300 font-medium hover:bg-cyan-500/20 hover:border-cyan-400 transition-all duration-200"
            href="/"
          >
            Volver al inicio
          </Link>
        </div>

        <FadeIn>
          <div className="grid md:grid-cols-2 gap-4">
            {/* SCORE CARD */}
            <Card className="shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-sm text-cyan-300 font-medium">Puntaje total</div>
                  <div className="text-5xl font-bold text-transparent bg-clip-text bg-linear-to-r from-emerald-400 to-cyan-500">
                    {data.score}/100
                  </div>
                </div>
                <span
                  className={[
                    "px-3 py-1.5 rounded-lg text-sm font-semibold border-2",
                    data.score >= 80
                      ? "bg-green-500/20 border-green-400/50 text-green-300"
                      : data.score >= 60
                      ? "bg-yellow-500/20 border-yellow-400/50 text-yellow-300"
                      : "bg-red-500/20 border-red-400/50 text-red-300",
                  ].join(" ")}
                >
                  {data.score >= 80
                    ? "Excelente"
                    : data.score >= 60
                    ? "Aceptable"
                    : "Por mejorar"}
                </span>
              </div>
              <div>
                <div className="text-base font-semibold text-blue-300 mb-2">Resumen</div>
                <p className="text-sm text-gray-300 leading-relaxed">{data.summary}</p>
              </div>
              
              {/* ✅ NO MOSTRAR RECOMENDACIONES AL CANDIDATO */}
              <div className="text-xs text-purple-300 italic bg-purple-900/20 border border-purple-500/30 rounded-lg p-3">
                💡 Las recomendaciones detalladas están disponibles para el equipo de reclutamiento
              </div>
            </Card>

            {/* SCORE BREAKDOWN */}
            <Card className="shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
              <BarChartSimple
                title="Evaluación por categorías"
                items={[
                  { label: "Comunicación", value: data.score_breakdown.communication },
                  { label: "Confianza", value: data.score_breakdown.confidence },
                  { label: "Claridad", value: data.score_breakdown.clarity },
                  { label: "Profesionalismo", value: data.score_breakdown.professionalism },
                ]}
              />
            </Card>
          </div>
        </FadeIn>

        <FadeIn>
          <Card className="shadow-xl border-2 border-slate-700 bg-slate-800/80 backdrop-blur-sm">
            <BarChartSimple
              title="Análisis emocional durante la entrevista"
              items={data.emotion_metrics}
            />
          </Card>
        </FadeIn>

        <FadeIn>
          <Card className="shadow-xl border-2 border-blue-600/40 bg-linear-to-br from-blue-900/30 to-blue-800/30 backdrop-blur-sm">
            <div className="text-base font-semibold text-blue-300 mb-3">🎯 Próximos pasos</div>
            <p className="text-sm text-gray-300 leading-relaxed">
              Tu entrevista ha sido completada exitosamente. El equipo de reclutamiento 
              revisará tu desempeño y te contactará en los próximos días.
            </p>
          </Card>
        </FadeIn>

        {/* ⚠️ NOTA TÉCNICA - Ahora usando datos reales */}
        <FadeIn>
          <Card className="shadow-xl border-2 border-green-600/40 bg-linear-to-br from-green-900/20 to-emerald-900/20 backdrop-blur-sm">
            <div className="text-base font-semibold text-green-300 mb-2">✅ Datos reales</div>
            <p className="text-xs text-green-200 leading-relaxed">
              Este reporte se generó usando los análisis reales de tu entrevista: emociones, métricas de voz y transcripciones.
              El score se calculó con la fórmula: 70% análisis de voz + 30% análisis emocional.
            </p>
          </Card>
        </FadeIn>
      </div>
    </main>
  );
}