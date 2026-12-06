import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/auth";

export default async function Home() {
  redirect((await getCurrentUser()) ? "/classroom" : "/unete");
}
