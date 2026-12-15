"use client";

import { createContext, useContext } from "react";

/**
 * The region the server worked out from the browser's languages, like
 * "en-GB" (DB-162). Server and browser both start from it, so the first
 * paint matches and nothing jumps after loading.
 */
const RegionContext = createContext<string | null>(null);

export function RegionProvider({
  region,
  children,
}: {
  region: string;
  children: React.ReactNode;
}) {
  return <RegionContext.Provider value={region}>{children}</RegionContext.Provider>;
}

/** The format region, or null outside the provider (tests, Storybook). */
export const useRegion = () => useContext(RegionContext);
