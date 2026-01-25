// services/emotion-analysis.service.ts
import { http } from "@/services/http";

export type EmotionAnalysis = {
  fear: number;
  happy: number;
  neutral: number;
};

export async function analyzeEmotionFrame(imageBase64: string): Promise<EmotionAnalysis> {
  try {
    // Remover prefijo data:image si existe
    let base64Data = imageBase64;
    if (imageBase64.includes(",")) {
      base64Data = imageBase64.split(",")[1];
    }

    // Convertir base64 a Blob
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: "image/jpeg" });

    // Enviar a API del compañero 2
    const formData = new FormData();
    formData.append("file", blob, "frame.jpg");

    // Llamar directamente a la API del compañero 2
    const EMOTION_API_URL = process.env.NEXT_PUBLIC_EMOTION_API_URL || "http://localhost:8002";
    
    const response = await fetch(`${EMOTION_API_URL}/predict`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Error en API de emociones: ${response.status}`);
    }

    const data = await response.json();

    // Adaptar respuesta del compañero
    if (data.raw_scores) {
      return {
        fear: data.raw_scores.Fear || 0,
        happy: data.raw_scores.Happy || 0,
        neutral: data.raw_scores.Neutral || 0,
      };
    }

    // Respaldo
    return {
      fear: 0.33,
      happy: 0.33,
      neutral: 0.34,
    };
  } catch (error) {
    console.error("Error analizando emoción:", error);
    // Retornar neutral en caso de error
    return {
      fear: 0,
      happy: 0,
      neutral: 1.0,
    };
  }
}

export function calculateAverageEmotions(emotionHistory: EmotionAnalysis[]): EmotionAnalysis {
  if (emotionHistory.length === 0) {
    return { fear: 0, happy: 0, neutral: 1.0 };
  }

  const sum = emotionHistory.reduce(
    (acc, curr) => ({
      fear: acc.fear + curr.fear,
      happy: acc.happy + curr.happy,
      neutral: acc.neutral + curr.neutral,
    }),
    { fear: 0, happy: 0, neutral: 0 }
  );

  const count = emotionHistory.length;

  return {
    fear: sum.fear / count,
    happy: sum.happy / count,
    neutral: sum.neutral / count,
  };
}