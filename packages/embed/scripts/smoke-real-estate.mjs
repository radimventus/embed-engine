import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

// Serve the published docs directory locally or pass the production origin:
// node packages/embed/scripts/smoke-real-estate.mjs https://conis.cz
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:4173");
const canonicalHouseId =
  "reference-v1-company-domy-s-energii-project-domy-s-energii-bungalov-4kk";
const variants = [
  { id: "l02-dum-002", number: "002", layout: "4+kk", canonical: true },
  { id: "l02-dum-001", number: "001", layout: "5+kk", room: "Koupelna", mediaKey: "bathroom" },
];
const screens = {
  desktop: { viewport: { width: 1440, height: 1000 } },
  mobile: devices["iPhone 13"],
};
const browser = await chromium.launch();

async function open(page, path) {
  const response = await page.goto(new URL(path, origin).href, {
    waitUntil: "domcontentloaded",
  });
  assert.equal(response?.status(), 200, path);
}

async function loadedImage(image) {
  await image.scrollIntoViewIfNeeded();
  return image.evaluate(async (element) => {
    await element.decode();
    return element.currentSrc;
  });
}

async function selectRoom(tour, name) {
  const roomSelect = tour.getByRole("combobox", { name: "Místnost" });
  if (await roomSelect.isVisible()) {
    await roomSelect.selectOption({ label: name });
  } else {
    await tour.getByRole("button", { name: new RegExp(`^${name}(?:\\s|$)`) }).click();
  }
}

async function readCanonicalTour(page, tour) {
  // Check the mounted player source without streaming during a browser smoke.
  await page.route(/^https:\/\/fast\.wistia\.(?:net|com)\//, (route) =>
    route.fulfill({ status: 200, body: "" }),
  );
  const plan = tour.locator("svg[data-floorplan-src]").first();
  const drawing = await plan.evaluate(async (svg) => {
    const href = svg.querySelector("image")?.getAttribute("href");
    const image = new Image();
    image.src = href ?? "";
    await image.decode();
    return {
      source: image.src,
      viewBox: svg.getAttribute("viewBox"),
      regions: Array.from(svg.querySelectorAll("[data-room]"), (room) => ({
        id: room.getAttribute("data-room"),
        geometry: room.getAttribute("points") ??
          ["x", "y", "width", "height"].map((name) => room.getAttribute(name)).join(","),
      })),
    };
  });
  assert.ok(drawing.regions.length > 0, "Expected interactive canonical floor-plan regions");

  const media = tour.locator('[data-responsive-main-media="true"]');
  await tour.getByRole("button", { name: "VIDEO", exact: true }).click();
  await media.getByRole("button", { name: "Přehrát video", exact: true }).click();
  const player = media.locator('[data-wistia-surface="main"] iframe');
  await player.waitFor();
  const video = await player.getAttribute("src");
  assert.match(video ?? "", /^https:\/\/fast\.wistia\.(?:net|com)\/embed\//);

  await tour.getByRole("button", { name: "FOTKY", exact: true }).click();
  const tourPhoto = await loadedImage(media.locator('img[data-media-mode="photo"]'));
  await selectRoom(tour, "Ložnice");
  const bedroomImage = '[data-room-id="bedroom"] img[data-media-mode="photo"]';
  await page.waitForFunction((previous) => {
    const image = document.querySelector('#walkthrough [data-room-id="bedroom"] img[data-media-mode="photo"]');
    return image?.currentSrc && image.currentSrc !== previous;
  }, tourPhoto);
  const roomPhoto = await loadedImage(media.locator(bedroomImage));
  assert.notEqual(roomPhoto, tourPhoto, "Canonical bedroom has its own photo");
  return { drawing, video, tourPhoto, roomPhoto };
}

async function checkLocation(page) {
  await open(page, "/real-estate/");
  await page.getByRole("heading", { name: "Krásné Pole L02" }).waitFor();
  assert.equal(
    await page.locator('meta[name="robots"]').getAttribute("content"),
    "noindex, nofollow",
  );
  const conceptLinks = page.getByRole("link", { name: /Prohlédnout Dům/ });
  assert.equal(await conceptLinks.count(), 2);
  assert.equal(
    new URL(await conceptLinks.first().getAttribute("href"), page.url()).searchParams.get("concept"),
    "l02-dum-002",
    "L02 first presents canonical Dům 002",
  );
  assert.match(await loadedImage(page.locator("#location img")), /l02-site-overview\.webp$/);
  await open(page, "/real-estate/?concept=unknown");
  await page.getByText("Tento koncept není v ukázce k dispozici.").waitFor();
  assert.equal(await page.locator("[data-client-studio-root]").count(), 0);
  console.log("PASS L02 landing and unknown concept");
}

async function checkLegacy(page) {
  if (origin.hostname === "127.0.0.1" || origin.hostname === "localhost") {
    // The shipped legacy host intentionally uses the canonical production origin.
    // Point it at the staged assets as part of the same local regression test.
    await page.route(new URL("/embed/live.html", origin).href, async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replaceAll("https://conis.cz", origin.origin),
      });
    });
  }
  await open(page, "/embed/live.html");
  await page.locator("[data-embed-hero-cta]").click();
  const overlay = page.locator("[data-embed-experience-active]");
  await overlay.getByRole("heading", { name: /PROCHÁZKA DOMEM/i }).waitFor();
  assert.equal(await overlay.locator("[data-real-estate-concept]").count(), 0);
  assert.equal(
    await overlay.locator("[data-client-studio-root]").getAttribute("data-object-id"),
    canonicalHouseId,
  );
  const canonicalTour = await readCanonicalTour(page, overlay.locator("#walkthrough"));
  await page.locator("[data-embed-close]").click();
  await overlay.waitFor({ state: "detached" });
  console.log("PASS original house launcher, tour and close");
  return canonicalTour;
}

