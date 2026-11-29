import type { HousePackage, Room } from "@embed-engine/object-house";
import {
  createDecisionSessionRuntime,
  createSystemClock,
} from "@embed-engine/runtime";

import type { RealEstateContext } from "./catalog";

export function createRealEstateHousePackage({
  concept,
  house,
  location,
  plot,
}: RealEstateContext): HousePackage {
  const rooms = new Map<string, Room>();
  const interiors: HousePackage["media"] = house.tour.interiors.map(
    (image, index) => {
      const id = image.room?.id ?? "interier";
      rooms.set(id, {
        id,
        name: image.room?.title ?? "Interiér",
        area: 0,
        floor: image.room?.floor ?? 0,
      });
      return {
        id: `gallery:${id}:${index + 1}`,
        type: "image",
        title: image.alt,
        url: image.src,
      };
    },
  );

  return {
    identity: { id: house.id, title: house.title, reference: house.id },
    // The legacy package requires numbers. Unverified facts stay out of the
    // presentation and advisor; the demo never issues an offer or a PDF.
    overview: {
      price: 0,
      usableArea: house.floorAreaM2 ?? 0,
      landArea: plot.areaM2 ?? 0,
      rooms: Number.parseInt(house.layout, 10),
      hasGarden: true,
    },
    location: { city: "Ostrava", district: location.district },
    metadata: { energyClass: "", construction: "" },
    media: [
      {
        id: "hero",
        type: "image",
        title: concept.hero.alt,
        url: concept.hero.src,
      },
      ...interiors,
    ],
    rooms: [...rooms.values()],
    heroCopy: {
      eyebrow: location.title,
      headline: concept.title,
      metrics: [
        { value: house.layout, label: "Dispozice" },
        { value: house.kind, label: "Typ domu" },
        {
          value: "Realizováno",
          label: "Stav lokality",
        },
      ],
    },
  };
}

export function createRealEstateRuntime(context: RealEstateContext) {
  return createDecisionSessionRuntime({
    housePackage: createRealEstateHousePackage(context),
    clock: createSystemClock(),
    now: 1,
  });
}
