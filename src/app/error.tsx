"use client";

import ErrorScreen from "@/components/layout/ErrorScreen";
import LightBackdrop from "@/components/layout/LightBackdrop";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <LightBackdrop />
      <ErrorScreen error={error} retry={retry} />
    </>
  );
}
