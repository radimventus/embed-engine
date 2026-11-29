import { PILOT_SECTION_IDS } from '../pilot/pilotVocabulary';
import { resolvePublicAssetUrl } from '../runtime/presentationAssetBase';
import { HeroCTA } from '../sections/Hero/HeroCTA';
import type { RealEstateContext } from './catalog';

export function RealEstateDemoHero({ entry }: { entry: RealEstateContext }) {
  const { concept, house, location, plot } = entry;
  const image = concept.siting ?? concept.hero;
  const plotArea = plot.areaM2?.toLocaleString('cs-CZ');

  return (
    <section
      id={PILOT_SECTION_IDS.hero}
      tabIndex={-1}
      aria-labelledby="real-estate-demo-title"
      className="mx-auto grid w-full max-w-[90rem] scroll-mt-header items-center gap-3 bg-[#F7F6F4] px-section py-5 text-[#001930] tablet:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] tablet:grid-rows-[1fr_auto_auto_1fr] tablet:gap-x-8 tablet:gap-y-0 tablet:py-8"
    >
      <div className="tablet:col-start-1 tablet:row-start-2">
        <p className="m-0 text-sm font-semibold">Domy s energií</p>
        <h1
          id="real-estate-demo-title"
          className="mb-2 mt-2 max-w-[16ch] text-[2rem] font-black leading-[1.12] [text-wrap:balance] tablet:text-[2.52rem]"
        >
          {concept.title}
        </h1>
        <p className="m-0 text-sm leading-relaxed tablet:hidden">
          {house.kind} {house.layout}
          {plotArea !== undefined && (
            <> na pozemku <strong className="whitespace-nowrap">{plotArea}&nbsp;m²</strong></>
          )}.
        </p>
        <p className="mb-3 mt-0 hidden max-w-[38ch] text-base leading-relaxed tablet:block">
          Projděte si bungalov, jeho dispozici a osazení na pozemku v ulici {location.street}.
        </p>
        <div className="hidden flex-wrap gap-x-5 gap-y-1 border-l-2 border-[#B8922D] pl-3 text-sm tablet:flex">
          <span>{house.kind} <strong>{house.layout}</strong></span>
          {plotArea !== undefined && (
            <span>Pozemek <strong className="whitespace-nowrap">{plotArea}&nbsp;m²</strong></span>
          )}
        </div>
      </div>
      <figure className="m-0 min-w-0 tablet:col-start-2 tablet:row-span-4 tablet:row-start-1">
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
      <div className="tablet:col-start-1 tablet:row-start-3">
        <p className="mb-2 mt-0 text-sm tablet:mb-3 tablet:mt-1">Historická realizace · prodáno</p>
        <HeroCTA label="Prohlédnout dům a pozemek →" />
      </div>
    </section>
  );
}
