import VmStore from "@/components/vm/VmStore";
import { MAX_PROTECTORS, PACK_PRICE, PROTECTOR_PRICE } from "@/lib/game/vm-cards";
import { BIG_PACK, DEAL_OFF, EXTRA_ATTACK_PRICE, GOLD_PACK_PRICE, MAX_EXTRA_BUY } from "@/lib/game/vm-rules";
import { LUCIA, tienda } from "@/lib/mirar/datos";

export default async function Page() {
  return (
    <VmStore
      chars={await tienda()}
      coins={LUCIA.coins}
      packs={1}
      prices={{ pack: PACK_PRICE, big: BIG_PACK, gold: GOLD_PACK_PRICE, extra: { price: EXTRA_ATTACK_PRICE, bought: 0, max: MAX_EXTRA_BUY }, protector: { price: PROTECTOR_PRICE, have: 1, max: MAX_PROTECTORS }, off: DEAL_OFF }}
    />
  );
}
