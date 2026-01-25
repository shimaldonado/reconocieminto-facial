// interview-filter-ui/app/interview/page.tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function InterviewRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/interview/setup");
  }, [router]);

  return null;
}
