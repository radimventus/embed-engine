import { useEffect } from 'react';

import { resolvePublicAssetUrl } from '../../runtime/presentationAssetBase';
import { useDecisionSessionRuntime } from '../../runtime/DecisionSessionRuntimeProvider';
import { evidenceLog } from '../../runtime/runtimeEvidence';
import { useRealEstateConcept } from '../../real-estate/RealEstateContext';

/**
 * Right two-thirds — photography plane (Morning Baseline reference).
 * Soft edge: white veils on the photo’s left edge.
 * Image source: Builder Package Hero Registry via Experience Context (CAP-BP-01).
 */
export function HeroImage() {
  const { experience } = useDecisionSessionRuntime();
  const realEstate = useRealEstateConcept();
  const heroSrc = resolvePublicAssetUrl(
    experience.context.hero.primaryMediaUrl ?? experience.context.hero.heroMedia?.url ?? '',
  );

  useEffect(() => {
    evidenceLog('4.HeroRuntime.beforeHeroImage', {
      resolvedHeroAsset: heroSrc,
      source: 'experience.context.hero.primaryMediaUrl | heroMedia.url',
      absoluteRuntimePath: heroSrc,
      heroMediaId: experience.context.hero.heroMedia?.id ?? null,
      primaryMediaUrl: experience.context.hero.primaryMediaUrl,
      heroMediaUrl: experience.context.hero.heroMedia?.url ?? null,
    });
    evidenceLog('5.ComponentEvidence.HeroImage', {
      backgroundImageUrl: heroSrc,
      title: experience.context.hero.title,
      eyebrow: experience.context.hero.eyebrow,
    });
  }, [experience.context.hero, heroSrc]);

  if (realEstate !== null) {
    const image = realEstate.concept.hero;
    return (
      <img
        className="h-full min-h-0 w-full min-w-0 object-cover"
        data-testid="real-estate-hero-image"
        src={resolvePublicAssetUrl(image.src)}
        width={image.width}
        height={image.height}
        alt={image.alt}
        fetchPriority="high"
      />
    );
  }

  return (
    <section
      role="img"
      aria-label="Rodinný dům MODERN A01"
      className="relative h-full min-h-0 w-full bg-cover bg-[center_42%] bg-no-repeat min-w-0"
      style={heroSrc ? { backgroundImage: `url('${heroSrc}')` } : undefined}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1/4"
      >
        <div className="absolute inset-y-0 left-0 w-1/2 bg-white/65" />
        <div className="absolute inset-y-0 left-1/2 w-1/2 bg-white/45" />
      </div>
    </section>
  );
}
