from __future__ import annotations

import os
import io
import time
from datetime import datetime
from typing import Optional, List, Tuple

import numpy as np
import cv2
from PIL import Image

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from sqlmodel import SQLModel, Field, Session, create_engine, select
from sqlalchemy import Column
from sqlalchemy.dialects.sqlite import BLOB

from insightface.app import FaceAnalysis

import mediapipe as mp


# =========================
# CONFIG
# =========================
DB_URL = os.getenv("FACE_DB_URL", "sqlite:///./face.db")
UPLOAD_DIR = os.getenv("FACE_UPLOAD_DIR", "rostros")
FRONT_ORIGIN = os.getenv("FRONT_ORIGIN", "http://localhost:8000")

# Liveness (blink) config
# EAR más bajo => ojo más "cerrado"
DEFAULT_THRESHOLD = 0.50          # más estricto para impostores
LIVENESS_EAR_DROP = 0.03          # más permisivo para blink real en webcam
LIVENESS_MIN_FACE_SIM = 0.35      # ok



os.makedirs(os.path.join(UPLOAD_DIR, "enroll"), exist_ok=True)
os.makedirs(os.path.join(UPLOAD_DIR, "verify"), exist_ok=True)

engine = create_engine(DB_URL, connect_args={"check_same_thread": False})


# =========================
# DB MODELS
# =========================
class Person(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    subject_id: str = Field(index=True, unique=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)
    updated_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)


class FaceSample(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    person_id: int = Field(index=True, foreign_key="person.id")

    image_path: str
    embedding: bytes = Field(sa_column=Column(BLOB, nullable=False))

    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False)


def init_db():
    SQLModel.metadata.create_all(engine)


def db_session() -> Session:
    return Session(engine)


# =========================
# FACE ENGINE (InsightFace)
# =========================
class FaceEngine:
    def __init__(self):
        self.app = FaceAnalysis(name="buffalo_l")
        self.app.prepare(ctx_id=-1, det_size=(640, 640))

    def get_embedding_from_bgr(self, img_bgr: np.ndarray) -> np.ndarray:
        faces = self.app.get(img_bgr)
        if not faces:
            raise ValueError("No se detectó ningún rostro. Mejora iluminación y mira a la cámara.")

        # rostro más grande
        faces = sorted(
            faces,
            key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]),
            reverse=True
        )
        emb = faces[0].embedding.astype(np.float32)
        emb = emb / (np.linalg.norm(emb) + 1e-12)
        return emb

    def get_embedding_from_path(self, image_path: str) -> np.ndarray:
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError("No se pudo leer la imagen.")
        return self.get_embedding_from_bgr(img)

    @staticmethod
    def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
        return float(np.dot(a.astype(np.float32), b.astype(np.float32)))

    def best_match(self, emb_live: np.ndarray, refs: List[np.ndarray], threshold: float) -> Tuple[bool, float]:
        if not refs:
            return False, -1.0
        scores = [self.cosine_similarity(emb_live, r) for r in refs]
        best = float(np.max(scores))
        return (best >= threshold), best


_engine: Optional[FaceEngine] = None


def get_engine() -> FaceEngine:
    global _engine
    if _engine is None:
        _engine = FaceEngine()
    return _engine


