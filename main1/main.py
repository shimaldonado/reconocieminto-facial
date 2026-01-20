from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from deepface import DeepFace
import tempfile
import os
import threading
import numpy as np
from PIL import Image
import cv2
import traceback

app = FastAPI(title="API Verificación Facial")

# Servir frontend
app.mount("/static", StaticFiles(directory="static"), name="static")

# ==================== CONFIGURACIÓN ====================
MODEL_NAME = "Facenet"        # Facenet | ArcFace | VGG-Face
DETECTOR = "mtcnn"            # opencv | mtcnn | retinaface

# Umbral personalizado - Ajusta según necesites:
# Facenet: 0.30 (estricto) | 0.40 (balanceado) | 0.50 (permisivo)
# ArcFace: 0.50 (estricto) | 0.68 (balanceado) | 0.80 (permisivo)
CUSTOM_THRESHOLD = 0.40

model_ready = False


# ==================== PREPROCESAMIENTO DE IMÁGENES ====================
def preprocess_image(img):
    """Mejora la calidad de la imagen antes de procesarla"""
    
    # Convertir a RGB si es necesario
    if len(img.shape) == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2RGB)
    elif img.shape[2] == 4:
        img = cv2.cvtColor(img, cv2.COLOR_BGRA2RGB)
    
    # Ecualización de histograma para mejorar contraste
    img_yuv = cv2.cvtColor(img, cv2.COLOR_RGB2YUV)
    img_yuv[:,:,0] = cv2.equalizeHist(img_yuv[:,:,0])
    img = cv2.cvtColor(img_yuv, cv2.COLOR_YUV2RGB)
    
    # Reducir ruido
    img = cv2.fastNlMeansDenoisingColored(img, None, 10, 10, 7, 21)
    
    # Redimensionar si es muy grande (optimización)
    max_dimension = 1920
    height, width = img.shape[:2]
    if max(height, width) > max_dimension:
        scale = max_dimension / max(height, width)
        new_width = int(width * scale)
        new_height = int(height * scale)
        img = cv2.resize(img, (new_width, new_height), interpolation=cv2.INTER_LANCZOS4)
    
    return img


# ==================== PRECARGAR MODELO ====================
def load_model():
    global model_ready
    try:
        print("🔄 Iniciando carga del modelo...")
        print(f"📊 Modelo: {MODEL_NAME} | Detector: {DETECTOR} | Umbral: {CUSTOM_THRESHOLD}")
        
        # Crear una imagen dummy para forzar la carga del modelo
        dummy_img = np.zeros((224, 224, 3), dtype=np.uint8)
        
        # Guardar imagen dummy temporalmente
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            Image.fromarray(dummy_img).save(tmp.name)
            dummy_path = tmp.name
        
        try:
            # Intentar cargar el modelo con imágenes dummy
            DeepFace.verify(
                img1_path=dummy_path,
                img2_path=dummy_path,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR,
                enforce_detection=False
            )
        except Exception as e:
            # Es normal que falle la detección con imagen dummy
            print(f"⚠️ Carga inicial (esperado): {e}")
        finally:
            # Limpiar archivo temporal
            if os.path.exists(dummy_path):
                os.remove(dummy_path)
        
        model_ready = True
        print("✅ Modelo cargado correctamente")
    except Exception as e:
        print(f"❌ Error cargando modelo: {e}")
        traceback.print_exc()
        model_ready = False


threading.Thread(target=load_model, daemon=True).start()


# ==================== ENDPOINTS ====================
@app.get("/model-status")
def model_status():
    return {
        "ready": model_ready,
        "model": MODEL_NAME,
        "detector": DETECTOR,
        "threshold": CUSTOM_THRESHOLD
    }


@app.get("/")
def read_index():
    return FileResponse("static/index.html")


# ==================== VALIDACIÓN DE IMÁGENES ====================
def validate_and_save_image(content: bytes, filename: str) -> str:
    """Valida, preprocesa y guarda una imagen, retorna la ruta del archivo"""
    
    # Convertir bytes a numpy array
    nparr = np.frombuffer(content, np.uint8)
    
    # Intentar decodificar la imagen
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        raise ValueError(f"No se pudo decodificar la imagen: {filename}")
    
    # Verificar dimensiones
    if img.shape[0] < 50 or img.shape[1] < 50:
        raise ValueError(f"Imagen demasiado pequeña: {img.shape}")
    
    print(f"📐 Dimensiones originales de {filename}: {img.shape[1]}x{img.shape[0]}")
    
    # *** PREPROCESAMIENTO ***
    img = preprocess_image(img)
    print(f"✨ Imagen preprocesada: {img.shape[1]}x{img.shape[0]}")
    
    # Guardar la imagen procesada
    temp_path = tempfile.mktemp(suffix=".jpg")
    cv2.imwrite(temp_path, img, [cv2.IMWRITE_JPEG_QUALITY, 95])
    
    if not os.path.exists(temp_path) or os.path.getsize(temp_path) == 0:
        raise ValueError("Error al guardar la imagen procesada")
    
    return temp_path


