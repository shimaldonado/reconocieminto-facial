export type CandidateStatus = "Scheduled" | "Completed" | "NoInterview";

export type CandidateRow = {
  id: string;
  fullName: string;
  email: string;
  interviewDate: string;
  interviewTime: string;
  score: number;
  status: CandidateStatus;
};

// ✅ AGREGADO: Tipos para análisis por pregunta
export type QuestionAnalysis = {
  order: number;
  question: string;
  tag: string;
  difficulty: string;
  transcription?: string;
  emotion_analysis?: Record<string, any>;
  speech_analysis?: Record<string, any>;
  llm_conclusion?: string;
};

export type InterviewDetail = {
  interview_id: number;
  role: string;
  seniority: string;
  language: string;
  type: string;
  status: string;
  scheduled_date: string | null;
  scheduled_time: string | null;
  questions: QuestionAnalysis[];
  report: {
    score: number;
    summary: string;
    recommendations: string[];
    score_breakdown: Record<string, number>;
    features: any;
  } | null;
};

// ✅ CORREGIDO: Agregar propiedad interviews
export type CandidateDetail = CandidateRow & {
  summary: string;
  recommendations: string[];
  score_breakdown: null | Record<string, number>;
  features: any | null;
  interviews: InterviewDetail[]; // ✅ AGREGADO
};