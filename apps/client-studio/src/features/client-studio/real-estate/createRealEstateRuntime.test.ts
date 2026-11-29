import assert from "node:assert/strict";
import { test } from "node:test";

import { listGlobalGalleryPhotos } from "../runtime/experienceHouseMedia";
import { realEstateConcepts } from "./catalog";
import { createRealEstateRuntime } from "./createRealEstateRuntime";

test("real-estate sessions use the selected house and support room and priority commands", () => {
  for (const entry of realEstateConcepts) {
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
