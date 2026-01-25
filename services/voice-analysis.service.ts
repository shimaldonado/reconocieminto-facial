// services/voice-analysis.service.ts

export type VoiceMetrics = {
  comunicacion: number;
  confianza: number;
  claridad: number;
  profesionalismo: number;
};

export type VoiceAnalysisResult = {
  transcripcion: string;
  comunicacion: number;
  confianza: number;
  claridad: number;
  profesionalismo: number;
  detalles?: {
    total_palabras?: number;
    palabras_por_minuto?: number;
    pausas_largas?: number;
    muletillas?: number;
    palabras_relleno?: number;
    duracion_segundos?: number;
    oraciones?: number;
  };
};

type MessageHandler = (transcript: string, isFinal: boolean) => void;
type ResultHandler = (result: VoiceAnalysisResult) => void;

export class VoiceAnalyzer {
  private socket: WebSocket | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  
  private onTranscriptCallback: MessageHandler | null = null;
  private onResultCallback: ResultHandler | null = null;
  
  private readonly wsUrl: string;

  constructor(wsUrl?: string) {
    // ✅ Usar URL del compañero desde .env
    const baseUrl = process.env.NEXT_PUBLIC_VOICE_API_URL || "http://26.217.38.161:8003";
    // Convertir http a ws
    const wsBaseUrl = baseUrl.replace(/^http/, 'ws');
    this.wsUrl = wsUrl || `${wsBaseUrl}/ws/transcribe`;
    
    console.log(`🔗 VoiceAnalyzer configurado para: ${this.wsUrl}`);
  }

  /**
   * Inicia el análisis de voz en tiempo real
   */
  async start(
    onTranscript: MessageHandler,
    onResult: ResultHandler
  ): Promise<void> {
    this.onTranscriptCallback = onTranscript;
    this.onResultCallback = onResult;

    console.log(`🔌 Conectando a: ${this.wsUrl}`);
    this.socket = new WebSocket(this.wsUrl);

    this.socket.onopen = async () => {
      console.log("✅ WebSocket conectado al analizador de voz");
      
      // ✅ PASO 1: Enviar configuración inicial (como hace el cliente Python)
      const config = { sample_rate: 16000 };
      this.socket?.send(JSON.stringify(config));
      console.log("📤 Configuración enviada:", config);
    };

    this.socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("📨 Mensaje recibido del servidor:", data);

        // ✅ Mensaje de confirmación inicial
        if (data.status === "ready") {
          console.log("✅ Servidor listo, iniciando micrófono...");
          this.startMicrophone();
          return;
        }

        // ✅ Transcripción parcial (mientras habla)
        if (data.type === "partial") {
          const texto = data.text || "";
          console.log(`📝 Transcripción parcial: "${texto}"`);
          this.onTranscriptCallback?.(texto, true); // isFinal = true porque ya es confirmado
        } 
        
        // ✅ Transcripción temporal (mientras procesa)
        else if (data.type === "interim") {
          const texto = data.text || "";
          console.log(`⏳ Transcripción temporal: "${texto}"`);
          this.onTranscriptCallback?.(texto, false); // isFinal = false
        }
        
        // ✅ Resultado final con métricas
        else if (data.type === "final") {
          console.log("🎯 Resultado final recibido!");
          
          const result: VoiceAnalysisResult = {
            transcripcion: data.transcription || "",
            comunicacion: data.comunicacion || 0,
            confianza: data.confianza || 0,
            claridad: data.claridad || 0,
            profesionalismo: data.profesionalismo || 0,
            detalles: data.detalles || {}
          };
          
          console.log("✅ Métricas finales:", result);
          this.onResultCallback?.(result);
        }
      } catch (error) {
        console.error("❌ Error procesando mensaje del servidor:", error);
      }
    };

    this.socket.onerror = (error) => {
      console.error("❌ Error en WebSocket:", error);
    };

    this.socket.onclose = (event) => {
      console.log(`🔌 WebSocket cerrado (código: ${event.code}, razón: ${event.reason || 'N/A'})`);
      this.cleanup();
    };
  }

  /**
   * Inicia el micrófono y envía audio al servidor
   */
  private async startMicrophone(): Promise<void> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000, // ✅ Matching del servidor
        } 
      });

      console.log("🎤 Micrófono accedido correctamente");

      // ✅ Usar el formato que mejor funcione
      const mimeTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
      ];
      
      let selectedMimeType = "audio/webm";
      for (const mimeType of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mimeType)) {
          selectedMimeType = mimeType;
          console.log(`🎤 Usando formato: ${mimeType}`);
          break;
        }
      }

      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: selectedMimeType,
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (
          event.data.size > 0 &&
          this.socket &&
          this.socket.readyState === WebSocket.OPEN
        ) {
          // ✅ Enviar audio binario (como hace el cliente Python)
          this.socket.send(event.data);
        }
      };

      // ✅ Enviar chunks cada 250ms (similar al cliente Python que usa 8000 frames)
      this.mediaRecorder.start(250);
      console.log("🎤 Grabación iniciada (chunks de 250ms)");
    } catch (error: any) {
      console.error("❌ No se pudo acceder al micrófono:", error);
      throw new Error(`No se pudo acceder al micrófono: ${error.message}`);
    }
  }

  /**
   * Detiene el análisis y envía señal de finalización
   */
  async stop(): Promise<void> {
    console.log("⏹️ Deteniendo análisis de voz...");
    
    // 1. Detener micrófono
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
      console.log("🎤 Grabación detenida");
    }

    // 2. Enviar señal de fin al servidor (como hace el cliente Python)
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        // ✅ Protocolo del compañero: enviar JSON con "text": "end"
        const endSignal = JSON.stringify({ text: "end" });
        this.socket.send(endSignal);
        console.log("📤 Señal de finalización enviada:", endSignal);
      } catch (error) {
        console.error("Error enviando señal de fin:", error);
      }
      
      // ✅ Esperar 1 segundo para recibir resultado final
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      this.socket.close();
    }

    this.cleanup();
  }

  /**
   * Limpia recursos
   */
  private cleanup(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    this.mediaRecorder = null;
    this.socket = null;
    console.log("🧹 Recursos limpiados");
  }

  /**
   * Verifica si está grabando
   */
  isRecording(): boolean {
    return this.mediaRecorder?.state === "recording";
  }
}

/**
 * Función helper para convertir métricas a formato backend
 */
export function voiceMetricsToSpeechAnalysis(metrics: VoiceMetrics) {
  return {
    comunicacion: metrics.comunicacion,
    confianza: metrics.confianza,
    claridad: metrics.claridad,
    profesionalismo: metrics.profesionalismo,
  };
}