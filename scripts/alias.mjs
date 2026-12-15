// Para que los programas de scripts/ entiendan los atajos «@/…» del código (src/…), como hace la web.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
  },
});
