import { PILOT_SECTION_IDS } from '../pilot/pilotVocabulary';
import { resolvePublicAssetUrl } from '../runtime/presentationAssetBase';
import { HeroCTA } from '../sections/Hero/HeroCTA';
import type { RealEstateContext } from './catalog';

export function RealEstateDemoHero({ entry }: { entry: RealEstateContext }) {
  const { concept, house, location, plot } = entry;
  const image = concept.siting ?? concept.hero;

  return (
    <section
      id={PILOT_SECTION_IDS.hero}
      tabIndex={-1}
      aria-labelledby="real-estate-demo-title"
      className="mx-auto grid w-full max-w-[90rem] scroll-mt-header items-center gap-4 bg-[#F7F6F4] px-section py-5 text-[#001930] tablet:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] tablet:gap-8 tablet:py-8"
    >
      <div>
        <p className="m-0 text-sm font-semibold">Domy s energií</p>
        <h1
          id="real-estate-demo-title"
          className="mb-2 mt-2 max-w-[16ch] text-[2rem] font-black leading-[1.12] [text-wrap:balance] tablet:text-[2.52rem]"
        >
          {concept.title}
        </h1>
        <p className="mb-3 mt-0 max-w-[38ch] text-sm leading-relaxed tablet:text-base">
          Projděte si bungalov, jeho dispozici a osazení na pozemku v ulici {location.street}.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-l-2 border-[#B8922D] pl-3 text-sm">
          <span>{house.kind} <strong>{house.layout}</strong></span>
          {plot.areaM2 !== undefined && (
            <span>Pozemek <strong className="whitespace-nowrap">{plot.areaM2.toLocaleString('cs-CZ')}&nbsp;m²</strong></span>
          )}
        </div>
        <p className="mb-3 mt-2 text-sm">Historická realizace · prodáno</p>
        <HeroCTA label="Prohlédnout dům a pozemek →" />
      </div>
      <figure className="m-0 min-w-0">
        <img
          data-testid="real-estate-hero-image"
          src={resolvePublicAssetUrl(image.src)}
          alt={image.alt}
          width={image.width}
          height={image.height}
          fetchPriority="high"
          className="block h-auto w-full rounded-md"
        />
        {image.caption && (
          <figcaption className="mt-1.5 text-xs leading-relaxed">{image.caption}</figcaption>
        )}
      </figure>
    </section>
  );
}
