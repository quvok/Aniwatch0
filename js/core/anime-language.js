import { isSpanish } from "./i18n.js";
import { spanishAnimeTitles } from "./anime-titles-es.js";

const SHIKIMORI_ID_OFFSET = 1_000_000_000;
const ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'"
};

function firstTitle(...values) {
  const title = values.find(value => typeof value === "string" && value.trim());
  return title?.trim().replace(/&(?:amp|lt|gt|quot|apos|#39|#x27);/g, entity => ENTITIES[entity]) || "";
}

function positiveId(...values) {
  for (const value of values) {
    const id = Number(value);
    if (Number.isSafeInteger(id) && id > 0) return id;
  }
  return 0;
}

function catalogId(anime) {
  const internalId = positiveId(anime.id);
  return positiveId(
    anime.mal,
    anime.malId,
    anime.myanimelist_id,
    anime.shikiId,
    anime.shikimoriId,
    internalId > SHIKIMORI_ID_OFFSET ? internalId - SHIKIMORI_ID_OFFSET : 0
  );
}

export function displayTitle(anime = {}) {
  const item = anime || {};
  const original = firstTitle(item.o, item.originalTitle, item.name, item.title?.romaji, item.title?.native);
  const title = firstTitle(item.n, item.russian, item.title, item.title?.english, original);
  if (!isSpanish()) return title || "Без названия";

  return firstTitle(item.esTitle, item.titleEs, item.title?.es) ||
    spanishAnimeTitles[catalogId(item)] ||
    original ||
    title ||
    "Sin título";
}

function normalizeTitle(title) {
  return String(title || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

let spanishTitleIndex;
export function spanishTitleIds(search, limit = 20) {
  const query = normalizeTitle(search);
  if (!isSpanish() || query.length < 2) return [];
  spanishTitleIndex ??= Object.entries(spanishAnimeTitles).map(([id, title]) => ({
    id: Number(id),
    name: normalizeTitle(title)
  }));

  const exact = [];
  const prefixes = [];
  const matches = [];
  for (const { id, name } of spanishTitleIndex) {
    if (name === query) exact.push(id);
    else if (name.startsWith(query + " ")) prefixes.push(id);
    else if (name.includes(query)) matches.push(id);
  }
  return [...exact, ...prefixes, ...matches].slice(0, limit);
}
