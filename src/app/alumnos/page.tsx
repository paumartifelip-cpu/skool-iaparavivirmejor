import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/auth";
import { datosAlumnos } from "@/lib/alumnos/datos";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import Actualizar from "./Actualizar";
import Panel from "./Panel";

/** alumnos.paumartifelip.com: solo Pau. Sin entrar, a la contraseña; si entra otra persona, no ve nada. */
export default async function AlumnosPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin")
    return (
      <main className="mx-auto max-w-[520px] px-5 py-20 text-center">
        <h1 className="text-[28px] font-extrabold">Esta página es privada</h1>
        <p className="mt-2 text-[18px] text-[#5b6070]">Tus clases están en la escuela.</p>
        <a href={OFFICIAL_URL} className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#14161f] px-6 text-[17px] font-semibold text-white">Ir a la escuela</a>
      </main>
    );
  const datos = await datosAlumnos();
  if (!datos) return <main className="px-5 py-20 text-center text-[18px]">Todavía no hay datos de los alumnos.</main>;
  return (
    <>
      <Actualizar skoolAl={datos.skoolAl} stripeAl={datos.stripeAl} />
      <Panel datos={datos} hoy={new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" })} />
    </>
  );
}
