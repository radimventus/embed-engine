import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

// Serve the published docs directory locally or pass the production origin:
// node packages/embed/scripts/smoke-real-estate.mjs https://conis.cz
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:4173");
const variants = [
  { id: "l02-dum-001", number: "001", layout: "5+kk", room: "Koupelna", mediaKey: "bathroom" },
  { id: "l02-dum-002", number: "002", layout: "4+kk", room: "Ložnice", mediaKey: "bedroom" },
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

async function checkLocation(page) {
  await open(page, "/real-estate/");
  await page.getByRole("heading", { name: "Krásné Pole L02" }).waitFor();
  assert.equal(
    await page.locator('meta[name="robots"]').getAttribute("content"),
    "noindex, nofollow",
  );
  assert.equal(await page.getByRole("link", { name: /Prohlédnout Dům/ }).count(), 2);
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
  await page.locator("[data-embed-close]").click();
  await overlay.waitFor({ state: "detached" });
  console.log("PASS original house launcher, tour and close");
}

async function checkConcept(page, { id, number, layout, room, mediaKey }, screen) {
  const jsErrors = [];
  page.on("pageerror", (error) => jsErrors.push(error.message));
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
  const mediaPanel = tour.locator('[data-responsive-main-media="true"]');
  const tourPhoto = await loadedImage(mediaPanel.locator("img").first());
  assert.ok(new URL(tourPhoto).pathname.includes(`/dum-${number}-`), `${id} tour identity`);
  assert.notEqual(tourPhoto, hero, "Tour must not reuse the concept hero");
  assert.notEqual(tourPhoto, placement, "Tour must not reuse the placement study");
  const roomSelect = tour.getByRole("combobox", { name: "Místnost" });
  if (await roomSelect.isVisible()) {
    await roomSelect.selectOption({ label: room });
  } else {
    await tour.getByRole("button", { name: room, exact: true }).click();
  }
  const roomPhoto = await loadedImage(mediaPanel.locator(`img[src$="-${mediaKey}.webp"]`));
  assert.ok(new URL(roomPhoto).pathname.includes(`/dum-${number}-`), `${id} selected room identity`);
  assert.notEqual(roomPhoto, tourPhoto);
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
  assert.deepEqual(jsErrors, []);
  console.log(`PASS ${id} ${screen}: hero, placement, tour, priorities, FAQ and AI context`);
  return { hero, tourPhoto };
}

try {
  const page = await browser.newPage(screens.desktop);
  page.setDefaultTimeout(15_000);
  await checkLocation(page);
  await checkLegacy(page);
  await page.close();

  for (const [name, config] of Object.entries(screens)) {
    const results = [];
    for (const variant of variants) {
      const conceptPage = await browser.newPage(config);
      conceptPage.setDefaultTimeout(15_000);
      try {
        results.push(await checkConcept(conceptPage, variant, name));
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
