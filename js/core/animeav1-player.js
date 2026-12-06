import { displayTitle } from "./anime-language.js";
import {
  animeAV1MappingKey,
  findAnimeAV1Title,
  getAnimeAV1Episode,
  getAnimeAV1Title,
  searchAnimeAV1
} from "../api/animeav1.js";
import { tr } from "./i18n.js";

function element(tag, text = "", attributes = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

export function mountAnimeAV1({ options, stage, anime, episode, setStatus, loadHls, bindVideo, onReady, inRoom }) {
  const titleKey = animeAV1MappingKey(anime.id);
  const audioKey = "aw.animeav1.audio." + anime.id;
  const serverKey = "aw.animeav1.server." + anime.id;
  let request = 0;
  let sourceVersion = 0;
  let closed = false;
  let hls = null;

  const active = version => !closed && request === version;
  const stop = () => {
    sourceVersion++;
    hls?.destroy();
    hls = null;
    const player = stage.querySelector("video");
    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
  };

  function showMessage(message) {
    stop();
    stage.replaceChildren(element("div", message, { class: "stream-placeholder" }));
    setStatus(message);
  }

  function showSearch(candidates = []) {
    request++;
    const prompt = tr("Найди тайтл в испанском каталоге", "Busca el título en el catálogo en español");
    showMessage(prompt);
    const input = element("input", "", {
      type: "search",
      "aria-label": prompt,
      maxlength: "180",
      required: ""
    });
    input.value = decodeTitle(anime.o) || displayTitle(anime) || "";
    const search = element("button", tr("Найти", "Buscar"), { type: "submit", class: "stream-load" });
    const form = element("form", "", { class: "stream-options" });
    const list = element("select", "", { "aria-label": tr("Тайтл", "Título") });
    const confirm = element("button", tr("Открыть серию", "Abrir episodio"), {
      type: "button", class: "stream-load"
    });
    const label = element("label", tr("Найденные тайтлы", "Títulos encontrados"));
    label.append(list);
    form.append(input, search);
    options.replaceChildren(form, label, confirm);

    function showResults(results) {
      list.replaceChildren(...results.slice(0, 20).map(item =>
        element("option", item.title + (item.type ? " · " + item.type : ""), { value: item.slug })));
      label.style.display = results.length ? "" : "none";
      confirm.hidden = !results.length;
      setStatus(results.length
        ? tr("Выбери совпадающий тайтл", "Selecciona el título que coincide")
        : tr("Тайтл не найден. Попробуй оригинальное название.", "No encontramos el título. Prueba con su nombre original."));
    }

    showResults(candidates);
    form.onsubmit = async event => {
      event.preventDefault();
      const version = ++request;
      search.disabled = confirm.disabled = true;
      setStatus(tr("Ищем тайтл…", "Buscando el título…"));
      try {
        const results = await searchAnimeAV1(input.value);
        if (active(version)) showResults(results);
      } catch {
        if (active(version)) setStatus(tr("Поиск сейчас недоступен", "La búsqueda no está disponible en este momento"));
      } finally {
        search.disabled = confirm.disabled = false;
      }
    };
    confirm.onclick = () => { if (list.value) void load(list.value, true); };
  }

  async function mountSource(source) {
    stop();
    const version = sourceVersion;
    if (source.kind === "iframe") {
      const frame = element("iframe", "", {
        class: "stream-video",
        title: tr("Испанский плеер AnimeAV1", "Reproductor de AnimeAV1 en español") + " · " + source.name,
        lang: "es",
        src: source.url,
        allow: "fullscreen; picture-in-picture",
        allowfullscreen: "",
        sandbox: "allow-scripts allow-same-origin allow-presentation",
        referrerpolicy: "strict-origin-when-cross-origin"
      });
      stage.replaceChildren(frame);
      setStatus(inRoom
        ? tr("Испанский источник · синхронизация недоступна", "Fuente en español · sin sincronización con la sala")
        : tr("Испанский источник · нажми ▶ в плеере", "Fuente en español · pulsa ▶ en el reproductor"));
      return;
    }
    const media = element("video", "", {
      class: "stream-video",
      lang: "es",
      controls: "",
      playsinline: "",
      preload: "metadata"
    });
    stage.replaceChildren(media);
    bindVideo(media);
    media.addEventListener("loadedmetadata", () => { if (!closed && version === sourceVersion) onReady(); }, { once: true });
    const fail = () => {
      if (closed || sourceVersion !== version) return;
      setStatus(tr("Видео не загрузилось. Выбери другой сервер.", "No se pudo cargar el video. Elige otro servidor."));
    };
    media.addEventListener("error", fail);
    setStatus(tr("Загружаем видео на испанском…", "Cargando video en español…"));
    if (source.kind === "mp4" || media.canPlayType("application/vnd.apple.mpegurl")) {
      media.src = source.url;
      return;
    }
    try {
      const Hls = await loadHls();
      if (closed || sourceVersion !== version) return;
      if (!Hls.isSupported()) { fail(); return; }
      hls = new Hls({ enableWorker: true, capLevelToPlayerSize: true });
      hls.on(Hls.Events.ERROR, (_, event) => { if (event?.fatal) fail(); });
      hls.loadSource(source.url);
      hls.attachMedia(media);
    } catch { fail(); }
  }

  function showSources(title, sources) {
    const audio = element("select");
    const audioLabel = element("label", tr("Язык видео", "Idioma del video"));
    const server = element("select");
    const serverLabel = element("label", tr("Сервер", "Servidor"));
    const change = element("button", tr("Другой тайтл", "Cambiar título"), { type: "button", class: "stream-load" });
    const link = element("a", tr("Открыть отдельно", "Abrir en otra pestaña"), {
      target: "_blank", rel: "noopener noreferrer", class: "stream-load"
    });
    const note = element("small", tr(
      "Если плеер не открылся, выбери другой сервер.",
      "Si el video no abre, elige otro servidor."
    ), { class: "stream-note" });
    const variants = {
      DUB: tr("Испанская озвучка", "Doblaje en español"),
      SUB: tr("Японская озвучка · испанские субтитры", "Audio japonés · subtítulos en español")
    };
    for (const type of Object.keys(variants)) {
      if (sources.some(source => source.type === type)) audio.add(element("option", variants[type], { value: type }));
    }
    const savedAudio = readPreference(audioKey);
    if (sources.some(source => source.type === savedAudio)) audio.value = savedAudio;
    audioLabel.append(audio);
    serverLabel.append(server);
    options.replaceChildren(audioLabel, serverLabel, change, link, note);

    function selectSource() {
      const source = sources.find(item => item.id === server.value);
      if (!source) return;
      link.href = source.url;
      void mountSource(source);
    }

    function refreshServers() {
      const filtered = sources.filter(item => item.type === audio.value);
      server.replaceChildren(...filtered.map(item => element("option", item.name, { value: item.id })));
      const saved = readPreference(serverKey);
      if (filtered.some(source => source.id === saved)) server.value = saved;
      selectSource();
    }

    change.onclick = () => showSearch([title]);
    audio.onchange = () => { savePreference(audioKey, audio.value); refreshServers(); };
    server.onchange = () => { savePreference(serverKey, server.value); selectSource(); };
    refreshServers();
  }

  async function load(slug, confirmed = false) {
    const version = ++request;
    showMessage(tr("Ищем серию на испанском…", "Buscando el episodio en español…"));
    options.replaceChildren();
    try {
      const queryAnime = { ...anime, n: decodeTitle(anime.n), o: decodeTitle(anime.o), spanishTitle: displayTitle(anime) };
      const result = slug
        ? { match: await getAnimeAV1Title(slug), candidates: [] }
        : await findAnimeAV1Title(queryAnime);
      if (!active(version)) return;
      if (!result.match) { showSearch(result.candidates); return; }
      const title = result.match;
      const data = await getAnimeAV1Episode(title.slug, Number(episode));
      if (!active(version)) return;
      if (!data.sources.length) throw Object.assign(new Error(), { status: 404 });
      if (confirmed) savePreference(titleKey, title.slug);
      showSources(title, data.sources);
    } catch (error) {
      if (!active(version)) return;
      showMessage(error.status === 404
        ? tr("Серия на испанском не найдена. Русские источники доступны выше.", "No encontramos el episodio en español. Las fuentes en ruso están arriba.")
        : tr("Испанский источник сейчас недоступен. Попробуй ещё раз.", "La fuente en español no está disponible en este momento. Inténtalo de nuevo."));
      const retry = element("button", tr("Повторить", "Reintentar"), { type: "button", class: "stream-load" });
      const search = element("button", tr("Найти вручную", "Buscar manualmente"), { type: "button", class: "stream-load" });
      retry.onclick = () => { void load(slug, confirmed); };
      search.onclick = () => showSearch();
      options.replaceChildren(retry, search);
    }
  }

  void load(readPreference(titleKey));
  return {
    destroy() {
      closed = true;
      stop();
    }
  };
}

function decodeTitle(value) {
  return String(value || "").replace(/&(?:amp|lt|gt|quot|#39);/g, match =>
    ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }[match]));
}
