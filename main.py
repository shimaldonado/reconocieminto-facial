from fastapi import FastAPI, File, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json
import wave
import io
import re
from typing import List, Dict
from vosk import Model, KaldiRecognizer
import numpy as np

app = FastAPI(title="API de Transcripción y Análisis de Entrevistas")

# Configurar CORS (permitir acceso desde cualquier origen)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permite todos los orígenes
    allow_credentials=True,
    allow_methods=["*"],  # Permite todos los métodos (GET, POST, etc.)
    allow_headers=["*"],  # Permite todos los headers
)

# Cargar modelo de Vosk (ajusta la ruta según tu instalación)
MODEL_PATH = "model"  # Descarga el modelo desde https://alphacephei.com/vosk/models
try:
    model = Model(MODEL_PATH)
except:
    model = None
    print("⚠️ Modelo Vosk no encontrado. Descarga un modelo desde https://alphacephei.com/vosk/models")

class TranscriptionResponse(BaseModel):
    transcription: str
    comunicacion: float
    confianza: float
    claridad: float
    profesionalismo: float
    detalles: Dict

class AnalysisDetails(BaseModel):
    total_palabras: int
    palabras_por_minuto: float
    pausas_largas: int
    muletillas: int
    palabras_relleno: int
    duracion_segundos: float

def analizar_caracteristicas(transcription: str, audio_duration: float) -> Dict:
    """
    Analiza la transcripción y calcula las características de la entrevista
    """
    # Análisis básico del texto
    palabras = transcription.split()
    total_palabras = len(palabras)
    palabras_por_minuto = (total_palabras / audio_duration) * 60 if audio_duration > 0 else 0
    
    # Detectar muletillas y palabras de relleno
    muletillas = ['eh', 'um', 'ah', 'este', 'bueno', 'o sea', 'como que', 'tipo']
    palabras_relleno = ['pues', 'entonces', 'básicamente', 'literalmente', 'realmente']
    
    count_muletillas = sum(transcription.lower().count(m) for m in muletillas)
    count_relleno = sum(transcription.lower().count(p) for p in palabras_relleno)
    
    # Detectar pausas largas (representadas en la transcripción)
    pausas_largas = transcription.count('...') + transcription.count('[pausa]')
    
    # Detectar palabras profesionales y técnicas
    palabras_profesionales = ['experiencia', 'proyecto', 'desarrollo', 'responsabilidad', 
                              'logro', 'objetivo', 'resultado', 'habilidad', 'equipo',
                              'gestión', 'implementación', 'solución', 'análisis']
    count_profesional = sum(transcription.lower().count(p) for p in palabras_profesionales)
    
    # Calcular longitud promedio de oraciones
    oraciones = re.split(r'[.!?]+', transcription)
    oraciones = [o.strip() for o in oraciones if o.strip()]
    longitud_promedio_oracion = np.mean([len(o.split()) for o in oraciones]) if oraciones else 0
    
    # === CÁLCULO DE CARACTERÍSTICAS (0-100) ===
    
    # 1. COMUNICACIÓN: Fluidez verbal y vocabulario
    # Basado en palabras por minuto óptimas (120-150) y variedad de vocabulario
    wpm_score = min(100, (palabras_por_minuto / 150) * 100) if palabras_por_minuto <= 150 else max(0, 100 - ((palabras_por_minuto - 150) / 2))
    vocabulario_score = min(100, (len(set(palabras)) / max(total_palabras, 1)) * 200)
    comunicacion = (wpm_score * 0.6 + vocabulario_score * 0.4)
    
    # 2. CONFIANZA: Ausencia de muletillas y pausas excesivas
    muletillas_penalty = min(50, (count_muletillas / max(total_palabras, 1)) * 500)
    pausas_penalty = min(30, pausas_largas * 5)
    confianza = max(0, 100 - muletillas_penalty - pausas_penalty)
    
    # 3. CLARIDAD: Estructura de oraciones y palabras de relleno
    claridad_oraciones = min(100, (longitud_promedio_oracion / 15) * 100) if longitud_promedio_oracion <= 15 else max(0, 100 - ((longitud_promedio_oracion - 15) * 3))
    relleno_penalty = min(40, (count_relleno / max(total_palabras, 1)) * 400)
    claridad = max(0, (claridad_oraciones * 0.7 + (100 - relleno_penalty) * 0.3))
    
    # 4. PROFESIONALISMO: Vocabulario profesional y estructura formal
    profesionalismo_vocab = min(100, (count_profesional / max(len(oraciones), 1)) * 50)
    longitud_respuesta = min(100, (total_palabras / 50) * 100) if total_palabras <= 50 else 100
    profesionalismo = (profesionalismo_vocab * 0.6 + longitud_respuesta * 0.4)
    
    # Normalizar a rango 0-100
    caracteristicas = {
        "comunicacion": round(max(0, min(100, comunicacion)), 2),
        "confianza": round(max(0, min(100, confianza)), 2),
        "claridad": round(max(0, min(100, claridad)), 2),
        "profesionalismo": round(max(0, min(100, profesionalismo)), 2)
    }
    
    detalles = {
        "total_palabras": total_palabras,
        "palabras_por_minuto": round(palabras_por_minuto, 2),
        "pausas_largas": pausas_largas,
        "muletillas": count_muletillas,
        "palabras_relleno": count_relleno,
        "duracion_segundos": round(audio_duration, 2),
        "oraciones": len(oraciones),
        "longitud_promedio_oracion": round(longitud_promedio_oracion, 2),
        "palabras_profesionales": count_profesional,
        "vocabulario_unico": len(set(palabras))
    }
    
    return {**caracteristicas, "detalles": detalles}