# =========================
# MEDIAPIPE LIVENESS (Blink)
# =========================
class LivenessEngine:
    """
    Blink detection con FaceMesh:
    - Recibe 3 frames
    - Calcula EAR por frame
    - Si hay caída de EAR suficiente => blink probable
    """

    def __init__(self):
        self.mp_face_mesh = mp.solutions.face_mesh
        self.mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=True,
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=0.5
        )

        # Landmarks relevantes para EAR (aproximación)
        # Ojo izquierdo
        self.L = {
            "outer": 33,
            "inner": 133,
            "upper1": 159,
            "lower1": 145,
            "upper2": 160,
            "lower2": 144,
        }
        # Ojo derecho
        self.R = {
            "outer": 362,
            "inner": 263,
            "upper1": 386,
            "lower1": 374,
            "upper2": 387,
            "lower2": 373,
        }

    @staticmethod
    def _dist(p1, p2) -> float:
        return float(np.linalg.norm(np.array(p1) - np.array(p2)))

    def _ear_for_eye(self, lm, eye_map) -> float:
        # EAR = (|p2-p6| + |p3-p5|) / (2*|p1-p4|)
        p1 = lm[eye_map["outer"]]
        p4 = lm[eye_map["inner"]]
        p2 = lm[eye_map["upper1"]]
        p6 = lm[eye_map["lower1"]]
        p3 = lm[eye_map["upper2"]]
        p5 = lm[eye_map["lower2"]]

        vertical = self._dist(p2, p6) + self._dist(p3, p5)
        horizontal = 2.0 * self._dist(p1, p4) + 1e-12
        return vertical / horizontal

    def ear(self, img_bgr: np.ndarray) -> float:
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        res = self.mesh.process(img_rgb)
        if not res.multi_face_landmarks:
            raise ValueError("Liveness: no se detectó rostro en uno de los frames.")

        face = res.multi_face_landmarks[0]
        h, w = img_bgr.shape[:2]

        # convertir landmarks a coordenadas píxel
        lm = []
        for p in face.landmark:
            lm.append((p.x * w, p.y * h))

        ear_l = self._ear_for_eye(lm, self.L)
        ear_r = self._ear_for_eye(lm, self.R)
        return float((ear_l + ear_r) / 2.0)

    def blink_from_ears(self, ears: List[float]) -> bool:
        # buscamos patrón simple: alto -> bajo -> alto
        if len(ears) < 3:
            return False
        e1, e2, e3 = ears[0], ears[1], ears[2]
        drop = (max(e1, e3) - e2)
        return drop >= LIVENESS_EAR_DROP


_liveness: Optional[LivenessEngine] = None


def get_liveness_engine() -> LivenessEngine:
    global _liveness
    if _liveness is None:
        _liveness = LivenessEngine()
    return _liveness


# =========================
# HELPERS
# =========================
def save_upload_as_jpg(file: UploadFile, dest_path: str) -> None:
    raw = file.file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Imagen vacía.")

    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Archivo no es una imagen válida.")

    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    img.save(dest_path, format="JPEG", quality=92)


def upload_to_bgr(file: UploadFile) -> np.ndarray:
    raw = file.file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Imagen vacía.")
    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Archivo no es una imagen válida.")

    np_img = np.array(img)  # RGB
    bgr = cv2.cvtColor(np_img, cv2.COLOR_RGB2BGR)
    return bgr


# =========================
# FASTAPI APP
# =========================
app = FastAPI(title="Face Recognition API (PRO)", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONT_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()
    get_engine()
    get_liveness_engine()


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "face-api-pro",
        "identity_threshold": DEFAULT_THRESHOLD,
        "liveness_ear_drop": LIVENESS_EAR_DROP,
    }


@app.get("/face/exists")
def face_exists(subject_id: str):
    subject_id = subject_id.strip().lower()
    with db_session() as session:
        person = session.exec(select(Person).where(Person.subject_id == subject_id)).first()
        if not person:
            return {"ok": True, "subject_id": subject_id, "exists": False, "samples": 0}

        samples = session.exec(select(FaceSample).where(FaceSample.person_id == person.id)).all()
        return {"ok": True, "subject_id": subject_id, "exists": True, "samples": len(samples)}


