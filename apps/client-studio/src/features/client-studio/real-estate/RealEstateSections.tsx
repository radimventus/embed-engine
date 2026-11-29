import type { RealEstateImage } from "./catalog";
import { realEstateConcepts } from "./catalog";
import { useRealEstateConcept } from "./RealEstateContext";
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

export function RealEstatePlotSection() {
  const entry = useRealEstateConcept();
  if (entry === null) return null;
  const { concept, location, plot } = entry;
  const alternatives = realEstateConcepts.filter(
    (item) =>
      item.location.id === location.id && item.concept.id !== concept.id,
  );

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
