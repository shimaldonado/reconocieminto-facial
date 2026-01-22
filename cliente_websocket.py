"""
Cliente WebSocket para transcripción en tiempo real
"""
import asyncio
import websockets
import json
import pyaudio
import wave

# Configuración de audio
CHUNK = 8000
FORMAT = pyaudio.paInt16
CHANNELS = 1
RATE = 16000

async def transcribe_realtime():
    """
    Conecta al WebSocket y envía audio en tiempo real
    """
    uri = "ws://localhost:8000/ws/transcribe"
    
    async with websockets.connect(uri) as websocket:
        # Enviar configuración inicial
        await websocket.send(json.dumps({"sample_rate": RATE}))
        
        # Esperar confirmación
        response = await websocket.recv()
        print(f"Servidor: {response}")
        
        # Inicializar PyAudio
        p = pyaudio.PyAudio()
        
        stream = p.open(
            format=FORMAT,
            channels=CHANNELS,
            rate=RATE,
            input=True,
            frames_per_buffer=CHUNK
        )
        
        print("🎤 Grabando... Presiona Ctrl+C para detener")
        
        try:
            while True:
                # Leer chunk de audio
                data = stream.read(CHUNK, exception_on_overflow=False)
                
                # Enviar al servidor
                await websocket.send(data)
                
                # Recibir respuesta
                try:
                    response = await asyncio.wait_for(
                        websocket.recv(), 
                        timeout=0.1
                    )
                    result = json.loads(response)
                    
                    if result['type'] == 'partial':
                        print(f"✅ Transcrito: {result['text']}")
                    elif result['type'] == 'interim':
                        print(f"⏳ Parcial: {result['text']}", end='\r')
                        
                except asyncio.TimeoutError:
                    pass
                    
        except KeyboardInterrupt:
            print("\n\n🛑 Deteniendo grabación...")
            
            # Enviar señal de finalización
            await websocket.send(json.dumps({"text": "end"}))
            
            # Recibir resultado final
            final_response = await websocket.recv()
            result = json.loads(final_response)
            
            if result['type'] == 'final':
                print("\n" + "="*60)
                print("TRANSCRIPCIÓN COMPLETA:")
                print("="*60)
                print(result['transcription'])
                print("\n" + "="*60)
                print("ANÁLISIS:")
                print("="*60)
                print(f"📢 Comunicación:     {result['comunicacion']:.2f}%")
                print(f"💪 Confianza:        {result['confianza']:.2f}%")
                print(f"🔍 Claridad:         {result['claridad']:.2f}%")
                print(f"👔 Profesionalismo:  {result['profesionalismo']:.2f}%")
                print("="*60)
        
        finally:
            stream.stop_stream()
            stream.close()
            p.terminate()

async def transcribe_from_file(audio_file):
    """
    Lee un archivo WAV y lo envía por WebSocket
    """
    uri = "ws://localhost:8000/ws/transcribe"
    
    async with websockets.connect(uri) as websocket:
        # Abrir archivo WAV
        wf = wave.open(audio_file, 'rb')
        
        # Enviar configuración
        await websocket.send(json.dumps({"sample_rate": wf.getframerate()}))
        
        # Esperar confirmación
        response = await websocket.recv()
        print(f"Servidor: {response}")
        
        print(f"🎤 Procesando archivo: {audio_file}")
        
        # Enviar chunks de audio
        while True:
            data = wf.readframes(CHUNK)
            if len(data) == 0:
                break
            
            await websocket.send(data)
            
            # Recibir respuesta
            try:
                response = await asyncio.wait_for(
                    websocket.recv(),
                    timeout=0.1
                )
                result = json.loads(response)
                
                if result['type'] == 'partial':
                    print(f"✅ {result['text']}")
                elif result['type'] == 'interim':
                    print(f"⏳ {result['text']}", end='\r')
                    
            except asyncio.TimeoutError:
                pass
        
        # Enviar señal de fin
        await websocket.send(json.dumps({"text": "end"}))
        
        # Recibir resultado final
        final_response = await websocket.recv()
        result = json.loads(final_response)
        
        if result['type'] == 'final':
            print("\n" + "="*60)
            print("TRANSCRIPCIÓN COMPLETA:")
            print("="*60)
            print(result['transcription'])
            print("\n" + "="*60)
            print("ANÁLISIS:")
            print("="*60)
            print(f"📢 Comunicación:     {result['comunicacion']:.2f}%")
            print(f"💪 Confianza:        {result['confianza']:.2f}%")
            print(f"🔍 Claridad:         {result['claridad']:.2f}%")
            print(f"👔 Profesionalismo:  {result['profesionalismo']:.2f}%")
            print("="*60)
        
        wf.close()

if __name__ == "__main__":
    import sys
    
    if len(sys.argv) > 1:
        # Modo archivo
        audio_file = sys.argv[1]
        asyncio.run(transcribe_from_file(audio_file))
    else:
        # Modo tiempo real
        print("Modo: Grabación en tiempo real")
        print("Uso alternativo: python cliente_websocket.py audio.wav")
        asyncio.run(transcribe_realtime())