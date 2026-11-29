import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import {
  DSE_BUNGALOV_4KK_HOUSE_ID,
  resolveCanonicalRuntimeBinding,
} from '@embed-engine/platform-access';
import { realEstateConcepts, resolveRealEstateConcept } from './catalog';

test('L02 connects two distinct historical concepts to their respective houses and plots', () => {
  assert.equal(resolveRealEstateConcept('missing'), null);
  const first = resolveRealEstateConcept('l02-dum-001');
  const second = resolveRealEstateConcept('l02-dum-002');
  assert.ok(first && second);
  assert.equal(first.location.id, 'l02');
  assert.equal(second.location, first.location);
  assert.equal(first.house.layout, '5+kk');
  assert.equal(second.house.layout, '4+kk');
  assert.equal(first.house.clientStudioHouseId, undefined);
  assert.equal(second.house.clientStudioHouseId, DSE_BUNGALOV_4KK_HOUSE_ID);
  const published = resolveCanonicalRuntimeBinding({
    explicitProjectId: second.house.clientStudioHouseId,
    fallbackToFirstPublished: false,
  });
  assert.equal(published.runtimeHouseId, DSE_BUNGALOV_4KK_HOUSE_ID);
  assert.equal(published.runtimeProjectId, 'project-domy-s-energii');
  assert.equal(published.packagePublicRoot, '/house-packages/bungalov-4kk');
  assert.notEqual(first.plot.id, second.plot.id);
  assert.notEqual(first.concept.publicUrl, second.concept.publicUrl);
  assert.equal(first.plot.areaM2, undefined);
  assert.equal(second.plot.areaM2, 1015);

  for (const { concept, house, location, plot } of [first, second]) {
    assert.equal(concept.publicationStatus, 'historical');
    assert.equal(concept.houseId, house.id);
    assert.equal(concept.locationId, location.id);
    assert.equal(concept.plotId, plot.id);
    assert.equal(plot.locationId, location.id);
    assert.equal(house.floorAreaM2, undefined);
    assert.equal(plot.orientation, undefined);
  }
});

test('mounted catalog assets exist and keep siting and house media separate', () => {
  for (const { concept, house, location } of realEstateConcepts) {
    const tourImages = [...house.tour.floorPlans, ...house.tour.interiors];
    assert.ok(house.tour.interiors.length);
    assert.ok(concept.siting);
    for (const item of [concept.hero, concept.siting, location.sitePlan, ...tourImages]) {
      assert.ok(item.width && item.height && item.alt);
      const docsRoot = new URL('../../../../../../docs/', import.meta.url);
      assert.ok(existsSync(new URL(`.${item.src}`, docsRoot)), item.src);
    }
    assert.ok(tourImages.every(({ src }) => src.includes(`/${house.id}-`)));
    assert.ok(house.tour.interiors.every(({ room }) => room?.id && room.title));
    assert.ok(!tourImages.some(({ src }) => src === concept.hero.src || src === concept.siting?.src));
  }
});
