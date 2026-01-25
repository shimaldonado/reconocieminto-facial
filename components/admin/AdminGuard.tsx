"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminAuthService } from "@/services/admin-auth.service";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const logged = adminAuthService.isLoggedIn();
    if (!logged) {
      router.replace("/admin/login");
      return;
    }
    setOk(true);
  }, [router]);

  if (!ok) return null; // evita “flash” antes de redirigir

  return <>{children}</>;
}

