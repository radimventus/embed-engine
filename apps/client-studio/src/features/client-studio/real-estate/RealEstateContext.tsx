import { createContext, useContext } from "react";

import type { RealEstateContext } from "./catalog";

export const RealEstateConceptContext = createContext<RealEstateContext | null>(
  null,
);

export function useRealEstateConcept() {
  return useContext(RealEstateConceptContext);
}
