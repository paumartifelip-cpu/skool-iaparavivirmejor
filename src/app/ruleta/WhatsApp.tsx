/** Botón de WhatsApp con el mensaje ya escrito: para escribir a Pau, según el premio (src/app/api/regalo-whatsapp), o con «share», para mandar ese texto a quien se quiera. */
export default function WhatsApp({ gift, share, code, text, className = "" }: { gift?: "llamada" | "dias" | "escuela" | "beta" | "oferta"; share?: string; code?: string; text: string; className?: string }) {
  return (
    <a href={share ? `https://wa.me/?text=${encodeURIComponent(share)}` : `/api/regalo-whatsapp?de=${gift}${code ? `&n=${code}` : ""}`} target="_blank" rel="noopener noreferrer" className={`tr-press flex min-h-[58px] w-full items-center justify-center gap-3 rounded-full bg-[#0b5c4b] px-5 py-2 text-center text-[18px] font-extrabold leading-tight text-white ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-7 w-7 shrink-0 fill-none stroke-white" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 3.2 3.1z" />
        <path d="M9 8.2c-.6 3.4 3.300 7.300 6.800 6.800l.6-1.700-2-1.100-1 .9c-1-.5-1.900-1.400-2.400-2.400l.9-1-1.100-2z" fill="#fff" stroke="none" />
      </svg>
      <span className="text-balance">{text}</span>
    </a>
  );
}
