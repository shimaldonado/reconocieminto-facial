// interview-filter-ui/components/auth/RegisterForm.tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { authService } from "@/services/auth.service";

type RegisterFormData = {
  email: string;
  firstName: string;
  lastName: string;
};

export default function RegisterForm() {
  const router = useRouter();
  const [data, setData] = useState<RegisterFormData>({
    email: "",
    firstName: "",
    lastName: "",
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    if (!data.email || !data.firstName || !data.lastName) {
      setMsg("❌ Completa correo, nombres y apellidos.");
      return;
    }

    setLoading(true);
    try {
      await authService.register({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
      });

      localStorage.setItem("candidate_email", data.email);
      localStorage.setItem("candidate_firstName", data.firstName);
      localStorage.setItem("candidate_lastName", data.lastName);

      // ✅ PRO: después de registrar, lo ideal es ir a schedule primero
      router.push("/schedule");
    } catch (e: any) {
      setMsg(`❌ No se pudo registrar: ${e?.message ?? "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-3" onSubmit={onSubmit}>
      <div>
        <label className="text-sm font-medium">Correo</label>
        <Input value={data.email} onChange={(e) => setData((p) => ({ ...p, email: e.target.value }))} />
      </div>

      <div>
        <label className="text-sm font-medium">Nombres</label>
        <Input value={data.firstName} onChange={(e) => setData((p) => ({ ...p, firstName: e.target.value }))} />
      </div>

      <div>
        <label className="text-sm font-medium">Apellidos</label>
        <Input value={data.lastName} onChange={(e) => setData((p) => ({ ...p, lastName: e.target.value }))} />
      </div>

      <Button className="w-full" disabled={loading} type="submit">
        {loading ? "Registrando..." : "Registrar"}
      </Button>

      {msg && (
        <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
          {msg}
        </p>
      )}
    </form>
  );
}
