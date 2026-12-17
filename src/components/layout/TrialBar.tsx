import Link from "next/link";
import { trialDaysLeft, trialLeftText } from "@/lib/billing/trial";

/**
 * Prueba gratis (enlaces de 7 días y 1 mes): arriba de todo, cuántos días le quedan y el botón para hacerse miembro.
 * Los dos últimos días se ve más (fondo oscuro y reloj: cambia la luz y la forma, no solo el color).
 */
export default function TrialBar({ until }: { until: string }) {
  const days = trialDaysLeft(until);
  const last = days <= 2;
  return (
    <div
      role="status"
      data-trial
      className={`mb-5 flex flex-wrap items-center gap-3 rounded-[22px] px-4 py-3 max-sm:mb-5 sm:flex-nowrap sm:px-5 ${last ? "bg-[#14161f] text-white" : "bg-[#fff1e8] text-[#14161f] ring-1 ring-[#f6d3bd]"}`}
    >
      <span aria-hidden data-trial-ico className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${last ? "bg-white/15" : "bg-white"}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {last ? (
            <>
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5M9 2h6" />
            </>
          ) : (
            <>
              <rect x="3" y="8" width="18" height="4" rx="1" />
              <path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
            </>
          )}
        </svg>
      </span>
      <p className="min-w-0 flex-1 basis-[calc(100%-52px)] text-[17px] font-semibold leading-snug sm:basis-auto">
        {trialLeftText(days)}
        <span data-trial-sub className={`block text-[14px] font-normal ${last ? "text-white/75" : "text-[#4a5163]"}`}>Después, para seguir, hazte miembro.</span>
      </p>
      <Link
        href="/suscripcion"
        className={`inline-flex min-h-12 shrink-0 items-center justify-center rounded-full px-5 text-[16px] font-semibold max-sm:w-full ${last ? "bg-[#ff6a1a] text-white hover:bg-[#f25c0c]" : "bg-[#14161f] text-white hover:bg-black"}`}
      >
        Hacerme miembro
      </Link>
    </div>
  );
}
