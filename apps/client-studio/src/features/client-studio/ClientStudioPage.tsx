import { useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { ReactExperienceModel } from "@embed-engine/model";

import { cancelSectionScroll } from "./foundation/scrollToSection";

import { DecisionAnalyticsProvider, JourneySurfaceObserver } from "./analytics";
import { BuilderPreviewPersonaApplicator } from "./runtime/BuilderPreviewPersonaApplicator";
import { DesktopCanvas } from "./DesktopCanvas";
import {
  ChapterSpacer,
  canonicalSectionTarget,
  GuidedJourneyRoot,
  JourneySceneFrame,
  RuntimeBootstrapGate,
  decisionJourneyScenes,
  isDecisionSection,
  isOrientationSection,
  isPrioritySection,
  isRacioSection,
  isSectionScrollReady,
  markPinnedNavigationTiming,
  resolveActivePinnedSceneStop,
  resolvePinnedSceneTarget,
  registerJourneySectionNavigator,
  scrollToSection,
  sectionScrollTargetY,
  useActiveSection,
  useProgressiveScrollUnlock,
} from "./foundation";
import type { ProgressiveNavigationDirection } from "./foundation";
import { LegacyCommandExperience } from "./legacy/LegacyCommandExperience";
import { AIAdvisor } from "./sections/AIAdvisor/AIAdvisor";
import { Hero } from "./sections/Hero/Hero";
import { AmbientSocialProof } from "./sections/Hero/AmbientSocialProof";
import { SocialProofFeedProvider } from "./sections/Hero/useSocialProofFeed";
import { AuditLeadCapture } from "./sections/AuditLeadCapture/AuditLeadCapture";
import { PriorityEngine } from "./sections/PriorityEngine/PriorityEngine";
import { PRIORITY_BRIDGE_ANCHOR_ID } from "./foundation/scrollToSection";
import { PriorityExperienceProvider } from "./sections/PriorityEngine/PriorityExperienceProvider";
import { SpatialTerminal } from "./sections/SpatialTerminal/SpatialTerminal";
import { prepareInitialScrollMedia } from "./sections/MediaExplorer/initialScrollMediaReadiness";
import { WalkthroughProvider } from "../walkthrough";
import { useRealEstateConcept } from "./real-estate/RealEstateContext";
import { RealEstateContact, RealEstatePlotSection } from "./real-estate/RealEstateSections";
import { PILOT_FLAGS, PILOT_SECTION_IDS } from "./pilot/pilotVocabulary";
import {
  CLIENT_STUDIO_WELCOME_BRIDGE_CONFIG,
  ClientStudioWelcomeBridge,
  useWelcomeBridgeController,
} from "./welcome-bridge";

type ClientStudioPageProps = {
  /** LEGACY only — set when CommandRuntime host is explicitly enabled. */
  legacyExperience?: ReactExperienceModel | null;
  onLegacySelectChoice?: (decisionId: string, choiceId: string) => void;
  onLegacyContinue?: () => void;
  /** Workspace-only initial scene landing adjustment supplied by its mount. */
  initialLandingOffsetPx?: number;
  /** Publishes the canonical visible scene to shell navigation. */
  onActiveSceneChange?: (sceneId: string | null) => void;
  /** Publishes the scene anchors that are currently rendered and navigable. */
  onVisibleSceneIdsChange?: (sceneIds: readonly string[]) => void;
};

/**
 * Decision Session Experience host (ED-DA-04 / CSCB-01).
 *
 * Provider tree is Context transport only:
 * DecisionAnalyticsProvider → WalkthroughProvider → PriorityExperienceProvider,
 * inside the App-level DecisionSessionRuntimeProvider.
 *
 * Runtime is bootstrapped exactly once via DecisionSessionRuntimeProvider
 * (or injected once by Embed delivery).
 * Analytics observes passively (CSCB-08) and never mutates Runtime.
 */
export function ClientStudioPage({
  legacyExperience = null,
  onLegacySelectChoice,
  onLegacyContinue,
  initialLandingOffsetPx = 0,
  onActiveSceneChange,
  onVisibleSceneIdsChange,
}: ClientStudioPageProps) {
  void initialLandingOffsetPx;
  const realEstate = useRealEstateConcept();
  const scenes = decisionJourneyScenes();
  const [revealedSceneCount, setRevealedSceneCount] = useState(1);
  const [initialLandingSceneId, setInitialLandingSceneId] = useState<
    string | null
  >(realEstate === null ? PILOT_SECTION_IDS.socialProof : null);
  const initialLandingCanonicalOffsetPx = 20;
  const [pendingSceneId, setPendingSceneId] = useState<string | null>(null);
  const [pendingSceneScrollOffsetPx, setPendingSceneScrollOffsetPx] =
    useState(0);
  const [isSceneTransitioning, setIsSceneTransitioning] = useState(false);
  const visibleSceneIds = scenes
    .slice(0, revealedSceneCount)
    .map((scene) => scene.id);
  const observedSceneId = useActiveSection(visibleSceneIds);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(
    scenes[0]?.id ?? null,
  );
  const [orientationStop, setOrientationStop] = useState<"hero" | "tour">(
    "hero",
  );
  const [requestedSceneId, setRequestedSceneId] = useState<string | null>(null);
  const [scrollIntentResetKey, setScrollIntentResetKey] = useState(0);
  useEffect(() => () => cancelSectionScroll(), []);

  useEffect(() => {
    onActiveSceneChange?.(activeSceneId);
  }, [activeSceneId, onActiveSceneChange]);

  useEffect(() => {
    if (observedSceneId === null) {
      return;
    }
    if (requestedSceneId === observedSceneId) {
      setRequestedSceneId(null);
      return;
    }
    if (requestedSceneId === null) {
      setActiveSceneId(observedSceneId);
    }
  }, [observedSceneId, requestedSceneId]);

  useEffect(() => {
    onVisibleSceneIdsChange?.(
      scenes.slice(0, revealedSceneCount).map((scene) => scene.id),
    );
  }, [onVisibleSceneIdsChange, revealedSceneCount, scenes]);

  useLayoutEffect(() => {
    if (initialLandingSceneId === null) {
      return;
    }
    const sceneId = initialLandingSceneId;
    let frameId: number | null = null;
    let cancelled = false;
    let previousTargetTop: number | null = null;
    let thumbnailDecodeReady = false;
    let thumbnailDecodePreparation: Promise<void> | null = null;

    const ensureInitialReachability = (): boolean => {
      const orientation = document.getElementById(scenes[0]!.id);
      const navigationBoundary = Array.from(
        document.querySelectorAll<HTMLElement>(
          "[data-journey-navigation-boundary]",
        ),
      ).find(
        (element) =>
          element.dataset.journeyNavigationBoundary === scenes[0]!.id,
      );
      if (orientation === null || navigationBoundary === undefined) {
        return false;
      }
      const landingTargetY =
        sectionScrollTargetY(sceneId, initialLandingCanonicalOffsetPx) ?? 0;
            const overlay = document.querySelector<HTMLElement>(
        "[data-embed-overlay-mount]",
      );
      const viewportBottom =
        overlay?.getBoundingClientRect().bottom ?? window.innerHeight;
      const boundaryTargetY =
        (overlay?.scrollTop ?? window.scrollY) +
        navigationBoundary.getBoundingClientRect().bottom -
        viewportBottom;
      const requiredMaximum = Math.max(landingTargetY, boundaryTargetY);
      const maximum = overlay
        ? overlay.scrollHeight - overlay.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      const journeyRoot = document.querySelector<HTMLElement>(
        '[data-guided-journey="decision-journey"]',
      );
      if (journeyRoot === null) {
        return false;
      }

      const current =
        parseFloat(
          journeyRoot.style.getPropertyValue(
            "--journey-reachability-runway",
          ),
        ) || 0;

      const reserve = Math.max(
        0,
        current + Math.ceil(requiredMaximum - maximum),
      );

      if (reserve > 0) {
        journeyRoot.style.setProperty(
          "--journey-reachability-runway",
          `${reserve}px`,
        );
      } else {
        journeyRoot.style.removeProperty(
          "--journey-reachability-runway",
        );
      }

      return true;
    };

    const scrollWhenReady = () => {
      if (cancelled) {
        return;
      }
      if (
        document.getElementById(sceneId) === null ||
        !ensureInitialReachability()
      ) {
        frameId = window.requestAnimationFrame(scrollWhenReady);
        return;
      }
      if (!isSectionScrollReady(sceneId, initialLandingCanonicalOffsetPx)) {
        frameId = window.requestAnimationFrame(scrollWhenReady);
        return;
      }
      const overlay = document.querySelector<HTMLElement>(
        "[data-embed-overlay-mount]",
      );
      const targetTop =
        document.getElementById(sceneId)!.getBoundingClientRect().top +
        (overlay?.scrollTop ?? window.scrollY);
      if (
        previousTargetTop === null ||
        Math.abs(previousTargetTop - targetTop) > 0.5
      ) {
        previousTargetTop = targetTop;
        frameId = window.requestAnimationFrame(scrollWhenReady);
        return;
      }
      if (!thumbnailDecodeReady) {
        if (thumbnailDecodePreparation === null) {
          thumbnailDecodePreparation = prepareInitialScrollMedia().then(
            () => {
              thumbnailDecodeReady = true;
              if (!cancelled) {
                frameId = window.requestAnimationFrame(scrollWhenReady);
              }
            },
          );
        }
        return;
      }
      const positionTarget = (
        behavior: ScrollBehavior,
        onComplete?: () => void,
      ) => {
        scrollToSection(sceneId, behavior, {
          additionalOffsetPx: initialLandingCanonicalOffsetPx,
          onFirstFrame: () => markPinnedNavigationTiming("first-frame"),
          onComplete: () => {
            markPinnedNavigationTiming("target-reached");
            window.requestAnimationFrame(() => {
              setOrientationStop("tour");
              setScrollIntentResetKey((current) => current + 1);
              onComplete?.();
            });
          },
        });
      };
      positionTarget("smooth");
      setInitialLandingSceneId((current) =>
        current === sceneId ? null : current,
      );
    };

    scrollWhenReady();
    return () => {
      cancelled = true;
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [initialLandingSceneId, scenes]);

  useLayoutEffect(() => {
    if (pendingSceneId === null) {
      return;
    }
    const sceneId = pendingSceneId;
    const scrollOffsetPx = pendingSceneScrollOffsetPx;
    let frameId: number | null = null;
    let cancelled = false;
    let previousTargetTop: number | null = null;
    const ensureReachability = (): boolean => {
      const target = document.getElementById(sceneId);
      if (target === null) return false;

      const journeyRoot = document.querySelector<HTMLElement>(
        '[data-guided-journey="decision-journey"]',
      );
      if (journeyRoot === null) return false;

      const requested = sectionScrollTargetY(sceneId, scrollOffsetPx);
      if (requested === null) return false;

      const overlay = document.querySelector<HTMLElement>(
        "[data-embed-overlay-mount]",
      );
      const currentScrollTop = overlay?.scrollTop ?? window.scrollY;
      const maximum = overlay
        ? overlay.scrollHeight - overlay.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;

      const current =
        parseFloat(
          journeyRoot.style.getPropertyValue(
            "--journey-reachability-runway",
          ),
        ) || 0;

      const requiredMaximum = Math.max(
        requested,
        currentScrollTop,
      );

      const reserve = Math.max(
        0,
        current + Math.ceil(requiredMaximum - maximum),
      );

      if (reserve > 0) {
        journeyRoot.style.setProperty(
          "--journey-reachability-runway",
          `${reserve}px`,
        );
      } else {
        journeyRoot.style.removeProperty(
          "--journey-reachability-runway",
        );
      }

      return true;
    };

    const releaseReachabilityIfSafe = () => {
      const journeyRoot = document.querySelector<HTMLElement>(
        '[data-guided-journey="decision-journey"]',
      );
      if (journeyRoot === null) return;

      const current =
        parseFloat(
          journeyRoot.style.getPropertyValue(
            "--journey-reachability-runway",
          ),
        ) || 0;

      if (current <= 0) return;

      const overlay = document.querySelector<HTMLElement>(
        "[data-embed-overlay-mount]",
      );
      const currentScrollTop = overlay?.scrollTop ?? window.scrollY;
      const maximumWithRunway = overlay
        ? overlay.scrollHeight - overlay.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;

      const maximumWithoutRunway = Math.max(
        0,
        maximumWithRunway - current,
      );

      if (currentScrollTop <= maximumWithoutRunway + 1) {
        journeyRoot.style.removeProperty(
          "--journey-reachability-runway",
        );
      }
    };

    const scrollWhenReady = () => {
      if (cancelled) {
        return;
      }
      if (
        document.getElementById(sceneId) === null ||
        !ensureReachability() ||
        !isSectionScrollReady(sceneId, scrollOffsetPx)
      ) {
        frameId = window.requestAnimationFrame(scrollWhenReady);
        return;
      }
      const overlay = document.querySelector<HTMLElement>(
        "[data-embed-overlay-mount]",
      );
      const targetTop =
        document.getElementById(sceneId)!.getBoundingClientRect().top +
        (overlay?.scrollTop ?? window.scrollY);
      if (
        previousTargetTop === null ||
        Math.abs(previousTargetTop - targetTop) > 0.5
      ) {
        previousTargetTop = targetTop;
        frameId = window.requestAnimationFrame(scrollWhenReady);
        return;
      }
      scrollToSection(sceneId, "smooth", {
        additionalOffsetPx: scrollOffsetPx,
        onFirstFrame: () => markPinnedNavigationTiming("first-frame"),
        onComplete: () => {
          markPinnedNavigationTiming("target-reached");
          releaseReachabilityIfSafe();
          setIsSceneTransitioning(false);
        },
      });
      setPendingSceneId((current) => (current === sceneId ? null : current));
    };

    // Later CTA and pinned navigation only wait for their canonical target.
    // Workspace initial landing reserve/offset state never enters this path.
    scrollWhenReady();
    return () => {
      cancelled = true;
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [pendingSceneId, pendingSceneScrollOffsetPx]);

  const unlockScene = (
    sceneId: string,
    scrollTargetId = sceneId,
    scrollOffsetPx = 0,
  ) => {
    const nextSceneIndex = scenes.findIndex((scene) => scene.id === sceneId);
    if (nextSceneIndex === -1) {
      return;
    }
    if (sceneId === scenes[0]?.id) {
      setOrientationStop(
        scrollTargetId === PILOT_SECTION_IDS.hero ? "hero" : "tour",
      );
    }
    setRevealedSceneCount((current) => Math.max(current, nextSceneIndex + 1));
    setScrollIntentResetKey((current) => current + 1);
    setIsSceneTransitioning(true);
    setActiveSceneId(sceneId);
    setRequestedSceneId(sceneId);
    setPendingSceneScrollOffsetPx(scrollOffsetPx);
    setPendingSceneId(scrollTargetId);
  };

  useEffect(() => {
    registerJourneySectionNavigator((sectionId) => {
      if (isDecisionSection(sectionId)) {
        unlockScene(scenes[3]!.id, sectionId);
        return;
      }
      if (isPrioritySection(sectionId)) {
        unlockScene(scenes[1]!.id, sectionId);
        return;
      }
      if (isRacioSection(sectionId)) {
        unlockScene(scenes[2]!.id, sectionId);
        return;
      }
      if (isOrientationSection(sectionId)) {
        const target = canonicalSectionTarget(sectionId);
        unlockScene(
          scenes[0]!.id,
          target.scrollTargetId,
          target.scrollOffsetPx,
        );
      }
    });
    return () => {
      registerJourneySectionNavigator(null);
    };
  }, [revealedSceneCount, scenes]);

  const welcomeBridge = useWelcomeBridgeController({
    config: CLIENT_STUDIO_WELCOME_BRIDGE_CONFIG,
    isTourActive: revealedSceneCount === 1,
    prioritySceneId: scenes[1]?.id ?? "journey-scene-interpretation",
    onEnterPriority: unlockScene,
  });

  const handleSceneNavigate = (sceneId: string) => {
    unlockScene(sceneId);
  };

  const nextPinnedTarget = resolvePinnedSceneTarget({
    direction: "forward",
    activeSceneId: activeSceneId ?? scenes[0]!.id,
    orientationSceneId: scenes[0]!.id,
    sceneIds: scenes.map((scene) => scene.id),
    orientationStop,
  });
  const previousPinnedTarget = resolvePinnedSceneTarget({
    direction: "backward",
    activeSceneId: activeSceneId ?? scenes[0]!.id,
    orientationSceneId: scenes[0]!.id,
    sceneIds: scenes.map((scene) => scene.id),
    orientationStop,
  });
  const activePinnedStop = resolveActivePinnedSceneStop({
    activeSceneId: activeSceneId ?? scenes[0]!.id,
    orientationSceneId: scenes[0]!.id,
    sceneIds: scenes.map((scene) => scene.id),
    orientationStop,
  });

  const navigateProgressively = (direction: ProgressiveNavigationDirection) => {
    markPinnedNavigationTiming("transition-request");
    const target =
      direction === "forward" ? nextPinnedTarget : previousPinnedTarget;
    if (target === null) return;
    if (
      direction === "forward" &&
      activeSceneId === scenes[0]!.id &&
      target.activeSceneId !== scenes[0]!.id
    ) {
      welcomeBridge.dismiss();
    }
    // The wheel/touch threshold is an input event. Commit the newly available
    // target in that same event so the canonical animator owns the next RAF.
    flushSync(() =>
      unlockScene(
        target.activeSceneId,
        target.scrollTargetId,
        target.scrollOffsetPx,
      ),
    );
  };

  useProgressiveScrollUnlock({
    navigationBlocked: isSceneTransitioning,
    canNavigateForward: nextPinnedTarget !== null,
    canNavigateBackward: previousPinnedTarget !== null,
    currentSceneStartId: activePinnedStop.scrollTargetId,
    currentSceneBoundaryId: activePinnedStop.readingBoundaryId,
    currentSceneScrollOffsetPx: activePinnedStop.scrollOffsetPx,
    progressKey: `${revealedSceneCount}:${scrollIntentResetKey}`,
    thresholdPx: () =>
      activeSceneId === scenes[1]?.id &&
      window.matchMedia("(min-width: 768px)").matches &&
      document.getElementById(PRIORITY_BRIDGE_ANCHOR_ID) !== null
        ? 600
        : 80,
    onNavigate: navigateProgressively,
  });

  return (
    <DecisionAnalyticsProvider>
      <SocialProofFeedProvider>
        <RuntimeBootstrapGate>
          {realEstate === null ? <BuilderPreviewPersonaApplicator /> : null}
          <WalkthroughProvider>
            <GuidedJourneyRoot snapEnabled={false} />
            <JourneySurfaceObserver />
            <DesktopCanvas>
              <div
                className="relative"
                data-guided-journey="decision-journey"
                data-current-scene={activeSceneId ?? ""}
              >
                {legacyExperience !== null &&
                onLegacySelectChoice !== undefined &&
                onLegacyContinue !== undefined ? (
                  <LegacyCommandExperience
                    experience={legacyExperience}
                    onSelectChoice={onLegacySelectChoice}
                    onContinue={onLegacyContinue}
                  />
                ) : null}
                <JourneySceneFrame
                  sceneId={scenes[0]!.id}
                  nextSceneId={scenes[1]?.id}
                  onNavigate={handleSceneNavigate}
                  onBack={() =>
                    unlockScene(scenes[0]!.id, PILOT_SECTION_IDS.hero)
                  }
                  pinFooterToBottom={false}
                  footerLeading={
                    <ClientStudioWelcomeBridge
                      open={welcomeBridge.open}
                      onContinue={welcomeBridge.continueToPriority}
                      onDismiss={welcomeBridge.dismiss}
                    />
                  }
                >
                  <Hero />
                  <ChapterSpacer />
                  {realEstate !== null ? <RealEstatePlotSection /> : null}
                  <SpatialTerminal />
                </JourneySceneFrame>
                {revealedSceneCount >= 2 ? (
                  <PriorityExperienceProvider>
                    <JourneySceneFrame
                      sceneId={scenes[1]!.id}
                      onNavigate={handleSceneNavigate}
                      standardDesktopGap
                    >
                      <PriorityEngine
                        onBack={() =>
                          unlockScene(
                            scenes[0]!.id,
                            PILOT_SECTION_IDS.socialProof,
                            20,
                          )
                        }
                        onContinueToRacio={() => {
                          if (PILOT_FLAGS.showAiAdvisor) {
                            unlockScene(scenes[2]!.id);
                          }
                        }}
                        showRacioBridge={revealedSceneCount < 3}
                      />
                    </JourneySceneFrame>
                  </PriorityExperienceProvider>
                ) : null}
                {revealedSceneCount >= 3 ? (
                  <JourneySceneFrame
                    sceneId={scenes[2]!.id}
                    previousSceneId={scenes[1]?.id}
                    nextSceneId={scenes[3]?.id}
                    onNavigate={handleSceneNavigate}
                    pinFooterToBottom={false}
                    standardDesktopGap
                  >
                    {PILOT_FLAGS.showAiAdvisor ? <AIAdvisor /> : null}
                  </JourneySceneFrame>
                ) : null}
                {revealedSceneCount >= 4 ? (
                  <JourneySceneFrame
                    sceneId={scenes[3]!.id}
                    compactDesktopEnd
                    onNavigate={handleSceneNavigate}
                    pinFooterToBottom={false}
                    standardDesktopGap
                  >
                    {realEstate === null ? (
                      <AuditLeadCapture onBack={() => unlockScene(scenes[2]!.id)} />
                    ) : (
                      <RealEstateContact onBack={() => unlockScene(scenes[2]!.id)} />
                    )}
                  </JourneySceneFrame>
                ) : null}
                {realEstate === null ? <AmbientSocialProof
                  enabled={!isSceneTransitioning}
                  journeyHasLeftMain={
                    activeSceneId !== scenes[0]?.id || revealedSceneCount > 1
                  }
                /> : null}
              </div>
            </DesktopCanvas>
          </WalkthroughProvider>
        </RuntimeBootstrapGate>
      </SocialProofFeedProvider>
    </DecisionAnalyticsProvider>
  );
}
