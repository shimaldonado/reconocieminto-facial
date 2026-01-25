import Link from "next/link";
import VerifyEmailForm from "@/components/auth/VerifyEmailForm";
import Card from "@/components/ui/Card";
import { FadeIn } from "@/components/ui/Motion";

export default function VerifyEmailPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <FadeIn>
        <Card className="max-w-md w-full space-y-4 shadow-sm">
          <h1 className="text-2xl font-semibold">Verificar correo</h1>
          <p className="text-sm text-gray-600">
            Te enviamos un código de 6 dígitos a tu correo.
          </p>

          <VerifyEmailForm />

          <p className="text-sm">
            ¿Te equivocaste de correo?{" "}
            <Link href="/register" className="underline">
              Volver a registro
            </Link>
          </p>
        </Card>
      </FadeIn>
    </main>
  );
}
//npm run dev