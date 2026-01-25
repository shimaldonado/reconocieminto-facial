import { http } from "@/services/http";

export type InterviewType = "hr" | "technical" | "mixed";
export type Seniority = "junior" | "mid" | "senior";
export type Lang = "es" | "en";

export type CandidateCreate = {
  email: string;
  first_name: string;
  last_name: string;
};

export type UploadPhotoReq = {
  candidate_email: string;
  photo_base64: string;
};

export type FaceVerifyReq = {
  candidate_email: string;
  photo_base64: string;
};

export type FaceVerifyResp = {
  verified: boolean;
  similarity: number;
  message: string;
};

export type QuestionsReq = {
  candidate_email: string;
  role: string;
  seniority: Seniority;
  interview_type: InterviewType;
  language: Lang;
  skills?: string[];
  cv_text?: string;
};

export type QuestionItem = {
  question: string;
  tag: string;
  difficulty: "easy" | "medium" | "hard";
};

export type QuestionsResp = {
  interview_id: number;
  questions: QuestionItem[];
};

export type InterviewQuestions = {
  interview_id: number;
  role: string;
  seniority: string;
  language: string;
  type: string;
  questions: Array<{
    order: number;
    question: string;
    tag: string;
    difficulty: "easy" | "medium" | "hard";
  }>;
};

export type SaveQuestionAnalysisReq = {
  interview_id: number;
  question_order: number;
  transcription?: string;
  emotion_analysis?: Record<string, any>;
  speech_analysis?: Record<string, any>;
};

export type UploadMediaResp = {
  ok: boolean;
  media_id: number;
  interview_id: number;
  kind: "video" | "audio";
  filename: string;
};

export const interviewService = {
  async ensureCandidate(payload: CandidateCreate) {
    const res = await http.post("/candidates", payload);
    return res.data;
  },

  async uploadPhoto(payload: UploadPhotoReq) {
    const res = await http.post("/candidates/photo", payload);
    return res.data;
  },

  // ✅ NUEVO: Verificar rostro con el registrado
  async verifyFace(payload: FaceVerifyReq): Promise<FaceVerifyResp> {
    const res = await http.post("/candidates/verify-face", payload);
    return res.data;
  },

  async generateQuestions(payload: QuestionsReq): Promise<QuestionsResp> {
    const res = await http.post("/interview/questions", payload);
    return res.data;
  },

  async getQuestions(interviewId: number): Promise<InterviewQuestions> {
    const res = await http.get(`/interview/${interviewId}/questions`);
    return res.data;
  },

  // ✅ NUEVO: Guardar análisis de una pregunta específica
  async saveQuestionAnalysis(payload: SaveQuestionAnalysisReq) {
    const res = await http.post("/interview/question/analysis", payload);
    return res.data;
  },

  async uploadMedia(
    interviewId: number,
    kind: "video" | "audio",
    file: File
  ): Promise<UploadMediaResp> {
    const form = new FormData();
    form.append("interview_id", interviewId.toString());
    form.append("media_type", kind);
    form.append("file", file);

    const res = await http.post<UploadMediaResp>("/media/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },
};