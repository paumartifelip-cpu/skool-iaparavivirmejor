/** El dibujo de la portada: el calendario en el día 31 y la hucha, todavía con monedas. */
export default function Dibujo() {
  const coin = (x: number, y: number, r = 25) => (
    <g key={`${x}-${y}`}>
      <circle cx={x} cy={y} r={r} fill="#f7a600" />
      <circle cx={x - 3} cy={y - 3} r={r - 3} fill="#ffe07a" />
      <circle cx={x - 3} cy={y - 3} r={r - 10} fill="none" stroke="#f7a600" strokeWidth="4" />
    </g>
  );
  return (
    <svg viewBox="0 0 520 440" className="gr-art" role="img" aria-label="Un calendario en el día 31 y una hucha llena de monedas">
      <ellipse cx="265" cy="408" rx="235" ry="20" fill="#e8a800" />
      <g transform="rotate(-6 180 200)">
        <rect x="62" y="64" width="250" height="280" rx="26" fill="#1d1a4b" opacity=".22" transform="translate(12 14)" />
        <rect x="62" y="64" width="250" height="280" rx="26" fill="#fff" />
        <path d="M62 90a26 26 0 0 1 26-26h198a26 26 0 0 1 26 26v44H62z" fill="#e5402a" />
        <path d="M112 40v48M262 40v48" stroke="#1d1a4b" strokeWidth="14" strokeLinecap="round" />
        <text x="187" y="290" textAnchor="middle" fontSize="158" fontWeight="800" fill="#1d1a4b" style={{ fontFamily: "var(--g-title), sans-serif" }}>31</text>
      </g>
      {coin(352, 128)}
      {coin(404, 78, 22)}
      {coin(330, 60, 18)}
      <path d="M262 402l-6-46h44v46zM408 402l0-46h42l-6 46z" fill="#b92d1b" />
      <path d="M470 262c22-6 30-24 20-40" fill="none" stroke="#e5402a" strokeWidth="11" strokeLinecap="round" />
      <ellipse cx="354" cy="284" rx="124" ry="98" fill="#f0573f" />
      <path d="M232 302a124 98 0 0 0 246-18c0-10-2-20-5-29-14 62-68 92-128 92-44 0-85-16-113-45z" fill="#d23a25" />
      <path d="M276 214l-10-50 54 26z" fill="#d23a25" />
      <rect x="318" y="190" width="72" height="12" rx="6" fill="#1d1a4b" />
      <ellipse cx="238" cy="296" rx="27" ry="34" fill="#ff8a75" />
      <circle cx="230" cy="288" r="5" fill="#1d1a4b" />
      <circle cx="230" cy="305" r="5" fill="#1d1a4b" />
      <circle cx="282" cy="258" r="9" fill="#1d1a4b" />
      <path d="M268 326c10 9 24 10 34 2" fill="none" stroke="#1d1a4b" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