# ==================== VERIFICACIÓN FACIAL ====================
@app.post("/verify")
async def verify_faces(
    image1: UploadFile = File(...),
    image2: UploadFile = File(...)
):
    if not model_ready:
        raise HTTPException(status_code=503, detail="Modelo aún cargando")

    img1_path = None
    img2_path = None
    
    try:
        # Leer contenido de las imágenes
        content1 = await image1.read()
        content2 = await image2.read()
        
        print(f"\n{'='*60}")
        print(f"📥 Imagen 1: {len(content1)} bytes, nombre: {image1.filename}")
        print(f"📥 Imagen 2: {len(content2)} bytes, nombre: {image2.filename}")
        
        # Validar que las imágenes no están vacías
        if len(content1) == 0:
            raise HTTPException(status_code=400, detail="La primera imagen está vacía")
        if len(content2) == 0:
            raise HTTPException(status_code=400, detail="La segunda imagen está vacía")
        
        # Validar y guardar imágenes
        try:
            img1_path = validate_and_save_image(content1, image1.filename)
            print(f"✅ Imagen 1 validada y guardada: {img1_path}")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"Error en imagen de referencia: {str(e)}")
        
        try:
            img2_path = validate_and_save_image(content2, image2.filename)
            print(f"✅ Imagen 2 validada y guardada: {img2_path}")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"Error en imagen capturada: {str(e)}")

        print("🔍 Iniciando verificación con DeepFace...")
        
        # Verificación con DeepFace
        try:
            result = DeepFace.verify(
                img1_path=img1_path,
                img2_path=img2_path,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR,
                enforce_detection=True
            )
        except ValueError as ve:
            error_str = str(ve)
            print(f"❌ ValueError en DeepFace: {error_str}")
            
            # Intentar sin enforce_detection para obtener más información
            try:
                print("🔄 Reintentando sin enforce_detection para diagnóstico...")
                result_debug = DeepFace.verify(
                    img1_path=img1_path,
                    img2_path=img2_path,
                    model_name=MODEL_NAME,
                    detector_backend=DETECTOR,
                    enforce_detection=False
                )
                print(f"ℹ️ Resultado sin enforce: {result_debug}")
                
                # Si funcionó sin enforce, significa que no detectó rostro
                if 'facial_areas' in result_debug:
                    areas = result_debug['facial_areas']
                    if areas['img1']['x'] == 0 and areas['img1']['y'] == 0:
                        raise ValueError("No se detectó rostro en la imagen de referencia. Sube otra foto donde el rostro sea más visible.")
                    if areas['img2']['x'] == 0 and areas['img2']['y'] == 0:
                        raise ValueError("No se detectó rostro en la foto capturada. Intenta de nuevo con mejor iluminación y mirando de frente.")
                
            except Exception as debug_e:
                print(f"❌ Error en diagnóstico: {debug_e}")
            
            # Determinar qué imagen tiene el problema
            if "img2_path" in error_str or "img2" in error_str:
                raise ValueError("No se pudo detectar un rostro en la foto capturada. Asegúrate de que tu rostro esté bien iluminado y mirando a la cámara. Intenta capturar otra foto.")
            elif "img1_path" in error_str or "img1" in error_str:
                raise ValueError("No se pudo detectar un rostro en la foto de referencia. Por favor sube otra imagen donde el rostro sea claramente visible.")
            else:
                raise ValueError(f"No se pudo detectar rostros en las imágenes. Asegúrate de que ambas fotos muestren claramente el rostro. Error: {error_str}")
        except Exception as e:
            print(f"❌ Error inesperado en DeepFace: {type(e).__name__}: {str(e)}")
            traceback.print_exc()
            raise ValueError(f"Error en el procesamiento: {str(e)}")
        
        # Obtener resultados
        distance = result["distance"]
        threshold_default = result["threshold"]
        
        # *** APLICAR UMBRAL PERSONALIZADO ***
        verified = distance < CUSTOM_THRESHOLD
        
        # Calcular confianza basada en el umbral personalizado
        if CUSTOM_THRESHOLD > 0:
            confidence = max(0.0, min(1.0, 1 - (distance / CUSTOM_THRESHOLD)))
        else:
            confidence = 1.0 if verified else 0.0
        
        print(f"✅ Verificación completada exitosamente")
        print(f"   - Distancia: {distance:.4f}")
        print(f"   - Umbral por defecto: {threshold_default:.4f}")
        print(f"   - Umbral personalizado: {CUSTOM_THRESHOLD:.4f}")
        print(f"   - Verificado: {verified}")
        print(f"   - Confianza calculada: {confidence * 100:.2f}%")
        print(f"{'='*60}\n")

        return JSONResponse({
            "is_same_person": verified,
            "confidence": round(confidence, 3),
            "distance": round(distance, 4),
            "threshold_used": CUSTOM_THRESHOLD,
            "threshold_default": threshold_default,
            "model": MODEL_NAME,
            "detector": DETECTOR,
            "message": (
                "✓ Los rostros corresponden a la misma persona"
                if verified
                else "✗ Los rostros NO corresponden a la misma persona"
            )
        })

    except HTTPException:
        raise
    except ValueError as ve:
        print(f"❌ Error de validación: {ve}")
        print(f"{'='*60}\n")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        error_message = str(e)
        print(f"❌ Error en verificación: {error_message}")
        print(f"❌ Tipo de error: {type(e).__name__}")
        traceback.print_exc()
        print(f"{'='*60}\n")
        
        # Mensajes de error más amigables
        if "Face could not be detected" in error_message:
            error_message = "No se pudo detectar un rostro en una o ambas imágenes. Asegúrate de que las fotos muestren claramente el rostro."
        elif "Invalid image" in error_message:
            error_message = "Imagen inválida. Por favor sube archivos de imagen válidos."
        
        raise HTTPException(status_code=400, detail=error_message)

    finally:
        # Limpiar archivos temporales
        for path in [img1_path, img2_path]:
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                    print(f"🗑️ Archivo temporal eliminado: {path}")
                except Exception as e:
                    print(f"⚠️ No se pudo eliminar {path}: {e}")