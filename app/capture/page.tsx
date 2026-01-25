// interview-filter-ui/app/capture/page.tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CaptureRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/face-capture");
  }, [router]);

  return null;
}
