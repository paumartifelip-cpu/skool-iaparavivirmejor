import GameScreen from "@/components/game/GameScreen";
import Locked from "@/components/game/Locked";
import { requireUser } from "@/lib/auth";
import { myFamilies } from "@/lib/game";
import { weekEvent } from "@/lib/game-events";
import { features } from "@/lib/game-features";
import { FAMILY_STEPS, fmtMult } from "@/lib/game-rules";

export const metadata = { title: "Familias" };

export default async function FamiliasPage() {
  const user = await requireUser();
  const F = features(user);
  const steps: [string, string][] = [
    ["Cada estantería es una familia", "Los cursos de la misma estantería forman una familia de cromos."],
    ["Junta cromos de la misma", "2 cromos → ×1,5 · 3 → ×2 · 4 o más → ×3."],
    ["Todos pagan más", "En la tirada y en lo que producen cada día."],
  ];
  if (!F.familias.open)
    return (
      <GameScreen eyebrow="Colecciona" title="Familias" steps={steps}>
        <Locked f={F.familias} />
      </GameScreen>
    );
  const families = myFamilies(user.id);
  const ev = weekEvent();
  return (
    <GameScreen eyebrow="Colecciona" title="Familias" steps={steps}>
        <section className="rounded-[28px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)] p-6 sm:p-8">
          <div className="flex flex-wrap gap-2 text-[13px]">
            {FAMILY_STEPS.map((s) => (
              <span key={s.owned} className="rounded-full bg-page px-3 py-1 font-semibold text-ink-2">
                {s.owned === 4 ? "4 o más" : s.owned} {s.owned === 1 ? "cromo" : "cromos"} → {fmtMult(s.mult)}
              </span>
            ))}
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {families.map((f) => {
              const next = FAMILY_STEPS.find((s) => s.owned > f.owned && s.mult > f.mult);
              const star = ev.code === "familia" && ev.shelf === f.shelf;
              return (
                <div key={f.shelf} className={`rounded-2xl border p-4 ${star ? "border-[#ffcd2e] bg-[#fff8dc]" : f.owned ? "border-[#d9d2ff] bg-[#faf8ff]" : "border-line"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <b className="text-[15px]">
                      {f.shelf}
                      {star && <span className="ml-2 rounded-full bg-[#ffcd2e] px-2 py-0.5 text-[11px] font-black text-[#1b1240]">×2 ESTA SEMANA</span>}
                    </b>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[13px] font-black ${
                        f.mult > 1 ? "bg-[#ffcd2e] text-[#1b1240]" : "bg-page text-mute"
                      }`}
                    >
                      {fmtMult(f.mult)}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {f.cards.map((c) =>
                      c.mine ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={c.id}
                          src={c.image ?? ""}
                          alt={c.name}
                          title={`${c.name} · número ${c.dice}`}
                          className="h-[50px] w-[36px] rounded-md object-cover shadow"
                          style={{ objectPosition: `50% ${c.focus}%` }}
                        />
                      ) : (
                        <span key={c.id} title="Aún no lo tienes" className="grid h-[50px] w-[36px] place-items-center rounded-md bg-[#ecebf3] text-[14px] font-bold text-[#b3b0c4]">
                          ?
                        </span>
                      ),
                    )}
                  </div>
                  <p className="mt-2 text-[13px] text-ink-2">
                    {f.owned === 0
                      ? "Termina uno de sus cursos para empezar esta familia."
                      : next && next.owned <= f.cards.length
                        ? `Tienes ${f.owned} de ${f.cards.length}. Con ${next.owned - f.owned} más, cada uno paga ${fmtMult(next.mult)}.`
                        : `Tienes ${f.owned} de ${f.cards.length}. ¡Multiplicador máximo!`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
    </GameScreen>
  );
}
