"use client";

import dynamic from "next/dynamic";

// Salen de vez en cuando (el recorrido, una vez; las celebraciones, al ganar algo): se descargan solo entonces
export const Tour = dynamic(() => import("./Tour"));
export const Celebrations = dynamic(() => import("./Celebrations"));
export const GameNotices = dynamic(() => import("@/components/game/GameNotices"));
