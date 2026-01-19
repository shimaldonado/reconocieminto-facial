import io
import cv2
import numpy as np
import tensorflow as tf
import mediapipe as mp
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.models import Model
from tensorflow.keras.layers import (
    Dense, GlobalAveragePooling2D, Dropout, Input, 
    BatchNormalization, RandomFlip, RandomRotation, 
    RandomZoom, RandomContrast, Rescaling
)

# --- AQUÍ ESTÁ LA VARIABLE 'app' QUE UVICORN BUSCA 👇 ---
app = FastAPI(
    title="API de Análisis Emocional",
    description="API para detección de emociones en entrevistas",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# CLASES
EMOTIONS = ["Fear", "Happy", "Neutral"]

# CARGA DE MODELO Y MEDIAPIPE
mp_face_detection = mp.solutions.face_detection
face_detector = mp_face_detection.FaceDetection(min_detection_confidence=0.5)

def create_model_architecture():
    inputs = Input(shape=(224, 224, 3))
    x = RandomFlip("horizontal")(inputs)
    x = RandomRotation(0.15)(x)
    x = RandomZoom(0.15)(x)
    x = RandomContrast(0.1)(x)
    x = Rescaling(scale=2.0, offset=-1.0)(x)
    base_model = MobileNetV2(weights='imagenet', include_top=False, input_tensor=x)
    x = base_model.output
    x = GlobalAveragePooling2D()(x)
    x = Dense(256, activation='relu')(x)
    x = BatchNormalization()(x)
    x = Dropout(0.4)(x)
    outputs = Dense(3, activation='softmax')(x)
    model = Model(inputs=inputs, outputs=outputs)
    return model

print("🚀 Iniciando servidor...")
model = create_model_architecture()
try:
    # OJO: La ruta al modelo. Si estás dentro de backend_entrevista, es 'outputs/best_model.h5'
    model.load_weights('outputs/best_model.h5')
    print("✅ Modelo cargado.")
except Exception as e:
    print(f"❌ ERROR MODELO: {e}")

@app.get("/")
def home():
    return {"status": "Online", "docs": "/docs"}

@app.post("/predict")
async def predict_emotion(file: UploadFile = File(...)):
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        return {"error": "Imagen inválida"}

    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    results = face_detector.process(img_rgb)

    if not results.detections:
        return {"emotion": "No Face", "confidence": 0.0}

    detection = results.detections[0]
    bboxC = detection.location_data.relative_bounding_box
    ih, iw, _ = img.shape
    x, y, w, h = int(bboxC.xmin * iw), int(bboxC.ymin * ih), int(bboxC.width * iw), int(bboxC.height * ih)
    x, y = max(0, x), max(0, y)
    w, h = min(iw - x, w), min(ih - y, h)

    face_roi = img[y:y+h, x:x+w]
    if face_roi.size == 0: return {"emotion": "Error"}

    img_resized = cv2.resize(face_roi, (224, 224))
    img_normalized = img_resized.astype("float32") / 255.0
    img_array = np.expand_dims(img_normalized, axis=0)

    pred = model.predict(img_array, verbose=0)[0]
    idx = np.argmax(pred)
    
    return {
        "emotion": EMOTIONS[idx],
        "confidence": float(pred[idx]),
        "raw_scores": {k: float(v) for k, v in zip(EMOTIONS, pred)}
    }