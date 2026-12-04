import Link from "next/link";
import Coin from "@/components/coins/Coin";
import Dice from "@/components/game/Dice";
import GameHub, { Countdown, type Tile } from "@/components/game/GameHub";
import { requireUser } from "@/lib/auth";
import { cityOf } from "@/lib/city";
import { balanceOf, chestReadyAt, serverTime, settleLastWeek, weekStanding, weekWindow } from "@/lib/coins";
import { myFamilies, myGameCards, settleMissedRolls, todayRoll } from "@/lib/game";
import { weekEvent } from "@/lib/game-events";
import { features } from "@/lib/game-features";
import { CONSOLATION_AFTER, eventAt, fmtMult, TIERS, WELCOME_DAYS } from "@/lib/game-rules";
import { gangIdOf, getGang, settleGangWeek } from "@/lib/gangs";
import { piquesLeft, unseenPiques } from "@/lib/pique";
import { seasonState, settleLastSeason } from "@/lib/season";
import { levelOf } from "@/lib/social";
import { TIERS as CARD_TIERS } from "@/lib/card-designs";
import { playerCard } from "@/lib/player-card";
import { lastWeekStar, settleStar, weeklyRewardState } from "@/lib/weekly";
import { db } from "@/lib/db";
import { SBCS } from "@/lib/sbc-rules";
import { DIVISION_COLORS, divisionOf, settleDivisions } from "@/lib/divisions";
import { myEmpire, WORLD } from "@/lib/world";
import { teamOf, todayDuel } from "@/lib/equipo";
import { resultOf } from "@/lib/equipo-rules";

export const metadata = { title: "Juego" };

const daysLeft = (iso: string, now: number) => Math.max(0, Math.ceil((Date.parse(iso) - now) / 864e5));

type Spot = { eyebrow: string; title: string; text: string; cta: string; href: string; image?: string | null; dice?: [number, number]; countdown?: string };

