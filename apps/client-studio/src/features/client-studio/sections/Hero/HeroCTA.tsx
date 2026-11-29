import { PrimaryLink } from "@embed-engine/ui";
import type { MouseEvent } from "react";

import { useOptionalDecisionAnalytics } from "../../analytics";
import { navigateToJourneySection } from "../../foundation";
import { PILOT_SECTION_IDS } from "../../pilot/pilotVocabulary";
import { useRealEstateConcept } from "../../real-estate/RealEstateContext";
import { isHistoricalDemo002 } from "../../real-estate/catalog";

/**
 * Primary Hero CTA — Morning Baseline reference (PT-HERO-00).
 * Lands on Social Proof so Header + full Social Proof + Tour start stay visible.
 *
 * Uses the canonical journey navigator so CTA and pinned TOUR positioning share
 * one target resolver and one programmatic animation authority.
 */
export function HeroCTA({ label }: { label?: string }) {
  const analytics = useOptionalDecisionAnalytics();
  const realEstate = useRealEstateConcept();
  const href = `#${realEstate === null || isHistoricalDemo002(realEstate) ? PILOT_SECTION_IDS.socialProof : PILOT_SECTION_IDS.walkthrough}`;

  const handleNavigate = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();

    navigateToJourneySection(PILOT_SECTION_IDS.walkthrough);

    if (realEstate === null) {
      analytics?.experienceEvent({
        experienceEventType: "hero.video.opened",
        surfaceId: "hero",
      });
    }
    window.history.pushState(null, "", href);
  };

  return (
    <PrimaryLink
      href={href}
      data-embed-hero-cta=""
      onClick={handleNavigate}
    >
      {label ?? (realEstate === null ? "Podívat se dovnitř – video →" : "Prohlédnout interiér →")}
    </PrimaryLink>
  );
}
