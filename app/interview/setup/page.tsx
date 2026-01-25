"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import Card from "@/components/ui/Card";
import { FadeIn } from "@/components/ui/Motion";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

import {
  interviewService,
  InterviewType,
  Seniority,
  Lang,
} from "@/services/interview.service";
import { rolesService, JobRole } from "@/services/roles.service";

// const ROLES = [
//   "Backend Developer",
//   "Frontend Developer",
//   "Full Stack Developer",
//   "Data Scientist",
//   "DevOps Engineer",
//   "QA Engineer",
// ];

export default function InterviewSetupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [photoOk, setPhotoOk] = useState(false);

  // const [role, setRole] = useState(ROLES[0]);
  // const [seniority, setSeniority] = useState<Seniority>("junior");
  // const [interviewType, setInterviewType] = useState<InterviewType>("mixed");
  // const [language, setLanguage] = useState<Lang>("es");

  // const [skills, setSkills] = useState("python, fastapi");
  // const [loading, setLoading] = useState(false);
  // const [msg, setMsg] = useState("");


  // ✅ Roles dinámicos
  const [availableRoles, setAvailableRoles] = useState<JobRole[]>([]);
  const [role, setRole] = useState("");
  
  const [seniority, setSeniority] = useState<Seniority>("junior");
  const [interviewType, setInterviewType] = useState<InterviewType>("mixed");
  const [language, setLanguage] = useState<Lang>("es");
  const [skills, setSkills] = useState("python, fastapi");
  
  const [loading, setLoading] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [msg, setMsg] = useState("");


