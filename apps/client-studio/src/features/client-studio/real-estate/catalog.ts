import { DSE_BUNGALOV_4KK_HOUSE_ID } from '@embed-engine/platform-access';

export interface RealEstateImage {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly caption?: string;
  readonly room?: {
    readonly id: string;
    readonly title: string;
    readonly floor?: number;
  };
}

export interface RealEstateHouse {
  readonly id: string;
  /** Shared published Client Studio house, when the real-estate archive matches it. */
  readonly clientStudioHouseId?: string;
  readonly title: string;
  readonly kind: string;
  readonly layout: string;
  readonly floorAreaM2?: number;
  readonly tour: {
    readonly summary: string;
    readonly floorPlans: readonly RealEstateImage[];
    readonly interiors: readonly RealEstateImage[];
  };
}

export interface RealEstateLocation {
  readonly id: string;
  readonly title: string;
  readonly district: string;
  readonly street: string;
  readonly publicUrl: string;
  readonly contactUrl: string;
  readonly description: string;
  readonly amenities: readonly string[];
  readonly sitePlan: RealEstateImage;
}

export interface RealEstatePlot {
  readonly id: string;
  readonly locationId: string;
  readonly description: string;
  readonly orientation?: string;
  readonly areaM2?: number;
}

export interface RealEstateConcept {
  readonly id: string;
  readonly houseId: string;
  readonly locationId: string;
  readonly plotId: string;
  readonly title: string;
  readonly publicationStatus: 'historical' | 'published' | 'draft';
  readonly publicUrl: string;
  readonly hero: RealEstateImage;
  readonly siting?: RealEstateImage;
}

export interface RealEstateContext {
  readonly concept: RealEstateConcept;
  readonly house: RealEstateHouse;
  readonly location: RealEstateLocation;
  readonly plot: RealEstatePlot;
}

const dseArchive = 'https://www.domysenergii.cz/realizov%C3%A1no';

function image(file: string, alt: string, width: number, height: number, caption?: string): RealEstateImage {
  return { src: `/real-estate/assets/${file}.webp`, alt, width, height, caption };
}

function interior(
  file: string,
  alt: string,
  caption: string,
  room: NonNullable<RealEstateImage['room']>,
  height = 630,
): RealEstateImage {
  return { ...image(file, alt, 1120, height, caption), room };
}

const krasnePole: RealEstateLocation = {
  id: 'l02',
  title: 'Krásné Pole',
  district: 'Ostrava–Krásné Pole',
  street: 'Podhájčí',
  publicUrl: `${dseArchive}/l02-ostrava-krasne-pole`,
  contactUrl: 'https://www.domysenergii.cz/kontakt',
  description: 'Historická lokalita dvou rodinných domů v západní části Ostravy. Podle archivní prezentace Domy s energií byla lokalita realizována a oba domy byly prodány.',
  amenities: ['Zastávka MHD Zauliční', 'ZŠ a MŠ Krásné Pole', 'Dětské hřiště a sportoviště'],
  sitePlan: image(
    'l02-site-overview',
    'Historická vizualizace osazení obou domů v Krásném Poli s pohledem shora na zahrady, stání a příjezd',
    1600, 905,
    'Prezentační vizualizace celé lokality. Parcely ani světové strany v ní nejsou vyznačeny.',
  ),
};

const house001: RealEstateHouse = {
  id: 'dum-001',
  title: 'Dům 001',
  kind: 'Patrový dům',
  layout: '5+kk',
  tour: {
    summary: 'Archivní prohlídka patrového domu zachycuje kuchyň, koupelnu a přechody mezi místnostmi. Ověřený půdorys domu pro tuto ukázku nemáme.',
    floorPlans: [],
    interiors: [
      interior('dum-001-kitchen', 'Vizualizace kuchyně domu 001 s ostrůvkem a světlými skříňkami', 'Kuchyně · archivní vizualizace', { id: 'kitchen', title: 'Kuchyně' }),
      interior('dum-001-entrance', 'Vizualizace chodby domu 001 s úložnými skříněmi', 'Chodba a úložné prostory · archivní vizualizace', { id: 'hall', title: 'Chodba' }),
      interior('dum-001-corridor', 'Vizualizace prostoru domu 001 s průhledy do pokojů', 'Chodba a pokoje · archivní vizualizace', { id: 'hall', title: 'Chodba' }),
      interior('dum-001-bathroom', 'Vizualizace koupelny domu 001 s vanou za prosklenou stěnou', 'Koupelna · archivní vizualizace', { id: 'bathroom', title: 'Koupelna' }),
    ],
  },
};

