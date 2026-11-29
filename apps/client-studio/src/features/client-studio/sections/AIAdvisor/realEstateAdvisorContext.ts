import type { ObjectContextInput } from '@embed-engine/ai';

import { isHistoricalDemo002, type RealEstateContext } from '../../real-estate/catalog';
import type { ExperienceFaqItem } from './experiencePresentation';

const STATUS_DESCRIPTION: Record<RealEstateContext['concept']['publicationStatus'], string> = {
  historical:
    'Jde o historickou referenci. Tato prezentace neuvádí aktuální cenu ani právní stav.',
  published:
    'Aktuální dostupnost, cenu a právní stav si prosím ověřte u Domů s energií.',
  draft:
    'Jde o připravovaný koncept. Prodej, cena a právní stav nejsou potvrzené.',
};

function historicalDemoQuestions({
  concept,
  house,
  location,
  plot,
}: RealEstateContext): readonly ExperienceFaqItem[] {
  const plotArea = plot.areaM2 === undefined
    ? 'Výměra pozemku není v této ukázce doložena.'
    : `Archivní nabídka uváděla výměru pozemku ${plot.areaM2.toLocaleString('cs-CZ')} m².`;
  return [
    {
      id: `${concept.id}:availability`,
      question: 'Je tato realizace na prodej?',
      answer: `Podle archivu Domy s energií byl ${house.title} prodán. U podobného bydlení si aktuální dostupnost a cenu ověřte při konzultaci s DSE.`,
    },
    {
      id: `${concept.id}:location`,
      question: 'Co vzít v úvahu při návštěvě lokality?',
      answer: `Lokalita ${location.id.toUpperCase()} leží v ulici ${location.street} v Ostravě–Krásném Poli. Pro vlastní rozhodnutí se projděte po okolí a ověřte si pěší trasu na zastávku MHD nebo do školy.`,
    },
    {
      id: `${concept.id}:plot`,
      question: 'Co ukazuje osazení domu a co je třeba ověřit?',
      answer: `${plotArea} Vizualizace ukazuje vztah domu k zahradě a příjezdu. Hranice parcely ani orientaci ke světovým stranám sama nedokládá.`,
    },
    {
      id: `${concept.id}:house`,
      question: 'Čeho si všímat při prohlídce domu?',
      answer: `Prohlídka bungalovu ${house.layout} ukazuje, jak na vstup a chodbu navazuje denní část s kuchyní a jak jsou od ní oddělené ložnice. Zkuste si projít vlastní cestu od příjezdu přes vstup až do kuchyně.`,
    },
  ];
}

/** Ground both surfaces in the selected catalog entry, independently of the house runtime. */
export function createRealEstateAdvisorContext(entry: RealEstateContext): {
  readonly opening: string;
  readonly faq: readonly ExperienceFaqItem[];
  readonly object: ObjectContextInput;
} {
  const { concept, house, location, plot } = entry;
  const historicalDemo = isHistoricalDemo002(entry);
  const locationDescription = `${location.title}, ulice ${location.street}. ${location.description}`;
  const plotDetails = [
    plot.description,
    plot.areaM2 === undefined ? '' : `Plocha pozemku je ${plot.areaM2} m².`,
    plot.orientation ?? 'Orientace ke světovým stranám není doložena.',
  ].filter(Boolean).join(' ');
  const faq: readonly ExperienceFaqItem[] = historicalDemo ? historicalDemoQuestions(entry) : [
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
    opening: historicalDemo
      ? `Právě si prohlížíte ${concept.title}. Zeptejte se, jak spolu souvisejí dům, zahrada a příjezd, nebo co si ověřit u podobného bydlení.`
      : `Můžeme se podívat i na pozemek a lokalitu této realizace. Právě si prohlížíte ${concept.title}.`,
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
                  ...(historicalDemo
                    ? ['Při odpovědi rozliš dispozici domu, archivní výměru pozemku a údaje o lokalitě. Tuto historickou realizaci nepředstavuj jako aktivní nabídku.']
                    : []),
                ],
              }
            : {}),
        })),
      },
    },
  };
}
