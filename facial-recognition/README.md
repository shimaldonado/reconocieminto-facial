# Face Recognition API (8001)

API FastAPI para:
- Enroll (registro de rostro con múltiples muestras)
- Verify (verificación identidad)
- Liveness-Verify (blink + identidad) usando 3 frames

## Run
```bash
uvicorn face_recognition_api:app --reload --port 8001
