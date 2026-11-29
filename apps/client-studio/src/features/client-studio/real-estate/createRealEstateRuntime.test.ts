import assert from "node:assert/strict";
import { test } from "node:test";

import { listGlobalGalleryPhotos } from "../runtime/experienceHouseMedia";
import { realEstateConcepts } from "./catalog";
import { createRealEstateRuntime } from "./createRealEstateRuntime";

test("archive-only sessions use their own house and support room and priority commands", () => {
  const archiveOnly = realEstateConcepts.filter(
    ({ house }) => house.clientStudioHouseId === undefined,
  );
  assert.deepEqual(archiveOnly.map(({ house }) => house.id), ["dum-001"]);
  for (const entry of archiveOnly) {
    const runtime = createRealEstateRuntime(entry);
    const experience = runtime.getExperience();
    assert.ok(experience);
    assert.equal(experience.house.id, entry.house.id);
    assert.equal(experience.house.heroCopy?.headline, entry.concept.title);
    assert.equal(experience.context.decision.priorityIds.length, 0);

    const photos = listGlobalGalleryPhotos(experience.house);
    assert.deepEqual(
      photos.map(({ url }) => url),
      entry.house.tour.interiors.map(({ src }) => src),
    );
    assert.ok(photos.every(({ url }) => url.includes(`/${entry.house.id}-`)));
    const last = photos.at(-1);
    assert.ok(last);
    assert.equal(
      runtime.dispatch({ type: "SelectRoom", roomId: last.roomId }).ok,
      true,
    );
    assert.equal(runtime.getExperience()?.context.activeRoom.id, last.roomId);
    assert.equal(
      runtime.dispatch({
        type: "ChangePriority",
        priorityIds: ["garden", "plot"],
      }).ok,
      true,
    );
    assert.deepEqual(runtime.getExperience()?.context.decision.priorityIds, [
      "garden",
      "plot",
    ]);
  }
});
