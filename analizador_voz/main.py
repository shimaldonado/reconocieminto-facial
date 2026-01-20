import os

import asyncio

import json

import re

from fastapi import FastAPI, WebSocket, WebSocketDisconnect

from fastapi.middleware.cors import CORSMiddleware

from dotenv import load_dotenv

from deepgram import DeepgramClient, LiveOptions, LiveTranscriptionEvents

from pydantic import BaseModel



load_dotenv()



app = FastAPI(

    title="Interview Voice Analysis API",

    description="""

    API para el análisis de voz en tiempo real para entornos de entrevistas virtuales.

   

    ## Capacidades:

    * **Transcripción en tiempo real** (Español).

    * **Detección de muletillas** (Filler words como eh, mmm, este).

    * **Cálculo de métricas de desempeño**: Comunicación, Confianza, Claridad y Profesionalismo.

    * **Optimización**: Procesamiento asíncrono ligero.

    """,

    version="2.0.0",

    contact={

        "name": "Equipo de Desarrollo de Entrevistas",

    }

)



app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])



DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY")



class EvaluacionHabla(BaseModel):

    transcripcion: str

    comunicacion: float

    confianza: float

    claridad: float

    profesionalismo: float



@app.post("/api/evaluacion-final", response_model=EvaluacionHabla, tags=["Resultados"])

async def guardar_evaluacion_ejemplo(data: EvaluacionHabla):

    return data



@app.websocket("/ws/analizador")

async def websocket_endpoint(websocket: WebSocket):

    await websocket.accept()

   

    msg_queue = asyncio.Queue()

    loop = asyncio.get_event_loop()

   

    session = {

        "text": "",

        "fillers": 0,

        "start_time": loop.time(),

        "pauses": 0,

        "is_active": True,

        "last_message_time": loop.time()

    }



    # Diccionario de muletillas comunes en español para análisis de contenido

    PATRON_MULETILLAS = r'\b(eh|eeh|eee|mmm|este|bueno|o sea|entonces|nada|digamos)\b'



    dg_client = DeepgramClient(DEEPGRAM_API_KEY)

    dg_conn = dg_client.listen.live.v("1")



    def on_message(self, result, **kwargs):

        transcript = result.channel.alternatives[0].transcript

       

        # Detectar pausas (silencio > 1.8 seg para ser más realistas)

        current_time = loop.time()

        if current_time - session["last_message_time"] > 1.8:

            session["pauses"] += 1

        session["last_message_time"] = current_time



        if transcript:

            # 1. Evitar repeticiones: Solo procesamos el texto si es FINAL

            if result.is_final:

                # Contar muletillas mediante contenido (Regex) + etiquetas de Deepgram

                fillers_regex = len(re.findall(PATRON_MULETILLAS, transcript.lower()))

                filler_list = getattr(result.channel, 'filler_words', [])

               

                # Sumamos el análisis de texto y la detección de IA

                session["fillers"] += max(fillers_regex, len(filler_list))

                session["text"] += " " + transcript

               

                loop.call_soon_threadsafe(

                    msg_queue.put_nowait,

                    {"tipo": "parcial", "texto": transcript, "is_final": True}

                )

            else:

                # Si no es final, solo lo enviamos para que el usuario vea que se está procesando

                loop.call_soon_threadsafe(

                    msg_queue.put_nowait,

                    {"tipo": "parcial", "texto": transcript, "is_final": False}

                )



    dg_conn.on(LiveTranscriptionEvents.Transcript, on_message)



    options = LiveOptions(

        model="nova-2",

        language="es",

        smart_format=True,

        filler_words=True,

        interim_results=True,

        endpointing=300

    )



    dg_conn.start(options)



    async def send_to_browser():

        while session["is_active"]:

            try:

                msg = await asyncio.wait_for(msg_queue.get(), timeout=0.5)

                await websocket.send_json(msg)

            except asyncio.TimeoutError: continue

            except: break



    async def receive_audio():

        try:

            while True:

                data = await websocket.receive_bytes()

                dg_conn.send(data)

        except WebSocketDisconnect: pass

        finally: session["is_active"] = False



    await asyncio.gather(send_to_browser(), receive_audio())

    dg_conn.finish()

   

    # --- MOTOR DE EVALUACIÓN MEJORADO ---

    texto_final = session["text"].strip()

    duracion_min = (loop.time() - session["start_time"]) / 60

    words = texto_final.split()

    total_words = len(words)

   

    # 1. Comunicación: Fluidez basada en WPM (Ideal 130 WPM)

    wpm = total_words / duracion_min if duracion_min > 0 else 0

    # Si hablas muy lento o muy rápido, baja de 100

    comunicacion = max(10, 100 - abs(130 - wpm) * 0.8)

   

    # 2. Confianza: Se ve afectada severamente por muletillas y pausas

    # Cada muletilla resta 4% y cada pausa larga resta 6%

    penalizacion_confianza = (session["fillers"] * 4) + (session["pauses"] * 6)

    confianza = max(5, 100 - penalizacion_confianza)

   

    # 3. Claridad: Relación entre palabras de valor y "ruido" (muletillas)

    if total_words > 0:

        porcentaje_ruido = (session["fillers"] / total_words) * 100

        claridad = max(10, 100 - (porcentaje_ruido * 2.5))

    else:

        claridad = 0

   

    # 4. Profesionalismo: Un balance de todas las anteriores + estabilidad

    # Alguien profesional habla a buen ritmo, con claridad y sin titubeos

    profesionalismo = (comunicacion * 0.3) + (confianza * 0.4) + (claridad * 0.3)



    final_payload = {

        "transcripcion": texto_final,

        "comunicacion": round(min(100, comunicacion), 2),

        "confianza": round(min(100, confianza), 2),

        "claridad": round(min(100, claridad), 2),

        "profesionalismo": round(min(100, profesionalismo), 2)

    }



    print("RESULTADO FINAL:", final_payload)

    try: await websocket.send_json({"tipo": "resultado_final", "data": final_payload})

    except: pass



if __name__ == "__main__":

    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8003)