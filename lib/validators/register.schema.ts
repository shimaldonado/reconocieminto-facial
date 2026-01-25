import { z } from "zod";

export const registerSchema = z.object({
  email: z
    .string()
    .email("Correo inválido"),
  firstName: z
    .string()
    .min(2, "El nombre es muy corto"),
  lastName: z
    .string()
    .min(2, "El apellido es muy corto"),
});

export type RegisterFormData = z.infer<typeof registerSchema>;
