import { useEffect, useState } from 'react';
import {
  listWorkspaceHouses,
  usePlatformSession,
} from '@embed-engine/platform-access';

import actionCallUrl from '../../assets/icons/action-call.png';
import actionPdfUrl from '../../assets/icons/action-pdf.png';

import { PartnerBrandMark } from './PartnerBrandMark';
import { HeaderContactMenu } from './header/HeaderContactMenu';
import { HeaderSaveMenu } from './header/HeaderSaveMenu';
import { useRealEstateConcept } from './real-estate/RealEstateContext';
import { isHistoricalDemo002 } from './real-estate/catalog';
import { resolvePublicAssetUrl } from './runtime/presentationAssetBase';
import {
  formatClientPartnerHouseTitle,
  resolveClientRuntimeBinding,
} from './runtime/clientCanonicalBind';

/**
 * AppShell top navigation (CSCB-01 / CAP-PLAT-02c) — Partner · House from CPL.
 * Close is owned by the Delivery overlay ([data-embed-close] in overlaySurface).
 */
function projectionAlt(title: string): string {
  return title.trim().length > 0 ? `${title} — logo projektu` : 'Logo projektu';
}

export function ClientStudioHeader() {
  const { session } = usePlatformSession();
  const realEstate = useRealEstateConcept();
  const [title, setTitle] = useState('');
  const headerTitle = realEstate === null
    ? title
    : `${realEstate.location.title} · ${realEstate.house.title}`;
  const mobileHouseTitle = headerTitle
    .split("·")
    .map((part) => part.trim())
    .filter(Boolean)
    .at(-1) ?? headerTitle;

  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (realEstate !== null) return;
    const workspaceDraft =
      session?.projectId !== null && session?.projectId !== undefined
        ? listWorkspaceHouses(session.projectId).find(
            (house) =>
              house.houseId === session.activeHouseId &&
              house.status === 'draft',
          )
        : undefined;
    const binding = resolveClientRuntimeBinding();
    const projection = binding.project;

    if (workspaceDraft !== undefined) {
      setLogoUrl(projection?.branding.logoUrl ?? null);
      setTitle(workspaceDraft.name);
      return;
    }

    if (projection === null) {
      setTitle('');
      setLogoUrl(null);
      return;
    }
    setLogoUrl(projection.branding.logoUrl ?? null);
    setTitle(formatClientPartnerHouseTitle(projection));
  }, [realEstate, session?.activeHouseId, session?.projectId]);

  if (realEstate && isHistoricalDemo002(realEstate)) {
    return (
      <header
        data-experience-header=""
        className="sticky top-0 z-50 shrink-0 border-b border-embed-border-default bg-[#F7F6F4] pt-[env(safe-area-inset-top,0px)] text-[#001930] mobile:static"
      >
        <nav
          aria-label="Lokalita a kontakt"
          className="mx-auto flex h-header max-w-[90rem] items-center justify-between gap-2 px-section text-sm font-semibold mobile:pl-16"
        >
          <a href={resolvePublicAssetUrl('/real-estate/')} className="underline underline-offset-4">
            ← Lokalita L02
          </a>
          <a href={realEstate.location.contactUrl} className="underline underline-offset-4">
            Kontakt na DSE
          </a>
        </nav>
      </header>
    );
  }

  return (
    <header
      data-experience-header=""
      className="relative sticky top-0 z-50 shrink-0 border-b border-embed-border-default bg-embed-background-primary pt-[env(safe-area-inset-top,0px)] mobile:static mobile:relative"
    >
      <div className={`mx-auto grid h-header w-full min-w-0 max-w-none grid-cols-[1fr_auto_1fr] items-center px-section desktop:max-w-canvas ${
        realEstate === null ? 'desktop:w-canvas' : ''
      }`}>
        <div className="justify-self-start mobile:hidden">
          <PartnerBrandMark
            src={logoUrl}
            alt={projectionAlt(headerTitle)}
          />
        </div>
        <p
          className="max-w-[12rem] truncate text-center text-sm text-embed-foreground-primary/70 tablet:max-w-[16rem] tablet:text-base desktop:max-w-[20rem]"
          data-testid="client-partner-title"
        >
          <span className="mobile:hidden">{headerTitle}</span>
          <span className="hidden mobile:inline">{mobileHouseTitle}</span>
        </p>
        <div className="flex items-center justify-end gap-3 justify-self-end desktop:gap-section">
          {realEstate !== null ? (
            <a href={realEstate.location.contactUrl} className="text-sm font-semibold underline">
              Kontakt na DSE
            </a>
          ) : (
          <>
          <HeaderContactMenu
            icon={
              <img
                src={actionCallUrl}
                alt=""
                width={48}
                height={48}
                className="h-10 w-10 shrink-0 object-contain desktop:h-12 desktop:w-12"
                aria-hidden="true"
              />
            }
          />
          <HeaderSaveMenu
            icon={
              <img
                src={actionPdfUrl}
                alt=""
                width={32}
                height={32}
                className="h-7 w-7 shrink-0 object-contain desktop:h-8 desktop:w-8"
                aria-hidden="true"
              />
            }
          />
          </>
          )}
        </div>
      </div>
    </header>
  );
}
