"use client";

import { createContext, useContext } from "react";
import { DEFAULT_APP_LOGO, DEFAULT_APP_NAME } from "@/lib/branding";

type Branding = { name: string; logoUrl: string };
const BrandingContext = createContext<Branding>({ name: DEFAULT_APP_NAME, logoUrl: DEFAULT_APP_LOGO });

export function BrandingProvider({ branding, children }: { branding: Branding; children: React.ReactNode }) {
  return <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>;
}

export function useBranding() {
  return useContext(BrandingContext);
}
