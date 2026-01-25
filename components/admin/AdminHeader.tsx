"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { adminAuthService } from "@/services/admin-auth.service";

export default function AdminHeader({ title }: { title: string }) {
  const router = useRouter();

  function onLogout() {
    adminAuthService.logout();
    router.push("/admin/login");
  }

  return (
    <div className="flex items-center justify-between">
      <h1 className="text-2xl font-semibold">{title}</h1>

      <div className="flex gap-2">
        <Link className="px-4 py-2 rounded-md border text-sm hover:bg-gray-50" href="/admin/candidates">
          Candidatos
        </Link>
        <Link className="px-4 py-2 rounded-md border text-sm hover:bg-gray-50" href="/admin/roles">
                  Roles

        </Link>
        <Link className="px-4 py-2 rounded-md border text-sm hover:bg-gray-50" href="/admin/schedule">
          Horarios
        </Link>
        <Button variant="outline" onClick={onLogout}>
          Cerrar sesión
        </Button>
      </div>
    </div>
  );
}
