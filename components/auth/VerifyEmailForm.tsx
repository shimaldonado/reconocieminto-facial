"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { verifySchema, VerifyFormData } from "@/lib/validators/verify.schema";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authService } from "@/services/auth.service";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function VerifyEmailForm() {
  const router = useRouter();
  const [message, setMessage] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm<VerifyFormData>({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: "" },
  });

  function normalizeCode(v: string) {
    return v.replace(/\D/g, "").slice(0, 6);
  }

  async function onSubmit(data: VerifyFormData) {
    setMessage("");
    await authService.verify({ code: data.code });
    router.push("/schedule");
  }

  async function onResend() {
    setMessage("");
    await authService.resendRegisterOtp();
    setMessage("✅ Código reenviado (mock). Revisa tu correo.");
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          {isSubmitting ? "Verificando..." : "Verificar"}
        </Button>
      </form>

      <Button type="button" variant="outline" onClick={onResend} className="w-full">
        Reenviar código
      </Button>

      {message && <p className="text-sm text-green-700">{message}</p>}
    </div>
  );
}
//npm run dev