async function checkConcept(page, { id, number, layout, room, mediaKey, canonical }, screen, canonicalTour) {
  const jsErrors = [];
  page.on("pageerror", (error) => jsErrors.push(error.message));
  const forbiddenRequests = [];
  await page.route(/\/public\/(?:house-packages\/[^/]+\/state|decision-sessions)(?:\?|$)/, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (path.endsWith("/state") || !["GET", "HEAD", "OPTIONS"].includes(method)) {
      forbiddenRequests.push(`${method} ${path}`);
      await route.abort();
      return;
    }
    await route.continue();
  });
  // Assert real context transmission without billing or provider variance.
  let chatRequest = null;
  await page.route("**/v1/chat", async (route) => {
    const headers = {
      "access-control-allow-origin": origin.origin,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type, accept",
    };
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    chatRequest = route.request().postDataJSON();
    await route.fulfill({
      headers,
      json: {
        content: "Ověřený testovací výstup poradce.",
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
        finishReason: "stop",
      },
    });
  });
  await open(page, "/real-estate/");
  await page.getByRole("link", { name: `Prohlédnout Dům ${number}` }).click();
  const app = page.locator(`[data-real-estate-concept="${id}"]`);
  await app.waitFor();
  const headerContact = app.locator("[data-experience-header]").getByRole("link", { name: "Kontakt na DSE" });
  assert.ok(await headerContact.evaluate((link) => link.getBoundingClientRect().right <= innerWidth + 1));
  const heroText = await app.locator("#hero").innerText();
  const alternate = number === "001" ? "002" : "001";
  assert.match(heroText, new RegExp(`Dům ${number}`, "i"));
  assert.ok(heroText.includes(layout), `${id} layout`);
  assert.doesNotMatch(heroText, new RegExp(`Dům ${alternate}|\\b0\\s*m²|\\d\\s*Kč`, "i"));
  const hero = await loadedImage(app.getByTestId("real-estate-hero-image"));
  assert.ok(hero.endsWith(`/${id}-exterior.webp`), `${id} hero identity`);
  const plot = app.getByTestId("real-estate-plot");
  await plot.scrollIntoViewIfNeeded();
  assert.match(await plot.innerText(), /Podhájčí/i);
  const placement = await loadedImage(plot.locator("img").first());
  assert.ok(placement.endsWith(`/${id}-siting.webp`), `${id} placement identity`);
  assert.equal(
    await plot.getByRole("link", { name: new RegExp(`Dům ${alternate} na DSE`) }).getAttribute("href"),
    `https://www.domysenergii.cz/realizov%C3%A1no/dum-${alternate}`,
  );

  const tour = app.getByTestId("real-estate-tour");
  await tour.getByRole("heading", { name: /PROCHÁZKA DOMEM/i }).waitFor();
  let tourPhoto;
  if (canonical) {
    assert.equal(await app.getAttribute("data-object-id"), canonicalHouseId);
    const renderedTour = await readCanonicalTour(page, tour);
    assert.deepEqual(renderedTour, canonicalTour, "Dům 002 reuses the published CS Tour");
    tourPhoto = renderedTour.tourPhoto;
  } else {
    const media = tour.locator('[data-responsive-main-media="true"]');
    tourPhoto = await loadedImage(media.locator("img").first());
    assert.ok(new URL(tourPhoto).pathname.includes(`/dum-${number}-`), `${id} tour identity`);
    await selectRoom(tour, room);
    const roomPhoto = await loadedImage(media.locator(`img[src$="-${mediaKey}.webp"]`));
    assert.ok(new URL(roomPhoto).pathname.includes(`/dum-${number}-`), `${id} selected room identity`);
    assert.notEqual(roomPhoto, tourPhoto);
  }
  assert.notEqual(tourPhoto, hero, "Tour must not reuse the concept hero");
  assert.notEqual(tourPhoto, placement, "Tour must not reuse the placement study");
  assert.doesNotMatch(await tour.innerText(), /\b0\s*m²|\d\s*Kč/);

  await app.getByRole("button", { name: "Pokračovat →", exact: true }).click();
  const catalog = app.locator('[aria-label="Katalog priorit"]');
  await catalog.waitFor();
  const priorityCards = catalog.getByRole("button", { name: /decision category$/ });
  assert.equal(await priorityCards.count(), 8);
  for (const card of await priorityCards.all()) {
    await card.press("Space");
    assert.equal(await card.getAttribute("aria-pressed"), "true");
    await card.press("Space");
    assert.equal(await card.getAttribute("aria-pressed"), "false");
  }
  await app.getByRole("button", { name: "Přeskočit →", exact: true }).click();
  const advisor = app.getByRole("region", { name: "AI Advisor" });
  await advisor.getByText(new RegExp(`Právě si prohlížíte .*Dům ${number}`, "i")).waitFor();
  const availabilityFaq = advisor.getByRole("button").filter({ hasText: "Je tato realizace na prodej?" });
  await availabilityFaq.click();
  assert.equal(await availabilityFaq.getAttribute("aria-expanded"), "true");
  await advisor.getByText(/historickou referenci.*oba domy byly prodány/i).waitFor();
  const question = advisor.getByPlaceholder("Zadejte svůj dotaz");
  await question.fill("Je to historická realizace?");
  await question.press("Enter");
  await advisor.getByText("Ověřený testovací výstup poradce.").waitFor();
  assert.equal(chatRequest?.context?.object?.objectId, id);
  assert.match(chatRequest?.systemPrompt?.content ?? "", new RegExp(id));
  const racioScene = app.locator("[data-journey-scene]:has(#ai-advisor)");
  await racioScene.getByRole("button", { name: "Pokračovat →", exact: true }).click();
  const contact = app.getByTestId("real-estate-contact");
  await contact.getByRole("heading", { name: "Informace a konzultace" }).waitFor();
  assert.equal(
    await contact.getByRole("link", { name: /kontakt Domy s energií/i }).getAttribute("href"),
    "https://www.domysenergii.cz/kontakt",
  );
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 4),
    `${id} ${screen}: page overflows viewport horizontally`,
  );
  assert.deepEqual(forbiddenRequests, [], `${id}: public demo accesses durable state`);
  assert.deepEqual(jsErrors, []);
  console.log(`PASS ${id} ${screen}: hero, placement, tour, priorities, FAQ and AI context`);
  return { hero, tourPhoto };
}

try {
  const page = await browser.newPage(screens.desktop);
  page.setDefaultTimeout(15_000);
  await checkLocation(page);
  const canonicalTour = await checkLegacy(page);
  await page.close();

  for (const [name, config] of Object.entries(screens)) {
    const results = [];
    for (const variant of variants) {
      const conceptPage = await browser.newPage(config);
      conceptPage.setDefaultTimeout(15_000);
      try {
        results.push(await checkConcept(conceptPage, variant, name, canonicalTour));
      } finally {
        await conceptPage.close();
      }
    }
    assert.notEqual(results[0].hero, results[1].hero, "Both concepts have distinct heroes");
    assert.notEqual(results[0].tourPhoto, results[1].tourPhoto, "Both concepts have distinct tours");
  }
} finally {
  await browser.close();
}
