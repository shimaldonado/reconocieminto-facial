"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FaceCaptureCamera from "@/components/face/FaceCaptureCamera";
import { interviewService } from "@/services/interview.service";

export default function FaceCapturePage() {
  const router = useRouter();
  const [photo, setPhoto] = useState<string>("");
  const [msg, setMsg] = useState<string>("");

  useEffect(() => {
    const email = localStorage.getItem("candidate_email");
    const date = localStorage.getItem("interview_date");
    const time = localStorage.getItem("interview_time");

    // ✅ Guard rails PRO: si falta algo, no lo dejes aquí
    if (!email) {
      router.replace("/login");
      return;
    }
    if (!date || !time) {
      router.replace("/schedule");
      return;
    }
  }, [router]);

  async function onSave() {
    setMsg("");

    if (!photo) {
      setMsg("❌ Primero captura una foto.");
      return;
    }

    const email = localStorage.getItem("candidate_email") || "";
    if (!email) {
      setMsg("❌ No hay candidate_email. Vuelve a login/registro.");
      router.replace("/login");
      return;
    }

    // Si vienes por login, puede que NO existan nombres en localStorage
    const firstName = localStorage.getItem("candidate_firstName") || "Candidato";
    const lastName = localStorage.getItem("candidate_lastName") || "SinApellido";

    try {
      // ✅ 0) guardar en localStorage para el flujo
      localStorage.setItem("candidate_photo", photo);
      localStorage.setItem("candidate_photo_ok", "1");

      // ✅ 1) ASEGURAR candidato en DB ANTES de subir foto (evita 404 Candidate not found)
      await interviewService.ensureCandidate({
        email,
        first_name: firstName,
        last_name: lastName,
      });

      // ✅ 2) subir foto al backend
      await interviewService.uploadPhoto({
        candidate_email: email,
        photo_base64: photo,
      });
      setMsg("✅ Foto guardada. Redirigiendo al inicio para login...");
      // router.push("/interview/setup")
      // ✅ CAMBIO CRÍTICO: Ir al home (login) en lugar de setup
      setTimeout(() => {
        router.push("/");
      }, 1500);
    } catch (e: any) {
      setMsg(`❌ ${e?.message ?? "Error al guardar foto"}`);
    }
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Captura de rostro</h1>
          <Link className="px-4 py-2 rounded-md border text-sm" href="/schedule">
            Volver
          </Link>
        </div>

        <p className="text-sm text-gray-800">
          Enciende la cámara y toma una foto clara de tu rostro. (Luego validaremos
          identidad con reconocimiento facial).
        </p>

        {msg && (
          <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
            {msg}
          </p>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <div className="border rounded-lg p-4">
            <FaceCaptureCamera onCaptured={setPhoto} />
          </div>

          <div className="border rounded-lg p-4 space-y-3">
            <h2 className="text-lg font-semibold">Foto capturada</h2>

            {!photo ? (
              <p className="text-sm text-gray-800">Aún no has tomado una foto.</p>
            ) : (
              <img src={photo} alt="Foto capturada" className="w-full rounded-md border" />
            )}

            <button
              onClick={onSave}
              disabled={!photo}
              className={[
                "w-full py-2 rounded-md text-sm",
                photo ? "bg-black text-white" : "bg-gray-300 text-gray-600 cursor-not-allowed",
              ].join(" ")}
            >
              Guardar y continuar
            </button>

            <p className="text-xs text-gray-500">
              Nota: ahora sí se guarda localmente y también se sube al backend.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
