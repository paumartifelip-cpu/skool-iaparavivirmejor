"use client";

import { useState } from "react";

export default function Copiar({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copiar el cupón ${code}`}
      onClick={() => void navigator.clipboard.writeText(code).then(() => (setOk(true), setTimeout(() => setOk(false), 2000)))}
      className="min-h-12 shrink-0 rounded-full bg-[#14161f] px-5 text-[16px] font-bold text-white"
    >
      {ok ? "✓ Copiado" : "Copiar"}
    </button>
  );
}