@app.post("/face/enroll")
async def enroll_add_sample(subject_id: str, image: UploadFile = File(...)):
    """
    ENROLL / ADD SAMPLE:
    - Si no existe subject_id, crea Person.
    - Siempre agrega una nueva muestra (foto + embedding).
    """
    subject_id = subject_id.strip().lower()
    if not subject_id:
        raise HTTPException(status_code=400, detail="subject_id es requerido.")

    ts = int(time.time())
    dest_path = os.path.join(UPLOAD_DIR, "enroll", f"{subject_id}_{ts}.jpg")
    save_upload_as_jpg(image, dest_path)

    engine_face = get_engine()
    try:
        emb = engine_face.get_embedding_from_path(dest_path)
    except Exception as e:
        try:
            os.remove(dest_path)
        except Exception:
            pass
        raise HTTPException(status_code=400, detail=str(e))

    with db_session() as session:
        person = session.exec(select(Person).where(Person.subject_id == subject_id)).first()
        if not person:
            person = Person(subject_id=subject_id, created_at=datetime.utcnow(), updated_at=datetime.utcnow())
            session.add(person)
            session.commit()
            session.refresh(person)

        sample = FaceSample(
            person_id=person.id,
            image_path=dest_path,
            embedding=emb.tobytes(),
            created_at=datetime.utcnow()
        )
        session.add(sample)

        person.updated_at = datetime.utcnow()
        session.add(person)

        session.commit()

        count = session.exec(select(FaceSample).where(FaceSample.person_id == person.id)).all()

    return {
        "ok": True,
        "subject_id": subject_id,
        "message": "Sample added",
        "samples": len(count)
    }


@app.post("/face/verify")
async def verify_identity(subject_id: str, image: UploadFile = File(...), threshold: Optional[float] = None):
    """
    Verificación de identidad (solo cara):
    - Compara contra TODAS las muestras guardadas
    - Toma el mejor score
    """
    subject_id = subject_id.strip().lower()
    if not subject_id:
        raise HTTPException(status_code=400, detail="subject_id es requerido.")

    ts = int(time.time())
    dest_path = os.path.join(UPLOAD_DIR, "verify", f"{subject_id}_{ts}.jpg")
    save_upload_as_jpg(image, dest_path)

    engine_face = get_engine()
    try:
        emb_live = engine_face.get_embedding_from_path(dest_path)
    except Exception as e:
        try:
            os.remove(dest_path)
        except Exception:
            pass
        raise HTTPException(status_code=400, detail=str(e))

    with db_session() as session:
        person = session.exec(select(Person).where(Person.subject_id == subject_id)).first()
        if not person:
            raise HTTPException(status_code=404, detail="No existe registro facial para este subject_id.")

        rows = session.exec(select(FaceSample).where(FaceSample.person_id == person.id)).all()
        if not rows:
            raise HTTPException(status_code=404, detail="No hay muestras faciales guardadas para este subject_id.")

        refs = [np.frombuffer(r.embedding, dtype=np.float32) for r in rows]

    th = float(threshold) if threshold is not None else DEFAULT_THRESHOLD
    matched, best_score = engine_face.best_match(emb_live, refs, th)

    return {
        "ok": True,
        "subject_id": subject_id,
        "matched": matched,
        "best_score": best_score,
        "threshold": th,
        "samples_used": len(refs)
    }


