import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

// Serve the published docs directory locally or pass the production origin:
// node packages/embed/scripts/smoke-real-estate.mjs https://conis.cz
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:4173");
const canonicalHouseId =
  "reference-v1-company-domy-s-energii-project-domy-s-energii-bungalov-4kk";
const variants = [
  { id: "l02-dum-002", number: "002", layout: "4+kk", canonical: true, revisedDemo: true },
  { id: "l02-dum-001", number: "001", layout: "5+kk", room: "Koupelna", mediaKey: "bathroom" },
];
const screens = {
  desktop: { viewport: { width: 1440, height: 1000 } },
  mobile: devices["iPhone 13"],
};
const browser = await chromium.launch();

async function blockProductionWrites(page) {
  await page.route("**/*", (route) =>
    ["GET", "HEAD", "OPTIONS"].includes(route.request().method())
      ? route.fallback()
      : route.abort(),
  );
}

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

async function checkConcept(page, { id, number, layout, room, mediaKey, canonical, revisedDemo }, screen, canonicalTour) {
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
  const heroSection = app.locator("#hero");
  const heroText = await heroSection.innerText();
  const alternate = number === "001" ? "002" : "001";
  assert.match(heroText, new RegExp(`Dům ${number}`, "i"));
  assert.ok(heroText.includes(layout), `${id} layout`);
  assert.doesNotMatch(heroText, new RegExp(`Dům ${alternate}|\\b0\\s*m²|\\d\\s*Kč`, "i"));
  const heroImage = app.getByTestId("real-estate-hero-image");
  if (revisedDemo && screen === "mobile") {
    assert.match(heroText, /Bungalov 4\+kk na pozemku 1\s*015\s*m²\./);
    await heroImage.evaluate((image) => image.decode());
    const { width, height } = page.viewportSize();
    const firstScreen = [
      heroImage,
      heroSection.getByText("Historická realizace · prodáno", { exact: true }),
      heroSection.locator("[data-embed-hero-cta]"),
    ];
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    for (const element of firstScreen) {
      const box = await element.boundingBox();
      assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,
        "Mobile hero must show the visualization, sold status and action in the initial viewport");
    }
  }
  const hero = await loadedImage(heroImage);
  const heroAsset = revisedDemo ? "l02-dum-002-siting.webp" : `${id}-exterior.webp`;
  assert.ok(hero.endsWith(`/${heroAsset}`), `${id} hero identity`);
  const plot = app.getByTestId("real-estate-plot");
  if (revisedDemo) {
    assert.equal(await page.locator("h1:visible").count(), 1);
    assert.equal(await page.locator("#location").isHidden(), true);
    assert.equal(await page.locator("#concept-header").isHidden(), true);
    assert.match(heroText, /historick(?:á|é|ou) realizac/i);
    if (screen === "desktop") assert.match(heroText, /Podhájčí|Ostrava/i);
    assert.match(heroText, /1\s*015\s*m²/);
    assert.equal(
      await heroSection.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length),
      screen === "desktop" ? 2 : 1,
      `${id} ${screen}: image and story use the intended columns`,
    );
    await heroSection.locator("[data-embed-hero-cta]").click();
    await page.waitForFunction(() => {
      const destination = document.querySelector('[data-testid="real-estate-plot"]');
      const position = destination?.getBoundingClientRect();
      return position && position.top < innerHeight * 0.55 && position.bottom > 0;
    });
  }
  await plot.scrollIntoViewIfNeeded();
  const plotText = await plot.innerText();
  assert.match(plotText, /Podhájčí/i);
  if (revisedDemo) assert.match(plotText, /1\s*015\s*m²/);
  const placement = await loadedImage(plot.locator("img").first());
  const plotAsset = revisedDemo ? "l02-site-overview.webp" : `${id}-siting.webp`;
  assert.ok(placement.endsWith(`/${plotAsset}`), `${id} placement identity`);
  assert.equal(
    await plot.getByRole("link", { name: new RegExp(`Dům ${alternate} na DSE`) }).getAttribute("href"),
    `https://www.domysenergii.cz/realizov%C3%A1no/dum-${alternate}`,
  );

  const tour = app.getByTestId("real-estate-tour");
  await tour.getByRole("heading", { name: /PROCHÁZKA DOMEM/i }).waitFor();
  if (revisedDemo) {
    await plot.getByRole("link", { name: /Pokračovat k prohlídce domu/ }).click();
    await page.waitForFunction(() => {
      const position = document.getElementById("walkthrough")?.getBoundingClientRect();
      return position && position.top < innerHeight * 0.55 && position.bottom > 0;
    });
  }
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
  await advisor.getByText(
    revisedDemo ? /Dům 002 prodán.*aktuální dostupnost a cenu/i : /historickou referenci.*oba domy byly prodány/i,
  ).waitFor();
  const question = advisor.getByPlaceholder("Zadejte svůj dotaz");
  await question.fill("Je to historická realizace?");
  await question.press("Enter");
  await advisor.getByText("Ověřený testovací výstup poradce.").waitFor();
  assert.equal(chatRequest?.context?.object?.objectId, id);
  assert.match(chatRequest?.systemPrompt?.content ?? "", new RegExp(id));
  const racioScene = app.locator("[data-journey-scene]:has(#ai-advisor)");
  await racioScene.getByRole("button", { name: "Pokračovat →", exact: true }).click();
  const contact = app.getByTestId("real-estate-contact");
  await contact.getByRole("heading", {
    name: revisedDemo ? "Zajímá vás podobné bydlení?" : "Informace a konzultace",
  }).waitFor();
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
  const page = await browser.newPage({ ...screens.desktop, serviceWorkers: "block" });
  page.setDefaultTimeout(15_000);
  await blockProductionWrites(page);
  await checkLocation(page);
  const canonicalTour = await checkLegacy(page);
  await page.close();

  for (const [name, config] of Object.entries(screens)) {
    if (name === "mobile") {
      const originalHouse = await browser.newPage({ ...config, serviceWorkers: "block" });
      originalHouse.setDefaultTimeout(15_000);
      try {
        await blockProductionWrites(originalHouse);
        assert.deepEqual(await checkLegacy(originalHouse), canonicalTour);
      } finally {
        await originalHouse.close();
      }
    }
    const results = [];
    for (const variant of variants) {
      const conceptPage = await browser.newPage({ ...config, serviceWorkers: "block" });
      conceptPage.setDefaultTimeout(15_000);
      await blockProductionWrites(conceptPage);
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
