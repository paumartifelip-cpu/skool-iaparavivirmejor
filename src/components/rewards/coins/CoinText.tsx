import { Fragment } from "react";
import Coin from "./Coin";

/** El emoji 🪙 sale plateado en muchos sistemas: aquí se cambia siempre por la moneda de oro de la escuela. */
export default function CoinText({ text }: { text: string }) {
  if (!text.includes("🪙")) return <>{text}</>;
  return (
    <>
      {text.split("🪙").map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <Coin />}
          {part}
        </Fragment>
      ))}
    </>
  );
}
