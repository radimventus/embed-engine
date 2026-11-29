import type { RealEstateContext, RealEstateImage } from "./catalog";
import { isHistoricalDemo002, realEstateConcepts } from "./catalog";
import { useRealEstateConcept } from "./RealEstateContext";
import { scrollToSection } from "../foundation/scrollToSection";
import { PILOT_SECTION_IDS } from "../pilot/pilotVocabulary";
import { resolvePublicAssetUrl } from "../runtime/presentationAssetBase";
import {
  JOURNEY_CTA_PRIMARY_CLASS,
  JOURNEY_CTA_SECONDARY_CLASS,
} from "../foundation/journeyCta";

function StudyImage({ image }: { readonly image: RealEstateImage }) {
  return (
    <figure className="m-0 min-w-0">
      <img
        className="block h-auto w-full rounded-lg"
        src={resolvePublicAssetUrl(image.src)}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading="lazy"
        decoding="async"
      />
      {image.caption ? (
        <figcaption className="mt-2 text-sm text-embed-foreground-primary/75">
          {image.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

function HistoricalDemoPlot({
  location,
  plot,
  alternatives,
}: Pick<RealEstateContext, "location" | "plot"> & {
  readonly alternatives: readonly RealEstateContext[];
}) {
  return (
    <section
      id={PILOT_SECTION_IDS.socialProof}
      tabIndex={-1}
      className="min-w-0 scroll-mt-header border-y border-embed-border-default bg-embed-background-primary px-section py-7 text-embed-brand-navy tablet:py-10"
      aria-labelledby="real-estate-plot-heading"
      data-testid="real-estate-plot"
    >
      <h2 id="real-estate-plot-heading" className="mb-4 border-l-2 border-[#B8922D] pl-3 text-2xl font-bold">
        Pozemek a lokalita
      </h2>
      <div className="grid min-w-0 gap-5 tablet:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] tablet:items-center tablet:gap-8">
        <StudyImage image={location.sitePlan} />
        <div className="min-w-0 space-y-3 leading-relaxed">
          <p className="font-semibold">
            {location.street} · {location.district}
          </p>
          <p>
            Archivní vizualizace ukazuje zahradu a příjezd ke krytému stání. Bungalov je podle archivu osazen podél uliční čáry.
          </p>
          {plot.areaM2 !== undefined ? (
            <p>
              <strong className="whitespace-nowrap">{plot.areaM2.toLocaleString("cs-CZ")}&nbsp;m²</strong>{" "}
              · výměra pozemku uváděná v archivní nabídce
            </p>
          ) : null}
          <a
            className="inline-flex min-h-11 items-center border-b border-solid border-[#B8922D] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-embed-brand-navy"
            href={`#${PILOT_SECTION_IDS.walkthrough}`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              scrollToSection(PILOT_SECTION_IDS.walkthrough);
            }}
          >
            Pokračovat k prohlídce domu →
          </a>
        </div>
      </div>
      <nav aria-label="Lokalita a další realizace" className="mt-3 flex flex-wrap gap-x-5 text-sm">
        <a className="inline-flex min-h-11 items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-embed-brand-navy" href={location.publicUrl}>
          Archiv lokality na Domy s energií
        </a>
        {alternatives.map(({ concept, house }) => (
          <a key={concept.id} className="inline-flex min-h-11 items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-embed-brand-navy" href={concept.publicUrl}>
            Jiný koncept · {house.title} na DSE →
          </a>
        ))}
      </nav>
    </section>
  );
}

export function RealEstatePlotSection() {
  const entry = useRealEstateConcept();
  if (entry === null) return null;
  const { concept, location, plot } = entry;
  const alternatives = realEstateConcepts.filter(
    (item) =>
      item.location.id === location.id && item.concept.id !== concept.id,
  );

  if (isHistoricalDemo002(entry)) {
    return <HistoricalDemoPlot location={location} plot={plot} alternatives={alternatives} />;
  }

  return (
    <section
      className="my-6 min-w-0 rounded-lg bg-[#F7F6F4] px-section py-7"
      aria-labelledby="real-estate-plot-heading"
      data-testid="real-estate-plot"
    >
      <div className="grid gap-6 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="min-w-0">
          <p className="text-sm font-bold text-embed-brand-navy">
            {location.id.toUpperCase()} · {location.street}
          </p>
          <h2
            id="real-estate-plot-heading"
            className="my-2 text-2xl font-bold text-embed-brand-navy"
          >
            Pozemek a lokalita
          </h2>
          <p className="mb-3">{location.description}</p>
          <p>{plot.description}</p>
          {plot.areaM2 !== undefined ? (
            <p className="mt-2">
              Historicky uváděná výměra pozemku: {plot.areaM2.toLocaleString("cs-CZ")} m²
            </p>
          ) : null}
          {plot.orientation ? (
            <p className="mt-2">Orientace: {plot.orientation}</p>
          ) : null}
          {location.amenities.length > 0 ? (
            <ul className="my-4 list-disc space-y-1 pl-5 text-sm">
              {location.amenities.map((amenity) => (
                <li key={amenity}>{amenity}</li>
              ))}
            </ul>
          ) : null}
          <a className="font-semibold underline" href={location.publicUrl}>
            Archiv lokality na Domy s energií
          </a>
        </div>
        <StudyImage image={concept.siting ?? location.sitePlan} />
      </div>
      {concept.siting ? (
        <details className="mt-5 rounded-lg border border-embed-border-default bg-white p-4">
          <summary className="cursor-pointer font-semibold">
            Zobrazit osazení obou domů
          </summary>
          <div className="mt-4">
            <StudyImage image={location.sitePlan} />
          </div>
        </details>
      ) : null}
      {alternatives.length > 0 ? (
        <nav
          className="mt-5 flex flex-wrap gap-3"
          aria-label="Další realitní koncepty na DSE"
        >
          {alternatives.map(({ concept: next, house }) => (
            <a
              key={next.id}
              className={JOURNEY_CTA_SECONDARY_CLASS}
              href={next.publicUrl}
            >
              Jiný koncept · {house.title} na DSE →
            </a>
          ))}
        </nav>
      ) : null}
    </section>
  );
}

export function RealEstateTourDetails() {
  const entry = useRealEstateConcept();
  if (entry === null) return null;
  const { house } = entry;
  return (
    <section
      id={PILOT_SECTION_IDS.floorPlan}
      className="min-w-0 space-y-4 px-section py-4 tabletMin:col-start-2 tabletMin:row-start-1 tabletMin:row-span-2"
      aria-label="Dispozice a půdorys"
    >
      <h3 className="text-lg font-bold">
        {house.layout} · {house.kind}
      </h3>
      <p>{house.tour.summary}</p>
      {house.tour.floorPlans.map((plan) => (
        <StudyImage image={plan} key={plan.src} />
      ))}
    </section>
  );
}

export function RealEstateContact({ onBack }: { readonly onBack: () => void }) {
  const entry = useRealEstateConcept();
  if (entry === null) return null;
  if (isHistoricalDemo002(entry)) {
    return (
      <section
        id={PILOT_SECTION_IDS.audit}
        className="rounded-lg bg-embed-brand-navy px-section py-9 text-white tablet:py-12"
        aria-labelledby="real-estate-contact-heading"
        data-testid="real-estate-contact"
      >
        <h2 id="real-estate-contact-heading" className="mb-3 border-l-2 border-[#D4B562] pl-3 text-2xl font-bold tablet:text-3xl">
          Zajímá vás podobné bydlení?
        </h2>
        <p className="mb-5 max-w-prose leading-relaxed">
          Spojíme se s vámi. S týmem Domy s energií můžete probrat vhodný dům a pozemek, osobní konzultaci nebo prohlídku typového domu.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            className="inline-flex min-h-11 items-center rounded-md bg-[#D4B562] px-4 py-2 font-semibold !text-[#001930] hover:bg-[#E0C580] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            href={entry.location.contactUrl}
          >
            Přejít na kontakt Domy s energií →
          </a>
          <button
            type="button"
            className="inline-flex min-h-11 items-center px-3 text-white underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            onClick={onBack}
          >
            ← Zpět
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id={PILOT_SECTION_IDS.audit}
      className="rounded-lg bg-[#F7F6F4] px-section py-8"
      aria-labelledby="real-estate-contact-heading"
      data-testid="real-estate-contact"
    >
      <h2 id="real-estate-contact-heading" className="mb-3 text-2xl font-bold">
        Informace a konzultace
      </h2>
      <p className="mb-5 max-w-prose">
        Tato realizace slouží jako ukázka. U Domy s energií můžete požádat o
        informace, domluvit osobní konzultaci nebo se zeptat na prohlídku
        typového domu.
      </p>
      <div className="flex flex-wrap gap-3">
        <a
          className={JOURNEY_CTA_PRIMARY_CLASS}
          href={entry.location.contactUrl}
        >
          Přejít na kontakt Domy s energií →
        </a>
        <button
          type="button"
          className={JOURNEY_CTA_SECONDARY_CLASS}
          onClick={onBack}
        >
          ← Zpět
        </button>
      </div>
    </section>
  );
}
