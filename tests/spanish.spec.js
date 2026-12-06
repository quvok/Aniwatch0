import { test, expect, installApiMocks, seedState, SHIKI_ITEM } from "./fixtures.js";

const ANIME_ID = 1_000_000_000 + SHIKI_ITEM.id;
const ANIMEAV1 = "https://animeav1.ahmedrangel.com/api";

test.beforeEach(async ({ page }) => {
  await seedState(page);
  await installApiMocks(page);
});

test("language switch persists through catalog navigation and retains the Russian option", async ({ page }) => {
  await page.goto("/");
  const language = page.locator(".site-language");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");

  await language.selectOption("es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Catálogo" })).toBeVisible();

  await page.locator('#site-header a[data-page="catalog"]').click();
  await expect(page).toHaveURL(/catalog\.html/);
  await expect(language).toHaveValue("es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("#cr .card").first()).toBeVisible();

  await language.selectOption("ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("#cr .card").first()).toContainText(SHIKI_ITEM.russian);
});

test("catalog shows a published Spanish title for the same anime ID", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("aw.language", "es"));
  await page.route(/shikimori\.io\/api\/animes\?/, route => route.fulfill({ json: [{
    ...SHIKI_ITEM,
    id: 16498,
    myanimelist_id: 16498,
    russian: "Атака титанов",
    name: "Shingeki no Kyojin"
  }] }));
  await page.goto("/catalog.html");
  const card = page.locator("#cr .card").first();
  await expect(card).toHaveAttribute("href", "anime.html?id=1000016498");
  await expect(card.locator(":scope > b")).toHaveText("Ataque a los titanes");
});

test("the Spanish player offers the verified dub and subtitle variants", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("aw.language", "es"));
  await page.route(ANIMEAV1 + "/**", route => {
    const path = new URL(route.request().url()).pathname;
    let data;
    if (path === "/api/search") data = { media: [{ title: "Naruto", slug: "naruto" }] };
    if (path === "/api/anime/naruto") data = {
      title: "Naruto", malId: 20, year: 2002, type: "TV", episodes: [{ number: 1 }]
    };
    if (path === "/api/anime/naruto/1") data = {
      number: 1, embeds: [
        { type: "DUB", name: "YourUpload", url: "https://www.yourupload.com/embed/SpanishDub" },
        { type: "SUB", name: "YourUpload", url: "https://www.yourupload.com/embed/SpanishSub" }
      ]
    };
    return data ? route.fulfill({ json: { success: true, data } }) : route.fulfill({ status: 404 });
  });
  await page.route("https://www.yourupload.com/embed/**", route => route.fulfill({
    contentType: "text/html",
    body: '<!doctype html><html lang="es"><button>Reproducir</button></html>'
  }));

  await page.goto(`/watch.html?id=${ANIME_ID}&ep=1`);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  const audio = page.getByLabel("Idioma del video");
  await expect(audio).toHaveValue("DUB");
  const frame = page.locator('iframe.stream-video[lang="es"]');
  await expect(frame).toHaveAttribute("src", /SpanishDub$/);
  await audio.selectOption("SUB");
  await expect(frame).toHaveAttribute("src", /SpanishSub$/);
});
