import { http } from "@/services/http";
import axios from "axios";
import { CandidateDetail, CandidateRow, CandidateStatus } from "@/types/admin";
type AdminCandidateRowAPI = {
  id: number;
  fullName: string;
  email: string;
  interviewDate: string;
  interviewTime: string;
  status: string;
  score: number | null;
};

type AdminCandidateDetailAPI = {
  id: number;
  fullName: string;
  email: string;
  interviewDate: string;
  interviewTime: string;
  status: string;
  score: number | null;
  interviews: Array<{
    interview_id: number;
    role: string;
    seniority: string;
    language: string;
    type: string;
    status: string;
    scheduled_date: string | null;
    scheduled_time: string | null;
    questions: Array<{
      order: number;
      question: string;
      tag: string;
      difficulty: string;
      transcription?: string;
      emotion_analysis?: Record<string, any>;
      speech_analysis?: Record<string, any>;
      llm_conclusion?: string;
    }>;
    report: null | {
      score: number;
      summary: string;
      recommendations: string[];
      score_breakdown: Record<string, number>;
      features: any;
    };
  }>;
};

function normalizeStatus(s: string | null | undefined): CandidateStatus {
  if (s === "Completed") return "Completed";
  if (s === "Scheduled") return "Scheduled";
  return "NoInterview";
}

export const adminService = {
  async listCandidates(): Promise<CandidateRow[]> {
    const res = await http.get<AdminCandidateRowAPI[]>("/admin/candidates");
    return res.data.map((r) => ({
      id: String(r.id),
      fullName: r.fullName,
      email: r.email,
      interviewDate: r.interviewDate ?? "-",
      interviewTime: r.interviewTime ?? "-",
      status: normalizeStatus(r.status),
      score: r.score ?? 0,
    }));
  },

  // ✅ AHORA (con validación)
  async getCandidate(id: string): Promise<CandidateDetail | null> {
    try {
      const res = await http.get<AdminCandidateDetailAPI>(`/admin/candidates/${id}`);
      const data = res.data;

      // ✅ AGREGAR ESTA LÍNEA AQUÍ
      const interviews = Array.isArray(data.interviews) ? data.interviews : [];

      const last = interviews[0];  // ✅ Ahora es seguro
      const rep = last?.report;

      const status = normalizeStatus(data.status || last?.status);
      const score = data.score ?? rep?.score ?? 0;

      return {
        id: String(data.id),
        fullName: data.fullName,
        email: data.email,
        interviewDate: data.interviewDate ?? "-",
        interviewTime: data.interviewTime ?? "-",
        status,
        score,
        summary: rep?.summary ?? "Sin reporte aún.",
        recommendations: rep?.recommendations ?? [],
        score_breakdown: rep?.score_breakdown ?? null,
        features: rep?.features ?? null,
        // ✅ Usar la variable validada
        interviews: interviews.map((itv) => ({
          interview_id: itv.interview_id,
          role: itv.role,
          seniority: itv.seniority,
          language: itv.language,
          type: itv.type,
          status: itv.status,
          scheduled_date: itv.scheduled_date,
          scheduled_time: itv.scheduled_time,
          questions: itv.questions || [],
          report: itv.report,
        })),
      };
    } catch (e: unknown) {
      if (axios.isAxiosError(e) && e.response?.status === 404) return null;
      throw e;
    }
  }
}