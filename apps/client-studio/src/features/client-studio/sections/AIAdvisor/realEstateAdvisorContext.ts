import type { ObjectContextInput } from '@embed-engine/ai';

import type { RealEstateContext } from '../../real-estate/catalog';
import type { ExperienceFaqItem } from './experiencePresentation';

const STATUS_DESCRIPTION: Record<RealEstateContext['concept']['publicationStatus'], string> = {
  historical:
    'Jde o historickou referenci. Tato prezentace neuvádí aktuální cenu ani právní stav.',
  published:
    'Aktuální dostupnost, cenu a právní stav si prosím ověřte u Domů s energií.',
  draft:
    'Jde o připravovaný koncept. Prodej, cena a právní stav nejsou potvrzené.',
};

/** Ground both surfaces in the selected catalog entry, independently of the house runtime. */
export function createRealEstateAdvisorContext({
  concept,
  house,
  location,
  plot,
}: RealEstateContext): {
  readonly opening: string;
  readonly faq: readonly ExperienceFaqItem[];
  readonly object: ObjectContextInput;
} {
  const locationDescription = `${location.title}, ulice ${location.street}. ${location.description}`;
  const plotDetails = [
    plot.description,
    plot.areaM2 === undefined ? '' : `Plocha pozemku je ${plot.areaM2} m².`,
    plot.orientation ?? 'Orientace ke světovým stranám není doložena.',
  ].filter(Boolean).join(' ');
  const faq: readonly ExperienceFaqItem[] = [
    {
      id: `${concept.id}:availability`,
      question: 'Je tato realizace na prodej?',
      answer: concept.publicationStatus === 'historical'
        ? `${STATUS_DESCRIPTION.historical} ${location.description}`
        : STATUS_DESCRIPTION[concept.publicationStatus],
    },
    {
      id: `${concept.id}:location`,
      question: 'Kde se realizace nachází?',
      answer: locationDescription,
    },
    {
      id: `${concept.id}:plot`,
      question: 'Co víme o pozemku a orientaci domu?',
      answer: plotDetails,
    },
    {
      id: `${concept.id}:house`,
      question: 'Jaký dům byl v tomto konceptu realizován?',
      answer: `${house.title}: ${house.kind.toLocaleLowerCase('cs-CZ')}, dispozice ${house.layout}. ${house.tour.summary}`,
    },
  ];

  return {
    opening: `Můžeme se podívat i na pozemek a lokalitu této realizace. Právě si prohlížíte ${concept.title}.`,
    faq,
    object: {
      objectId: concept.id,
      reference: house.id,
      title: concept.title,
      attributes: {
        house: house.title,
        houseType: house.kind,
        layout: house.layout,
        location: location.title,
        plotId: plot.id,
        publicationStatus: concept.publicationStatus,
        ...(plot.areaM2 === undefined ? {} : { landArea: plot.areaM2 }),
      },
      knowledge: {
        entries: faq.map((item) => ({
          id: item.id,
          text: item.answer,
          ...(item.id === `${concept.id}:availability`
            ? {
                modelConstraints: [
                  'Odpovídej pro vybraný realitní koncept. Nemíchej fakta jiných domů, pozemků ani typových projektů.',
                  'Nedoplňuj odhady ceny, dostupnosti, orientace, právního stavu ani jiné chybějící údaje. U nedoloženého údaje uveď, že není ověřen.',
                ],
              }
            : {}),
        })),
      },
    },
  };
}
