import { redirect } from "next/navigation";

// El mercado ahora vive dentro de la tienda («Para lucir»): un solo sitio para comprar.
export default function MercadoPage() {
  redirect("/tienda");
}