@app.get("/")
async def root():
    return {
        "message": "API de Transcripción y Análisis de Entrevistas",
        "version": "1.0",
        "endpoints": {
            "/transcribe": "POST - Transcribir archivo de audio",
            "/ws/transcribe": "WebSocket - Transcripción en tiempo real",
            "/health": "GET - Verificar estado del servicio"
        }
    }

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "modelo_cargado": model is not None
    }

@app.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(file: UploadFile = File(...)):
    """
    Endpoint para transcribir un archivo de audio completo
    """
    if model is None:
        return {"error": "Modelo Vosk no disponible"}
    
    try:
        # Leer el archivo de audio
        audio_data = await file.read()
        
        # Abrir como archivo WAV
        wf = wave.open(io.BytesIO(audio_data), "rb")
        
        # Validar formato
        if wf.getnchannels() != 1 or wf.getsampwidth() != 2 or wf.getframerate() not in [8000, 16000, 32000, 44100, 48000]:
            return {"error": "El audio debe ser mono, 16-bit PCM WAV"}
        
        # Crear reconocedor
        rec = KaldiRecognizer(model, wf.getframerate())
        rec.SetWords(True)
        
        # Procesar audio
        transcription_parts = []
        
        while True:
            data = wf.readframes(4000)
            if len(data) == 0:
                break
            
            if rec.AcceptWaveform(data):
                result = json.loads(rec.Result())
                if 'text' in result and result['text']:
                    transcription_parts.append(result['text'])
        
        # Resultado final
        final_result = json.loads(rec.FinalResult())
        if 'text' in final_result and final_result['text']:
            transcription_parts.append(final_result['text'])
        
        # Combinar transcripción
        full_transcription = ' '.join(transcription_parts)
        
        # Calcular duración del audio
        audio_duration = wf.getnframes() / float(wf.getframerate())
        
        # Analizar características
        analysis = analizar_caracteristicas(full_transcription, audio_duration)
        
        return {
            "transcription": full_transcription,
            "comunicacion": analysis["comunicacion"],
            "confianza": analysis["confianza"],
            "claridad": analysis["claridad"],
            "profesionalismo": analysis["profesionalismo"],
            "detalles": analysis["detalles"]
        }
        
    except Exception as e:
        return {"error": f"Error al procesar audio: {str(e)}"}

@app.websocket("/ws/transcribe")
async def websocket_transcribe(websocket: WebSocket):
    """
    WebSocket para transcripción en tiempo real
    Envía chunks de audio y recibe transcripción parcial
    """
    await websocket.accept()
    
    if model is None:
        await websocket.send_json({"error": "Modelo Vosk no disponible"})
        await websocket.close()
        return
    
    try:
        # Recibir configuración inicial
        config = await websocket.receive_json()
        sample_rate = config.get("sample_rate", 16000)
        
        rec = KaldiRecognizer(model, sample_rate)
        rec.SetWords(True)
        
        transcription_parts = []
        start_time = None
        
        await websocket.send_json({"status": "ready"})
        
        while True:
            try:
                message = await websocket.receive()
                
                if "bytes" in message:
                    # Procesar chunk de audio
                    audio_chunk = message["bytes"]
                    
                    if rec.AcceptWaveform(audio_chunk):
                        result = json.loads(rec.Result())
                        if 'text' in result and result['text']:
                            transcription_parts.append(result['text'])
                            await websocket.send_json({
                                "type": "partial",
                                "text": result['text']
                            })
                    else:
                        partial = json.loads(rec.PartialResult())
                        if 'partial' in partial and partial['partial']:
                            await websocket.send_json({
                                "type": "interim",
                                "text": partial['partial']
                            })
                
                elif "text" in message:
                    # Comando de texto (ej: "end")
                    text_message = message["text"]
                    
                    if text_message == "end":
                        # Finalizar transcripción
                        final_result = json.loads(rec.FinalResult())
                        if 'text' in final_result and final_result['text']:
                            transcription_parts.append(final_result['text'])
                        
                        full_transcription = ' '.join(transcription_parts)
                        
                        # Estimar duración (aproximada)
                        audio_duration = len(transcription_parts) * 3  # Estimación aproximada
                        
                        # Analizar características
                        analysis = analizar_caracteristicas(full_transcription, audio_duration)
                        
                        await websocket.send_json({
                            "type": "final",
                            "transcription": full_transcription,
                            "comunicacion": analysis["comunicacion"],
                            "confianza": analysis["confianza"],
                            "claridad": analysis["claridad"],
                            "profesionalismo": analysis["profesionalismo"],
                            "detalles": analysis["detalles"]
                        })
                        break
                        
            except WebSocketDisconnect:
                break
                
    except Exception as e:
        await websocket.send_json({"error": str(e)})
    finally:
        await websocket.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003)