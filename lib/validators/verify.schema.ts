import { z } from "zod";

export const verifySchema = z.object({
  code: z
    .string()
    .min(6, "El código debe tener 6 dígitos")
    .max(6, "El código debe tener 6 dígitos")
    .regex(/^\d{6}$/, "Solo números (6 dígitos)"),
});

export type VerifyFormData = z.infer<typeof verifySchema>;