const house002: RealEstateHouse = {
  id: 'dum-002',
  clientStudioHouseId: DSE_BUNGALOV_4KK_HOUSE_ID,
  title: 'Dům 002',
  kind: 'Bungalov',
  layout: '4+kk',
  tour: {
    summary: 'Archivní prohlídka domu 002 ukazuje dispozici v jedné úrovni. Na vstup a chodbu navazuje denní prostor s kuchyní na jednom konci a ložnice s dalšími pokoji na druhém.',
    floorPlans: [
      image('dum-002-floor-visual', 'Nadhledová vizualizace přízemí domu 002 s obytným prostorem, pokoji a terasou', 1440, 720, 'Vizualizace přízemí domu 002'),
      image('dum-002-floor-drawing', 'Archivní půdorys přízemí domu 002 s popisy místností a kótami', 1252, 626, 'Půdorys přízemí z archivní prezentace domu 002'),
    ],
    interiors: [
      interior('dum-002-living', 'Vizualizace obývacího pokoje a jídelního stolu v domě 002', 'Obývací pokoj · archivní vizualizace', { id: 'living-room', title: 'Obývací pokoj', floor: 0 }, 560),
      interior('dum-002-kitchen', 'Vizualizace kuchyně domu 002 s dřevěným ostrůvkem a průhledem na terasu', 'Kuchyně · archivní vizualizace', { id: 'kitchen', title: 'Kuchyně', floor: 0 }, 560),
      interior('dum-002-bedroom', 'Vizualizace ložnice domu 002 s úložným prostorem', 'Ložnice · archivní vizualizace', { id: 'bedroom', title: 'Ložnice', floor: 0 }, 560),
      interior('dum-002-entrance', 'Vizualizace zádveří domu 002 s úložnou lavicí a navazující chodbou', 'Zádveří a chodba · archivní vizualizace', { id: 'hall', title: 'Zádveří a chodba', floor: 0 }, 560),
    ],
  },
};

const plot001: RealEstatePlot = {
  id: 'l02-plot-dum-001',
  locationId: krasnePole.id,
  description: 'Archivní vizualizace ukazuje patrový dům se zahradou a příjezdem ke krytému stání. Označení parcely v podkladech ukázky chybí.',
};

const plot002: RealEstatePlot = {
  id: 'l02-plot-dum-002',
  locationId: krasnePole.id,
  description: 'Podle archivní nabídky je bungalov osazen podél uliční čáry se zahradou a příjezdem ke krytému stání. Označení parcely v podkladech ukázky chybí.',
  areaM2: 1015,
};

const houses = [house001, house002] as const;
const locations = [krasnePole] as const;
const plots = [plot001, plot002] as const;

const concepts: readonly RealEstateConcept[] = [
  {
    id: 'l02-dum-001',
    houseId: house001.id,
    locationId: krasnePole.id,
    plotId: plot001.id,
    title: 'Dům 001 v Krásném Poli',
    publicationStatus: 'historical',
    publicUrl: `${dseArchive}/dum-001`,
    hero: image('l02-dum-001-exterior', 'Patrový dům 001 se zahradou v archivní prezentaci Krásného Pole', 732, 412),
    siting: image(
      'l02-dum-001-siting',
      'Archivní vizualizace domu 001 osazeného v Krásném Poli s příjezdem od ulice a krytým stáním',
      1600, 900,
      'Dům 001 a příjezd od ulice · vizualizace z archivního videa',
    ),
  },
  {
    id: 'l02-dum-002',
    houseId: house002.id,
    locationId: krasnePole.id,
    plotId: plot002.id,
    title: 'Dům 002 v Krásném Poli',
    publicationStatus: 'historical',
    publicUrl: `${dseArchive}/dum-002`,
    hero: image('l02-dum-002-exterior', 'Bungalov 002 s terasou a zahradou z jeho archivní prezentace v Krásném Poli', 1536, 900),
    siting: image(
      'l02-dum-002-siting',
      'Archivní vizualizace bungalovu 002 osazeného v Krásném Poli se zahradou, příjezdem a krytým stáním',
      1600, 901,
      'Dům 002 a pozemek · archivní prezentační zákres',
    ),
  },
];

function resolveContext(concept: RealEstateConcept): RealEstateContext {
  const house = houses.find(({ id }) => id === concept.houseId);
  const location = locations.find(({ id }) => id === concept.locationId);
  const plot = plots.find(({ id }) => id === concept.plotId);
  if (!house || !location || !plot || plot.locationId !== location.id) {
    throw new Error(`Invalid real estate catalog relationships: ${concept.id}`);
  }
  return { concept, house, location, plot };
}

export const realEstateConcepts: readonly RealEstateContext[] = concepts
  .filter(({ publicationStatus }) => publicationStatus !== 'draft')
  .map(resolveContext);

export function resolveRealEstateConcept(id: string): RealEstateContext | null {
  return realEstateConcepts.find(({ concept }) => concept.id === id) ?? null;
}

export function isHistoricalDemo002(entry: RealEstateContext | null): boolean {
  return entry?.concept.id === 'l02-dum-002' && entry.concept.publicationStatus === 'historical';
}
