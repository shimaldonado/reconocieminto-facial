import Link from "next/link";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import Card from "@/components/ui/Card";
import { FadeIn } from "@/components/ui/Motion";

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <FadeIn>
        <Card className="max-w-md w-full space-y-4 shadow-sm">
          <h1 className="text-2xl font-semibold">Admin Login</h1>
          <p className="text-sm text-gray-800">
            Acceso solo para administradores.
          </p>

          <AdminLoginForm />

          <p className="text-sm">
            <Link href="/" className="underline">
              Volver al inicio
            </Link>
          </p>
        </Card>
      </FadeIn>
    </main>
  );
}

