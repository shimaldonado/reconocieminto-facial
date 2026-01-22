"""
Cliente de ejemplo para probar la API de transcripción
"""
import requests
import json

# URL de la API
API_URL = "http://localhost:8000"

def test_transcribe_file(audio_file_path):
    """
    Prueba la transcripción de un archivo de audio completo
    """
    print("🎤 Enviando archivo de audio para transcripción...")
    
    with open(audio_file_path, 'rb') as f:
        files = {'file': (audio_file_path, f, 'audio/wav')}
        response = requests.post(f"{API_URL}/transcribe", files=files)
    
    if response.status_code == 200:
        result = response.json()
        print("\n✅ Transcripción completada\n")
        print("="*60)
        print("TRANSCRIPCIÓN:")
        print("="*60)
        print(result['transcription'])
        print("\n" + "="*60)
        print("ANÁLISIS DE LA ENTREVISTA:")
        print("="*60)
        print(f"📢 Comunicación:     {result['comunicacion']:.2f}%")
        print(f"💪 Confianza:        {result['confianza']:.2f}%")
        print(f"🔍 Claridad:         {result['claridad']:.2f}%")
        print(f"👔 Profesionalismo:  {result['profesionalismo']:.2f}%")
        print("\n" + "="*60)
        print("DETALLES:")
        print("="*60)
        detalles = result['detalles']
        print(f"Total de palabras: {detalles['total_palabras']}")
        print(f"Palabras por minuto: {detalles['palabras_por_minuto']:.2f}")
        print(f"Duración: {detalles['duracion_segundos']:.2f} segundos")
        print(f"Oraciones: {detalles['oraciones']}")
        print(f"Muletillas detectadas: {detalles['muletillas']}")
        print(f"Palabras de relleno: {detalles['palabras_relleno']}")
        print(f"Pausas largas: {detalles['pausas_largas']}")
        print("="*60)
    else:
        print(f"❌ Error: {response.status_code}")
        print(response.text)

def test_health():
    """
    Verifica que la API esté funcionando
    """
    print("🔍 Verificando estado de la API...")
    response = requests.get(f"{API_URL}/health")
    
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Estado: {result['status']}")
        print(f"📦 Modelo cargado: {result['modelo_cargado']}")
    else:
        print(f"❌ Error al verificar estado: {response.status_code}")

if __name__ == "__main__":
    # Verificar estado de la API
    test_health()
    
    print("\n")
    
    # Ejemplo de uso
    # Reemplaza 'audio.wav' con la ruta de tu archivo de audio
    audio_file = "audio.wav"
    
    import os
    if os.path.exists(audio_file):
        test_transcribe_file(audio_file)
    else:
        print(f"⚠️ Archivo '{audio_file}' no encontrado.")
        print("Crea un archivo de audio WAV mono de 16-bit para probar.")
        print("\nPuedes grabar audio con:")
        print("  - Audacity (exportar como WAV mono 16-bit)")
        print("  - ffmpeg: ffmpeg -i input.mp3 -ar 16000 -ac 1 output.wav")