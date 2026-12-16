"use client";

import { useState } from "react";
import { emailTypo } from "@/lib/auth/email-typo";

/**
 * Lo que necesita el formulario para no dejar pasar un email mal escrito («gmial.com», «hotmal.es»…):
 * la sugerencia (null si parece bien o si la persona ya dijo que el suyo es así) y si hay que pararle antes de seguir.
 */
export function useEmailCheck(email: string) {
  const clean = email.trim().toLowerCase().replace(/\s+/g, "");
  const [kept, setKept] = useState("");
  const [warn, setWarn] = useState(false);
  const typo = kept === clean ? null : emailTypo(email);
  return {
    typo,
    warn: warn && !!typo,
    /** Al pulsar el botón de seguir: si el email parece mal escrito, se para y se lo pregunta. */
    stop: () => {
      if (!typo) return false;
      setWarn(true);
      return true;
    },
    keep: () => {
      setKept(clean);
      setWarn(false);
    },
  };
}

/**
 * Caja del email para gente con poca práctica: se ve en grande con qué email entrará y, si parece mal escrito,
 * ofrece corregirlo con un toque (o decir «el mío está bien así»).
 */
export default function EmailField({
  value,
  onChange,
  check,
  className,
  placeholder = "Tu email",
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  check: ReturnType<typeof useEmailCheck>;
  className: string;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const clean = value.trim().toLowerCase().replace(/\s+/g, "");
  return (
    <div className="w-full">
      <input
        name="email"
        type="email"
        required
        maxLength={200}
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
      {check.typo ? (
        <div
          role={check.warn ? "alert" : undefined}
          className={`mt-2 rounded-2xl px-4 py-3 text-[15px] leading-snug ring-1 ${
            check.warn ? "bg-[#ffd60a]/25 text-[#fff1b0] ring-[#ffd60a]/60" : "bg-[#ffd60a]/15 text-[#ffe27a] ring-[#ffd60a]/30"
          }`}
        >
          {check.warn && <b className="mb-1 block text-white">Antes de seguir, revisa tu email: parece mal escrito.</b>}
          ¿Quisiste decir <b className="break-all text-white">{check.typo}</b>?
          <span className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChange(check.typo!)}
              className="rounded-full bg-[rgb(255,255,255)] px-4 py-2 max-sm:min-h-12 text-[14px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]"
            >
              Sí, corrígelo
            </button>
            <button type="button" onClick={check.keep} className="rounded-full bg-white/10 px-4 py-2 max-sm:min-h-12 text-[14px] font-semibold text-white ring-1 ring-white/20 hover:bg-white/20">
              No, el mío está bien así
            </button>
          </span>
        </div>
      ) : (
        clean.includes("@") && (
          <p className="mt-2 px-2 text-[14px] text-white/55 max-sm:mt-1 max-sm:leading-snug">
            Entrarás con: <b className="break-all text-white/90">{clean}</b><span className="max-sm:hidden">. Revisa que esté bien escrito.</span>
          </p>
        )
      )}
    </div>
  );
}
