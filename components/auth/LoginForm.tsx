// interview-filter-ui/components/auth/LoginForm.tsx
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, LoginFormData } from "@/lib/validators/login.schema";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authService } from "@/services/auth.service";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function LoginForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", code: "" },
  });

  function normalizeCode(value: string) {
    return value.replace(/\D/g, "").slice(0, 6);
  }

  async function onSendCode() {
    setMessage("");
    const email = watch("email");

    if (!email) {
      setMessage("❌ Escribe tu correo primero.");
      return;
    }

    try {
      await authService.sendLoginOtp(email);
      setMessage("✅ Código enviado (mock). Revisa tu correo.");
    } catch (e: any) {
      setMessage(`❌ No se pudo enviar el código: ${e?.message ?? "Error"}`);
    }
  }

  async function onSubmit(data: LoginFormData) {
    setMessage("");

    try {
      await authService.login(data);

      localStorage.setItem("candidate_email", data.email);

      // Limpieza de sesión previa
      localStorage.removeItem("interview_id");
      localStorage.removeItem("interview_date");
      localStorage.removeItem("interview_time");
      localStorage.removeItem("candidate_photo_ok");
      localStorage.removeItem("candidate_photo");

      router.push("/schedule");
    } catch (e: any) {
      setMessage(`❌ No se pudo iniciar sesión: ${e?.message ?? "Error"}`);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">Correo electrónico</label>
          <Input type="email" {...register("email")} />
          {errors.email && <p className="text-red-600 text-xs">{errors.email.message}</p>}
        </div>

        <Button type="button" variant="outline" onClick={onSendCode} className="w-full">
          Enviar código
        </Button>

        <div>
          <label className="block text-sm font-medium">Código (6 dígitos)</label>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            {...register("code", {
              onChange: (e) => setValue("code", normalizeCode(e.target.value)),
            })}
            className="tracking-widest"
          />
          {errors.code && <p className="text-red-600 text-xs">{errors.code.message}</p>}
        </div>

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Ingresando..." : "Continuar"}
        </Button>
      </form>

      {message && (
        <p className={message.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
          {message}
        </p>
      )}
    </div>
  );
}
