import { useId } from "react";

/** Logo del álbum: tres cromos en abanico, el de delante dorado con una estrella. */
export default function AlbumLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#67e8f9" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset=".45" stopColor="#ffcd2e" />
          <stop offset="1" stopColor="#e8860c" />
        </linearGradient>
      </defs>
      <rect x="9" y="9" width="20" height="28" rx="4" fill={`url(#${id}a)`} transform="rotate(-16 19 23)" />
      <rect x="19" y="9" width="20" height="28" rx="4" fill={`url(#${id}b)`} transform="rotate(14 29 23)" />
      <rect x="14" y="11" width="20" height="28" rx="4" fill={`url(#${id}c)`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" />
      <path d="M17 11h6l-9 16v-9a4 4 0 0 1 3-7z" fill="#fff" opacity=".35" />
      <path
        d="M24 18.2l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z"
        fill="#fff"
        stroke="#b45309"
        strokeOpacity=".35"
        strokeWidth=".8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
