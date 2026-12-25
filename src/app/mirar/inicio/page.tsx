import HomeView from "@/components/home/HomeView";
import { inicio, LUCIA } from "@/lib/mirar/datos";

export default async function Page() {
  return <HomeView home={await inicio()} name={LUCIA.name} />;
}
