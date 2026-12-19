"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after the first client render, so persisted cart state doesn't cause hydration mismatches. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
