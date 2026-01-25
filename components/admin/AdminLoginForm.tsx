"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminLoginSchema, AdminLoginFormData } from "@/lib/validators/admin-login.schema";
import { adminAuthService } from "@/services/admin-auth.service";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";

export default function AdminLoginForm() {
  const router = useRouter();
  const [msg, setMsg] = useState<string>("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdminLoginFormData>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(data: AdminLoginFormData) {
    setMsg("");
    try {
      await adminAuthService.login(data);
      router.push("/admin/candidates");
    } catch (e: any) {
      setMsg(`❌ ${e?.message ?? "Error al iniciar sesión"}`);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-sm font-medium">Correo</label>
        <Input type="email" {...register("email")} />
        {errors.email && <p className="text-red-600 text-xs">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium">Contraseña</label>
        <Input type="password" {...register("password")} />
        {errors.password && <p className="text-red-600 text-xs">{errors.password.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Ingresando..." : "Ingresar"}
      </Button>

      {msg && (
        <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
          {msg}
        </p>
      )}

      <div className="text-xs text-gray-500">
        Demo: <span className="font-mono">admin@demo.com</span> /{" "}
        <span className="font-mono">admin123</span>
      </div>
    </form>
  );
}
//npm run dev