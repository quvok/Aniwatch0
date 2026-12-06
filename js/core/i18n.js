const LANGUAGE_KEY = "aw.language";

function validLanguage(language) {
  return language === "ru" || language === "es";
}

function readLanguage() {
  const requested = new URLSearchParams(globalThis.location?.search).get("lang");
  if (validLanguage(requested)) {
    try { globalThis.localStorage?.setItem(LANGUAGE_KEY, requested); } catch {}
    return requested;
  }

  try {
    const saved = globalThis.localStorage?.getItem(LANGUAGE_KEY);
    if (validLanguage(saved)) return saved;
  } catch {
    // Storage may be unavailable in private or embedded browsers.
  }
  return "ru";
}

const activeLanguage = readLanguage();

export function getLanguage() {
  return activeLanguage;
}

export function isSpanish() {
  return getLanguage() === "es";
}

export function tr(russian, spanish) {
  return isSpanish() ? spanish : russian;
}

export function changeLanguage(language) {
  if (!validLanguage(language) || language === getLanguage()) return;
  const url = new URL(location.href);
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
    url.searchParams.delete("lang");
  } catch {
    url.searchParams.set("lang", language);
  }

  if (url.href === location.href) location.reload();
  else location.replace(url.href);
}

const SPANISH_PAGE_META = {
  home: ["AniWatch — catálogo de anime, estrenos y biblioteca personal", "Explora el catálogo, consulta los estrenos, guarda tu progreso y mira anime con amigos."],
  catalog: ["Catálogo de anime — AniWatch", "Busca anime por género, año, estado, formato y puntuación."],
  calendar: ["Calendario de estrenos — AniWatch", "Próximos episodios de anime según el calendario de Shikimori."],
  collections: ["Colecciones — AniWatch", "Colecciones de anime de la comunidad AniWatch."],
  favorites: ["Favoritos — AniWatch", "Los animes que has guardado en favoritos."],
  mylist: ["Mis listas — AniWatch", "Anime en curso, pendiente, completado y abandonado."],
  profile: ["Perfil — AniWatch", "Tu perfil, preferencias y copias de seguridad."],
  random: ["Anime al azar — AniWatch", "Descubre un anime al azar."],
  stats: ["Estadísticas del sitio — AniWatch", "Panel privado de estadísticas de AniWatch."],
  title: ["Anime — AniWatch", "Sinopsis, episodios, tráiler y animes relacionados."],
  together: ["Ver juntos — AniWatch", "Salas para ver anime con amigos."],
  watch: ["Reproductor — AniWatch", "Reproductor de anime de AniWatch."]
};

export function applyDocumentLanguage() {
  const language = getLanguage();
  document.documentElement.lang = language;
  if (language !== "es") return;

  const meta = SPANISH_PAGE_META[document.body.dataset.page];
  if (meta) {
    document.title = meta[0];
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta[1]);
  }

  const skipLink = document.querySelector(".skip-link");
  if (skipLink) skipLink.textContent = "Ir al contenido";
}
