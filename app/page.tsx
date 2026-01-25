import Link from "next/link";
import { FadeIn } from "@/components/ui/Motion";
import Card from "@/components/ui/Card";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
      <FadeIn>
        <Card className="max-w-md w-full space-y-4 shadow-sm">
          <h1 className="text-2xl font-semibold">Interview Filter</h1>
          <p className="text-sm text-gray-600">
            Selecciona tu flujo: candidato o administrador.
          </p>

          <div className="flex gap-3">
            <Link className="px-4 py-2 rounded-md bg-black text-white text-sm hover:opacity-90" href="/register">
              Candidato
            </Link>
            <Link className="px-4 py-2 rounded-md border text-sm hover:bg-gray-50" href="/admin/login">
              Admin
            </Link>
          </div>
        </Card>
      </FadeIn>
    </main>
  );
}