@app.post("/face/liveness-verify")
async def liveness_verify(
    subject_id: str,
    image1: UploadFile = File(...),
    image2: UploadFile = File(...),
    image3: UploadFile = File(...),
    threshold: Optional[float] = None
):
    """
    LIVENESS + IDENTITY:
    - Recibe 3 frames capturados desde webcam.
    - 1) Consistencia: embeddings entre frames (misma persona)
    - 2) Liveness: blink (EAR) OR movimiento de cabeza (nariz)
    - 3) Identidad: compara frame2 contra DB (best match)
    """
    subject_id = subject_id.strip().lower()
    if not subject_id:
        raise HTTPException(status_code=400, detail="subject_id es requerido.")

    engine_face = get_engine()
    live_engine = get_liveness_engine()

    # 0) leer frames a memoria (BGR)
    bgr1 = upload_to_bgr(image1)
    bgr2 = upload_to_bgr(image2)
    bgr3 = upload_to_bgr(image3)

    # 1) embeddings de las 3 frames (para consistencia + usar frame2 como "live")
    try:
        emb1 = engine_face.get_embedding_from_bgr(bgr1)
        emb2 = engine_face.get_embedding_from_bgr(bgr2)
        emb3 = engine_face.get_embedding_from_bgr(bgr3)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Embeddings: {str(e)}")

    # Consistencia: mismas persona entre frames
    sim12 = engine_face.cosine_similarity(emb1, emb2)
    sim23 = engine_face.cosine_similarity(emb2, emb3)
    consistent = (sim12 >= LIVENESS_MIN_FACE_SIM) and (sim23 >= LIVENESS_MIN_FACE_SIM)

    # 2) Liveness (blink) con EAR
    try:
        ear1 = live_engine.ear(bgr1)
        ear2 = live_engine.ear(bgr2)
        ear3 = live_engine.ear(bgr3)
        blink = live_engine.blink_from_ears([ear1, ear2, ear3])
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Liveness(EAR): {str(e)}")

    # 2b) Liveness alternativo: movimiento de cabeza usando NARIZ (FaceMesh)
    # Si el usuario mueve la cabeza un poco, la nariz cambia de posición en pantalla
    motion_ok = False
    motion_score = None
    try:
        def nose_xy(img_bgr: np.ndarray) -> Tuple[float, float]:
            img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
            res = live_engine.mesh.process(img_rgb)
            if not res.multi_face_landmarks:
                raise ValueError("No se detectó rostro para motion.")
            face = res.multi_face_landmarks[0]
            h, w = img_bgr.shape[:2]
            nose = face.landmark[1]  # landmark 1 = nose tip aprox
            return float(nose.x * w), float(nose.y * h)

        x1, y1 = nose_xy(bgr1)
        x2, y2 = nose_xy(bgr2)
        x3, y3 = nose_xy(bgr3)

        d12 = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
        d23 = ((x3 - x2) ** 2 + (y3 - y2) ** 2) ** 0.5
        d13 = ((x3 - x1) ** 2 + (y3 - y1) ** 2) ** 0.5

        motion_score = float(max(d12, d23, d13))
        # Umbral en pixeles (ajustable). 6-10 suele ir bien en webcam.
        motion_ok = motion_score >= 7.0
    except Exception:
        # si motion falla, no lo usamos; no tiramos error para no dañar el login
        motion_ok = False
        motion_score = None

    # 3) Verificación identidad contra DB usando emb2 (frame del medio)
    with db_session() as session:
        person = session.exec(select(Person).where(Person.subject_id == subject_id)).first()
        if not person:
            raise HTTPException(status_code=404, detail="No existe registro facial para este subject_id.")

        rows = session.exec(select(FaceSample).where(FaceSample.person_id == person.id)).all()
        if not rows:
            raise HTTPException(status_code=404, detail="No hay muestras guardadas para este subject_id.")

        refs = [np.frombuffer(r.embedding, dtype=np.float32) for r in rows]

    th = float(threshold) if threshold is not None else DEFAULT_THRESHOLD
    matched, best_score = engine_face.best_match(emb2, refs, th)

    # Resultado final:
    # Liveness se cumple si hay blink O si hay movimiento leve
    liveness_ok = bool(blink or motion_ok)
    passed = bool(liveness_ok and consistent and matched)

    return {
        "ok": True,
        "subject_id": subject_id,
        "passed": passed,
        "identity_matched": matched,
        "best_score": best_score,
        "threshold": th,
        "liveness_ok": liveness_ok,
        "liveness_blink": blink,
        "liveness_motion": motion_ok,
        "motion_score": motion_score,
        "frames_consistent": consistent,
        "frame_sims": {"sim12": sim12, "sim23": sim23},
        "ears": {"ear1": ear1, "ear2": ear2, "ear3": ear3},
        "samples_used": len(refs),
    }
