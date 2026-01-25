import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Correo inválido"),
  code: z
    .string()
    .min(6, "El código debe tener 6 dígitos")
    .max(6, "El código debe tener 6 dígitos")
    .regex(/^\d{6}$/, "Solo números (6 dígitos)"),
});

export type LoginFormData = z.infer<typeof loginSchema>;