// ✅ Cargar roles disponibles
  useEffect(() => {
    (async () => {
      try {
        const roles = await rolesService.getActiveRoles();
        setAvailableRoles(roles);
        if (roles.length > 0) {
          setRole(roles[0].name); // Seleccionar primero por defecto
        }
      } catch (e) {
        console.error("Error cargando roles:", e);
        setMsg("⚠️ No se pudieron cargar los roles disponibles");
      } finally {
        setLoadingRoles(false);
      }
    })();
  }, []);


  useEffect(() => {
    const e = localStorage.getItem("candidate_email") ?? "";
    const fn = localStorage.getItem("candidate_firstName") ?? "";
    const ln = localStorage.getItem("candidate_lastName") ?? "";

    const d = localStorage.getItem("interview_date") ?? "";
    const t = localStorage.getItem("interview_time") ?? "";
    const p = (localStorage.getItem("candidate_photo_ok") ?? "") === "1";

    setEmail(e);
    setFirstName(fn);
    setLastName(ln);
    setDate(d);
    setTime(t);
    setPhotoOk(p);

    // ✅ Guardrails: Si falta email, ir a login
    if (!e) {
      router.replace("/login");
      return;
    }
    
    // ✅ Guardrails: Si falta schedule, ir a agendar
    if (!d || !t) {
      router.replace("/schedule");
      return;
    }
    
    // ✅ CORREGIDO: Si falta foto Y nombres, ir a register primero
    if (!fn || !ln) {
      router.replace("/register");
      return;
    }
    
    // ✅ Si falta solo foto, ir a face-capture
    if (!p) {
      router.replace("/face-capture");
      return;
    }
  }, [router]);

  const hasEmail = Boolean(email);
  const hasFullName = Boolean(firstName && lastName);
  const hasSchedule = Boolean(date && time);

  const canStart = useMemo(() => {
    return hasEmail && hasFullName && hasSchedule && photoOk && !loading;
  }, [hasEmail, hasFullName, hasSchedule, photoOk, loading]);

  function onLogout() {
    localStorage.removeItem("candidate_email");
    localStorage.removeItem("candidate_firstName");
    localStorage.removeItem("candidate_lastName");
    localStorage.removeItem("interview_date");
    localStorage.removeItem("interview_time");
    localStorage.removeItem("candidate_photo_ok");
    localStorage.removeItem("candidate_photo");
    localStorage.removeItem("interview_id");
    // router.push("/login");
    router.push("/");
  }

  function goLogin() {
    router.push("/login");
  }

  function goRegister() {
    router.push("/register");
  }

  function goSchedule() {
    router.push("/schedule");
  }

  function goFaceCapture() {
    router.push("/face-capture");
  }

  async function onStart() {
    setMsg("");

    if (!hasEmail) {
      setMsg("❌ Debes iniciar sesión para continuar.");
      router.push("/login");
      return;
    }
    
    if (!hasSchedule) {
      setMsg("❌ Primero agenda tu entrevista en el calendario.");
      router.push("/schedule");
      return;
    }
    
    if (!hasFullName) {
      setMsg("❌ Completa nombres y apellidos (registro) para poder iniciar.");
      router.push("/register");
      return;
    }
    
    if (!photoOk) {
      setMsg("❌ Primero captura tu rostro para validar identidad.");
      router.push("/face-capture");
      return;
    }

    setLoading(true);
    try {
      await interviewService.ensureCandidate({
        email,
        first_name: firstName,
        last_name: lastName,
      });

      const resp = await interviewService.generateQuestions({
        candidate_email: email,
        role,
        seniority,
        interview_type: interviewType,
        language,
        skills: skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });

      localStorage.setItem("interview_id", String(resp.interview_id));

      router.push(`/interview/live?interviewId=${resp.interview_id}`);
    } catch (e: any) {
      setMsg(`❌ Error: ${e?.message ?? "No se pudo iniciar la entrevista"}`);
    } finally {
      setLoading(false);
    }
  }

  if (loadingRoles) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p className="text-gray-600">Cargando roles disponibles...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <FadeIn>
        <Card className="max-w-lg w-full space-y-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold">Preparar entrevista</h1>
              <p className="text-sm text-gray-700">
                Todo listo. Ahora generamos preguntas personalizadas con IA.
              </p>
            </div>

            <Button variant="outline" onClick={onLogout}>
              Cerrar sesión
            </Button>
          </div>

          {/* ✅ Checklist de pasos */}
          <div className="border rounded-lg p-3 text-sm bg-gray-50 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span>
                ✅ Agenda: <span className="text-green-700">{date} {time}</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span>
                ✅ Foto: <span className="text-green-700">Verificada</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span>
                ✅ Datos: <span className="text-green-700">{firstName} {lastName}</span>
              </span>
            </div>
          </div>

          {/* Datos del candidato (solo lectura) */}
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Correo</label>
              <Input value={email} readOnly className="bg-gray-100" />
            </div>
            <div>
              <label className="text-sm font-medium">Nombres</label>
              <Input value={firstName} readOnly className="bg-gray-100" />
            </div>
            <div className="md:col-span-2">
              <label className="text-sm font-medium">Apellidos</label>
              <Input value={lastName} readOnly className="bg-gray-100" />
            </div>
          </div>

          {/* Selección para preguntas IA */}
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Rol</label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {availableRoles.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
              {availableRoles.find(r => r.name === role)?.description && (
                <p className="text-xs text-gray-500 mt-1">
                  {availableRoles.find(r => r.name === role)?.description}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-medium">Seniority</label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={seniority}
                onChange={(e) => setSeniority(e.target.value as Seniority)}
              >
                <option value="junior">Junior</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium">Tipo de entrevista</label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value as InterviewType)}
              >
                <option value="hr">HR</option>
                <option value="technical">Técnica</option>
                <option value="mixed">Mixta</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium">Idioma</label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Lang)}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Skills (separadas por coma)</label>
            <Input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="ventas, comunicacion, trabajo en equipo"
            />
          </div>

          <Button onClick={onStart} disabled={!canStart} className="w-full">
            {loading ? "Generando preguntas con IA..." : "Iniciar entrevista"}
          </Button>

          {msg && (
            <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
              {msg}
            </p>
          )}

          <p className="text-xs text-gray-500">
            Al iniciar, el LLM generará preguntas personalizadas según tu perfil.
          </p>
        </Card>
      </FadeIn>
    </main>
  );
}