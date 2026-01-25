import Link from "next/link";
import RegisterForm from "@/components/auth/RegisterForm";
import Card from "@/components/ui/Card";
import { FadeIn } from "@/components/ui/Motion";

export default function RegisterPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <FadeIn>
        <Card className="max-w-md w-full space-y-4 shadow-sm">
          <h1 className="text-2xl font-semibold">Registro</h1>
          <p className="text-sm text-gray-600">
            Ingresa tus datos para agendar la entrevista.
          </p>

          <RegisterForm />

          <p className="text-sm">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="underline">
              Inicia sesión
            </Link>
          </p>
        </Card>
      </FadeIn>
    </main>
  );
}
//npm run dev