"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Enlace que empieza a cargar la página en cuanto pasas el ratón (o pones el dedo) encima:
 * al hacer clic ya está lista. Sin intención no carga nada, para no gastar base de datos.
 */
export default function IntentLink({ onMouseEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof Link>) {
  const [hot, setHot] = useState(false);
  return (
    <Link
      {...props}
      prefetch={hot ? true : false}
      onMouseEnter={(e) => {
        setHot(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setHot(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setHot(true);
        onFocus?.(e);
      }}
    />
  );
}
