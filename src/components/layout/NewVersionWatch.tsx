"use client";

import { useEffect } from "react";
import { isStaleVersion, reloadForNewVersion } from "@/lib/core/stale-version";

/**
 * Si se publica una versión nueva mientras alguien tiene la página abierta, sus botones apuntan a la versión vieja.
 * Aquí se nota (el servidor avisa con una cabecera, o falla al cargar un trozo de código) y la página se recarga sola.
 */
export default function NewVersionWatch() {
  useEffect(() => {
    const orig = window.fetch;
    const wrapped: typeof fetch = async (...args) => {
      const res = await orig(...args);
      if (res.headers.get("x-nextjs-action-not-found") === "1") reloadForNewVersion();
      return res;
    };
    window.fetch = wrapped;
    const onErr = (e: ErrorEvent | PromiseRejectionEvent) => {
      if (isStaleVersion("reason" in e ? e.reason : e.error ?? e.message)) reloadForNewVersion();
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
    return () => {
      if (window.fetch === wrapped) window.fetch = orig;
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onErr);
    };
  }, []);
  return null;
}
