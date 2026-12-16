"use client";

import { useEffect } from "react";

/** Enciende public/sw.js: si no hay internet, sale una pantalla amable en vez del error del navegador. */
export default function AppWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