export default async function JuegoPage() {
  const user = await requireUser();
  settleMissedRolls(user.id);
  settleLastWeek();
  settleLastSeason();
  settleGangWeek();
  settleStar();
  settleDivisions();
  const now = serverTime();
  const F = features(user);
  const ev = weekEvent();
  const nextEv = eventAt(new Date(Date.parse(weekWindow().endsAt) + 864e5));
  const season = seasonState(user.id);
  const gifts = season.tiers.filter((x) => x.reached && !x.claimed).length;
  const t = todayRoll(user.id);
  const mine = myGameCards(user.id);
  const chestReady = chestReadyAt(user.id) === null;
  const unseen = unseenPiques(user.id);
  const left = piquesLeft(user.id);
  const city = cityOf(user.id);
  const built = Object.values(city).reduce((n, l) => n + l, 0);
  const gang = gangIdOf(user.id) ? getGang(gangIdOf(user.id)!) : null;
  const bestFamily = myFamilies(user.id)[0];
  const standing = weekStanding(user.id);
  const balance = balanceOf(user.id);
  const level = levelOf(user.id);
  const card = playerCard(user.id)!;
  const weekly = weeklyRewardState(user.id);
  const star = lastWeekStar();
  const sbcDone = (db.prepare("SELECT COUNT(*) AS n FROM sbc_claims WHERE user_id = ? AND period IN (?, 'siempre')").get(user.id, weekWindow().key) as { n: number }).n;
  const div = user.role === "admin" ? null : divisionOf(user.id);
  const empire = gang ? myEmpire(gang.id) : null;
  const worldOwned = (db.prepare("SELECT COUNT(*) AS n FROM world_owners").get() as { n: number }).n;
  const equipo = teamOf(user.id);
  const duelToday = todayDuel(user.id);
  const spare = (db.prepare("SELECT COALESCE(SUM(copies), 0) AS n FROM user_cards WHERE user_id = ?").get(user.id) as { n: number }).n;

  // Lo que toca ahora (la imagen grande de arriba), por orden de importancia
  let spot: Spot;
  if (!F.tirada.open)
    spot = {
      eyebrow: "Empieza aquí",
      title: "Consigue tu primer cromo",
      text: "Termina tu primer curso: te llevas su cromo y empieza a jugar por ti en la tirada de cada día.",
      cta: "Ir a los cursos",
      href: "/classroom",
      dice: [3, 4],
    };
  else if (t.out && !t.seen)
    spot = {
      eyebrow: "La tirada de hoy",
      title: "¡Ya han salido los dados!",
      text: "Mira si ha salido el número de alguno de tus cromos y cobra lo que te toque.",
      cta: "Ver la tirada",
      href: "/juego/tirada",
      dice: [6, 6],
    };
  else if (weekly.available)
    spot = {
      eyebrow: "Recompensas de la semana",
      title: `Acabaste en liga ${weekly.league.name} ${weekly.league.emoji}`,
      text: `Te esperan ${weekly.reward.coins} monedas${weekly.reward.pack ? " y un sobre" : ""}. Recógelas antes del domingo.`,
      cta: "Recoger",
      href: "/juego/semana",
    };
  else if (!duelToday)
    spot = {
      eyebrow: `Tu Equipo · ${equipo.comp.emoji} ${equipo.comp.name}`,
      title: "Hoy compite tu equipo",
      text: `Tus 5 cromos salen con fuerza ${equipo.stats.strength} (${equipo.form.emoji} ${equipo.form.label.toLowerCase()}). Cada lección que haces esta semana los pone más en forma.`,
      cta: "Competir",
      href: "/juego/equipo",
      image: "/seed/equipo/escenario.jpg",
    };
  else if (card.media > card.seen)
    spot = {
      eyebrow: "Tu carta de alumno",
      title: card.seen === 0 ? "Ya tienes tu carta" : `Tu media ha subido a ${card.media}`,
      text: "Mira cómo ha quedado y qué te falta para la siguiente categoría.",
      cta: "Ver mi carta",
      href: "/juego/carta",
      image: card.avatar,
    };
  else if (gifts > 0)
    spot = {
      eyebrow: `Temporada ${season.n} · ${season.name}`,
      title: gifts === 1 ? "Tienes un regalo esperándote" : `Tienes ${gifts} regalos esperándote`,
      text: "Has subido escalones en el pase de temporada. Recógelos antes de seguir.",
      cta: "Recoger",
      href: "/juego/temporada",
      image: season.card.image,
    };
  else if (unseen > 0)
    spot = {
      eyebrow: "Piques",
      title: unseen === 1 ? "Te han hecho un pique" : `Te han hecho ${unseen} piques`,
      text: "Mira quién ha sido. Puedes devolvérsela durante 7 días sin gastar tu carta de la semana.",
      cta: "Ver qué ha pasado",
      href: "/juego/piques",
    };
  else if (chestReady)
    spot = { eyebrow: "Tienda", title: "Tu cofre gratis está listo", text: "Ábrelo y llévate monedas. Se vuelve a cargar solo.", cta: "Abrir el cofre", href: "/tienda" };
  else
    spot = {
      eyebrow: "La próxima tirada",
      title: "Los dados salen en",
      text: t.seen && t.roll ? `Hoy salió el ${t.roll.sum}. Vuelve a las 20:00 para la siguiente.` : "Cada día a las 20:00 la escuela tira 2 dados. Si suman el número de un cromo tuyo, cobras.",
      cta: "Ver mis números",
      href: "/juego/tirada",
      dice: [5, 2],
      countdown: t.nextAt,
    };

  const ownedImages = mine.map((c) => c.image).filter((x): x is string => !!x);
  const tiles: Tile[] = [
    {
      id: "equipo",
      href: "/juego/equipo",
      title: "Tu Equipo",
      status: duelToday
        ? `Hoy: ${duelToday.gf}-${duelToday.ga} ${resultOf(duelToday) === "win" ? "✅" : resultOf(duelToday) === "draw" ? "🤝" : "❌"}`
        : `${equipo.comp.emoji} Hoy: ${equipo.comp.name}`,
      about: "Tus 5 mejores cromos forman un equipo y compiten cada día contra el de otro alumno de tu división.",
      how: ["Cada cromo tiene un rol: Estratega, Creativo, Vendedor, Constructor o Conector.", "Cada día hay una competición y un rol rinde más: elige a tus 5.", "Si aprendes esta semana, tu equipo compite en forma."],
      open: true,
      when: "",
      left: "",
      badge: duelToday ? 0 : 1,
      bg: "linear-gradient(160deg,#5b2be0,#0a84ff)",
      images: ["/seed/equipo/escenario.jpg"],
      emoji: "🏆",
    },
    {
      id: "carta",
      href: "/juego/carta",
      title: "Tu carta",
      status: `Media ${card.media} · ${CARD_TIERS[card.tier].name}`,
      about: "Tu carta de alumno, como la de un jugador. Su media sube con todo lo que aprendes y participas.",
      how: ["6 estadísticas: constancia, cursos, tests, comunidad, ayuda y colección.", "Bronce, plata, oro y élite a partir de 85.", "Tu media se ve junto a tu nombre en la comunidad."],
      open: true,
      when: "",
      left: "",
      badge: card.media > card.seen ? 1 : 0,
      bg: CARD_TIERS[card.tier].bg,
      images: card.avatar ? [card.avatar] : [],
      emoji: "🃏",
    },
    {
      id: "mundo",
      href: "/juego/mundo",
      title: "El mundo",
      status: empire ? `${gang!.emoji} ${empire.count} país${empire.count === 1 ? "" : "es"} · tesoro ${empire.treasury}` : `${WORLD.length - worldOwned} países libres`,
      about: "Las pandillas se reparten el mapa del mundo con monedas. Para no perder vuestros países, hay que seguir aprendiendo.",
      how: ["Cada miembro aporta monedas al tesoro de la pandilla.", "Conquistad países libres o los de pandillas que no aprenden.", "Vuestros países pagan tributo cada día."],
      open: true,
      when: "",
      left: "",
      badge: 0,
      bg: "radial-gradient(circle at 30% 30%,#1fa37a,#0b3d5a 50%,#06122e 90%)",
      images: [],
      emoji: "🌍",
    },
    {
      id: "division",
      href: "/juego/division",
      title: "Divisiones",
      status: div ? `División ${div.division}` : "Así van tus alumnos",
      about: "Compites cada semana con los de tu división. Los mejores suben; quien no aprende, baja.",
      how: ["Todos empiezan en la División 10.", "El lunes sube el 25 % mejor de cada división, con premio.", "Quien gana menos de 15 monedas en la semana, baja."],
      open: true,
      when: "",
      left: "",
      badge: 0,
      bg: div ? DIVISION_COLORS[div.division] : DIVISION_COLORS[1],
      images: [],
      emoji: "🏆",
    },
    {
      id: "semana",
      href: "/juego/semana",
      title: "Tu semana",
      status: weekly.available ? "¡Recompensas listas!" : star ? `⭐ ${star.name.split(" ")[0]}` : "Alumno de la semana",
      about: "Cada lunes, recompensas según tu liga y un alumno de la semana con carta especial.",
      how: ["Gana monedas aprendiendo durante la semana.", "El lunes recoges tu premio según tu liga.", "Quien más aprendió es el alumno de la semana."],
      open: true,
      when: "",
      left: "",
      badge: weekly.available ? 1 : 0,
      bg: "radial-gradient(circle at 50% 20%,#5a4a1a,#0d0d0d 70%)",
      images: [],
      emoji: "⭐",
    },
    {
      id: "retos",
      href: "/juego/retos",
      title: "Retos de plantilla",
      status: `${sbcDone} de ${SBCS.length} hechos · ${spare} repetidas`,
      about: "Entrega copias repetidas de tus cromos y llévate monedas, sobres o una carta especial.",
      how: ["Elige un reto: cada uno pide copias distintas.", "Pon tus repetidas o pulsa «Rellenar solo».", "Se renuevan cada lunes."],
      open: true,
      when: "",
      left: "",
      badge: 0,
      bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)",
      images: [],
      emoji: "🧩",
    },
    {
      id: "tirada",
      href: "/juego/tirada",
      title: "La tirada",
      status: !t.out ? "Sale a las 20:00" : t.seen ? `Hoy salió el ${t.roll?.sum}` : "¡Ya ha salido!",
      about: "Cada día a las 20:00 salen dos dados. Si suman el número de uno de tus cromos, cobras.",
      how: ["Cada cromo tiene un número del 2 al 12.", "A las 20:00 la escuela tira 2 dados para todos.", "Si suman tu número, cobras. El 2 y el 12 pagan más."],
      open: F.tirada.open,
      when: F.tirada.when,
      left: F.tirada.left,
      badge: t.out && !t.seen && F.tirada.open ? 1 : 0,
      bg: "radial-gradient(circle at 50% 30%,#2f7bff 0%,#0b2a6b 60%,#06122e 100%)",
      images: [],
      emoji: "🎲",
    },
    {
      id: "temporada",
      href: "/juego/temporada",
      title: "Temporada",
      status: `Escalón ${season.tier} de ${TIERS}`,
      about: `Un camino gratis de ${TIERS} escalones con regalos. El último es un cromo que solo existe esta temporada.`,
      how: ["Gana monedas aprendiendo y jugando.", "Cada 40 monedas subes un escalón y te llevas su regalo.", `Quedan ${daysLeft(season.end, now)} días para llegar al final.`],
      open: true,
      when: "",
      left: "",
      badge: gifts,
      bg: "linear-gradient(160deg,#ff2d55,#ff9f0a)",
      images: season.card.image ? [season.card.image] : [],
      emoji: "🌟",
    },
    {
      id: "familias",
      href: "/juego/familias",
      title: "Familias",
      status: bestFamily && bestFamily.owned ? `Tu mejor familia: ${fmtMult(bestFamily.mult)}` : "Junta cromos",
      about: "Los cromos de la misma estantería son una familia. Cuantos más juntes, más paga cada uno.",
      how: ["2 cromos de la misma familia → ×1,5.", "3 cromos → ×2. 4 o más → ×3.", "Vale para la tirada y para lo que producen cada día."],
      open: F.familias.open,
      when: F.familias.when,
      left: F.familias.left,
      badge: 0,
      bg: "linear-gradient(160deg,#5b2be0,#1c0b4f)",
      images: ownedImages.slice(0, 3),
      emoji: "👨‍👩‍👧",
    },
    {
      id: "tienda",
      href: "/tienda",
      title: "Cofre y sobres",
      status: chestReady ? "¡Cofre listo!" : "Sobres de cromos",
      about: "Abre tu cofre gratis cada pocas horas y compra sobres para subir tus cromos de nivel.",
      how: ["El cofre gratis se carga solo cada 4 horas.", "Los sobres traen copias de tus cromos.", "Con copias y monedas, tus cromos suben de nivel y ganan más."],
      open: true,
      when: "",
      left: "",
      badge: chestReady ? 1 : 0,
      bg: "linear-gradient(160deg,#ffcd2e,#c77700)",
      images: [],
      emoji: "🎁",
    },
    {
      id: "piques",
      href: "/juego/piques",
      title: "Piques",
      status: ev.code === "paz" ? "Semana de la paz" : left ? `Te queda${left === 1 ? "" : "n"} ${left} carta${left === 1 ? "" : "s"}` : "Carta usada",
      about: "Una carta por semana para sacarle monedas a otro miembro… y que te la devuelva.",
      how: ["Elige una carta: Foco, Inspección o Trato.", "Le quitas monedas del monedero (nunca nivel ni puesto).", "Si hoy has aprendido algo, nadie te puede hacer un pique."],
      open: F.piques.open,
      when: F.piques.when,
      left: F.piques.left,
      badge: F.piques.open ? unseen : 0,
      bg: "linear-gradient(160deg,#ff3b6b,#5a0b4d)",
      images: [],
      emoji: "⚡",
    },
    {
      id: "ciudad",
      href: "/juego/ciudad",
      title: "Tu ciudad",
      status: `${built} de 12 niveles`,
      about: "Construye edificios con tus monedas. Cada uno te da un poder para el resto del juego.",
      how: ["Observatorio, Fábrica, Puerto y Casino.", "Cada edificio tiene 3 niveles.", "Se vuelve a construir cada temporada."],
      open: F.ciudad.open,
      when: F.ciudad.when,
      left: F.ciudad.left,
      badge: 0,
      bg: "linear-gradient(160deg,#00c2a8,#04384a)",
      images: [],
      emoji: "🏙️",
    },
    {
      id: "pandillas",
      href: "/juego/pandillas",
      title: "Pandillas",
      status: gang ? `${gang.emoji} ${gang.name}` : "Sin pandilla",
      about: "Juega en equipo: un reto semanal entre todos y una liga de pandilla contra pandilla.",
      how: ["Crea una pandilla o únete a una (2 a 10 personas).", "Reto: 10 lecciones por persona a la semana.", "Si lo conseguís, sobre para cada uno."],
      open: F.pandillas.open,
      when: F.pandillas.when,
      left: F.pandillas.left,
      badge: 0,
      bg: "linear-gradient(160deg,#34c759,#0b3d2a)",
      images: [],
      emoji: "👥",
    },
  ];

  const loop = [
    ["📘", "Aprende", "Termina cursos"],
    ["🎴", "Consigue cromos", "Uno por cada curso"],
    ["🪙", "Ganan monedas", "En la tirada y cada día"],
    ["⬆️", "Mejóralos", "Sube de nivel y construye"],
  ];

  return (
    <div className="space-y-10">
      {/* Accesos directos: lo que antes estaba en el menú de arriba */}
      <nav className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ["🛍️", "Tienda", "Camisetas, banderas y celebraciones", "/tienda", "linear-gradient(135deg,#ff2d95,#5a16b8)"],
          ["🎁", "Cofre gratis", chestReady ? "¡Listo para abrir!" : "Y sobres de cromos", "/tienda?ver=cofre", "linear-gradient(135deg,#ffcd2e,#c77700)"],
          ["🏆", "Clasificación", "Niveles y liga", "/leaderboards", "linear-gradient(135deg,#0a84ff,#0b2a6b)"],
        ].map(([emoji, name, sub, href, bg]) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-[22px] bg-white/[.07] p-3 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-white/[.12]"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-[24px] shadow-[0_8px_20px_rgba(0,0,0,.35)] transition group-hover:scale-110" style={{ background: bg }}>
              {emoji}
            </span>
            <span className="min-w-0">
              <b className="block text-[16px] leading-tight">{name}</b>
              <span className="block truncate text-[13px] text-white/60">{sub}</span>
            </span>
          </Link>
        ))}
      </nav>

      {/* Lo que toca ahora */}
      <section className="relative min-h-[380px] overflow-hidden rounded-[32px] ring-1 ring-white/10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,#1f4fd1_0%,#0b1640_45%,#070a17_100%)]" />
        {spot.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={spot.image} alt="" className="absolute inset-y-0 right-0 h-full w-[60%] object-cover [mask-image:linear-gradient(90deg,transparent,#000_45%)]" style={{ objectPosition: "50% 20%" }} />
        )}
        {spot.dice && (
          <div className="cr-float absolute right-[8%] top-1/2 hidden -translate-y-1/2 gap-6 md:flex">
            <Dice value={spot.dice[0]} size={130} className="rotate-[-12deg] shadow-[0_30px_80px_rgba(47,123,255,.55)]" />
            <Dice value={spot.dice[1]} size={130} className="translate-y-10 rotate-[14deg] shadow-[0_30px_80px_rgba(123,47,247,.55)]" />
          </div>
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,10,23,.92)_0%,rgba(7,10,23,.55)_50%,transparent_80%)]" />
        <div className="relative flex min-h-[380px] max-w-[560px] flex-col justify-center p-8 sm:p-12">
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">{spot.eyebrow}</p>
          <h1 className="mt-3 text-[40px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[56px]">
            {spot.title}
            {spot.countdown && (
              <span className="mt-1 block text-[56px] text-white sm:text-[72px]">
                <Countdown serverNow={now} target={spot.countdown} />
              </span>
            )}
          </h1>
          <p className="mt-4 text-[18px] leading-relaxed text-white/75">{spot.text}</p>
          <Link
            href={spot.href}
            className="mt-7 inline-flex w-fit items-center gap-2 game-cta rounded-full px-7 py-3 text-[17px] font-semibold text-[#070a17] shadow-[0_10px_40px_rgba(255,255,255,.25)] transition hover:scale-[1.03]"
          >
            {spot.cta} <span aria-hidden>›</span>
          </Link>
        </div>
      </section>

      {/* Cómo funciona, en 4 pasos */}
      <section>
        <h2 className="text-[22px] font-bold tracking-[-0.01em]">Cómo funciona</h2>
        <ol className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {loop.map(([e, title, d], i) => (
            <li key={title} className="relative flex items-center gap-3 rounded-2xl bg-white/[.06] p-4 ring-1 ring-white/10">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-[24px]">{e}</span>
              <span className="leading-tight">
                <span className="text-[12px] font-semibold text-white/50">{i + 1}</span>
                <b className="block text-[16px]">{title}</b>
                <span className="text-[13px] text-white/60">{d}</span>
              </span>
              {i < loop.length - 1 && <span className="absolute -right-3 top-1/2 z-[1] hidden -translate-y-1/2 text-[20px] text-white/40 md:block">›</span>}
            </li>
          ))}
        </ol>
      </section>

      <GameHub tiles={tiles} />

      {/* Esta semana y tu progreso */}
      <section className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div className="flex items-center gap-5 rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[20px] bg-white/10 text-[34px]">{ev.emoji}</span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#ff9f0a]">Evento · quedan {daysLeft(weekWindow().endsAt, now)} días</p>
            <p className="text-[22px] font-bold tracking-[-0.02em]">{ev.name}</p>
            <p className="text-[15px] text-white/70">{ev.text}</p>
            <p className="mt-1 text-[13px] text-white/45">
              La semana que viene: {nextEv.emoji} {nextEv.name}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            ["Nivel", String(level), "/logros"],
            [`Liga ${standing.league.name}`, `${standing.rank}º`, "/leaderboards"],
            ["Monedas", String(balance), "/tienda"],
          ].map(([k, v, href]) => (
            <Link key={k} href={href} className="flex flex-col justify-center rounded-[22px] bg-white/[.06] p-4 text-center ring-1 ring-white/10 transition hover:bg-white/10">
              <span className="text-[30px] font-bold tracking-[-0.03em]">
                {k === "Monedas" && <Coin size={22} className="mr-1" />}
                {v}
              </span>
              <span className="text-[13px] text-white/60">{k}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Reglas para jugar tranquilo */}
      <section className="grid gap-x-8 gap-y-5 border-t border-white/10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Nunca pierdes por no entrar", `Las tiradas que te pierdes se cobran solas al volver. Si llevas ${WELCOME_DAYS} días fuera, te espera un regalo.`],
          ["La mala suerte tiene premio", `Tras ${CONSOLATION_AFTER} tiradas sin cobrar, la siguiente te da monedas seguras.`],
          ["Sin atracones", "Los cromos llenan su almacén en 24 horas y hay pocas cartas de pique."],
          ["Crece contigo", "Cada curso nuevo trae un cromo nuevo, con su número y su familia."],
        ].map(([h, d]) => (
          <div key={h}>
            <p className="text-[15px] font-semibold">{h}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-white/55">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
