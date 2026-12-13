"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { syncViewMode } from "@/lib/courses/view-actions";

/** En un dispositivo nuevo: copia Aventura o Master de la cuenta a este navegador, una sola vez y sin que se note. */
export default function ViewModeSync() {
  const router = useRouter();
  useEffect(() => {
    syncViewMode()
      .then(() => router.refresh())
      .catch(() => {});
  }, [router]);
  return null;
}
