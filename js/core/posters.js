// Artwork is shared by title, never by row or by a particular copy of the model.
export function posterUrl(path) {
  if (typeof path !== "string" || !path.trim()) return "";
  try {
    const url = new URL(path.trim(), "https://shikimori.io/");
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:" || url.username || url.password) return "";
    if (/\/missing(?:_(?:original|preview|x\d+|main|small))?(?:\.[a-z0-9]+)?$/i.test(url.pathname)) return "";
    return url.href;
  } catch { return ""; }
}

function shikiId(d) {
  const id = Number(d.shikiId || (Number(d.id) - 1000000000));
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

export function createPosters({root, graph, rest, optimize, model}) {
  const records = new Map(), aliases = new Map(), pending = new Map();
  let timer, running = false;
  function track(d) {
    const id = shikiId(d), key = id || -Number(d.id);
    if (!records.has(key)) records.set(key, {
      id, urls:new Set(), failed:new Set(), ids:new Set(), mal:0, stage:0, retryAt:0
    });
    const entry = records.get(key);
    entry.ids.add(Number(d.id));
    aliases.set(Number(d.id),entry);
    const url = posterUrl(d.img);
    if (url) entry.urls.add(url);
    if (Number(d.mal)>0) entry.mal = Number(d.mal);
    return entry;
  }
  function add(entry, raw) {
    const image = raw.image || {}, poster = raw.poster || {};
    for (const path of [poster.mainUrl, poster.originalUrl, image.original, image.preview,
        raw.releasePoster, image.x96]) {
      const url = posterUrl(path);
      if (url) entry.urls.add(url);
    }
    entry.mal = Number(raw.malId || raw.myanimelist_id) || entry.mal;
  }
  function best(entry) {
    for (const url of entry.urls) {
      const small = optimize(url);
      if (small && !entry.failed.has(small)) return small;
      if (!entry.failed.has(url)) return url;
    }
    return "";
  }
  function remember(d, raw) {
    const entry = track(d);
    add(entry,raw);
    return best(entry);
  }
  function update(entry) {
    const url = best(entry);
    for (const id of entry.ids) {
      const d = model(id);
      if (d && shikiId(d) === entry.id) {
        if (url) d.img = url;
        if (entry.mal) d.mal = entry.mal;
      }
      if (!Number.isSafeInteger(id)) continue;
      for (const card of root.querySelectorAll('[data-anime-id="' + id + '"]')) {
        const poster = card.classList.contains("card") ? card.querySelector(".poster") :
          card.matches(".poster,.collection-anime-poster") ? card : null;
        if (!poster) continue;
        const collection = poster.classList.contains("collection-anime-poster");
        let img = poster.querySelector(collection ? "img" : ".poster-image");
        if (!url) {
          if (img && entry.failed.has(img.src)) img.remove();
          if (!collection && !poster.querySelector("i")) {
            const letter = document.createElement("i");
            letter.textContent = [...(card.querySelector("b")?.textContent || d?.n || "A")][0];
            poster.prepend(letter);
          }
          continue;
        }
        if (!img) {
          img = document.createElement("img");
          img.alt = "";
          img.loading = "lazy";
          img.decoding = "async";
          img.className = "poster-image";
          if (collection) poster.replaceChildren(img);
          else poster.prepend(img);
        }
        img.style.removeProperty("display");
        if (img.src !== url) img.src = url;
        poster.querySelector(":scope > i")?.remove();
      }
    }
  }

  // Group late inserts, duplicate cards and image errors into the same bounded requests.
  function request(entry, needMal = false) {
    if (!entry.id || (best(entry) && (!needMal || entry.mal))) return;
    if (entry.task) return entry.task;
    if (entry.stage >= 2) {
      if (Date.now() < entry.retryAt) return;
      entry.stage = 0;
      entry.failed.clear();
    }
    entry.task = new Promise(resolve => { entry.finish = resolve; });
    pending.set(entry.id,entry);
    if (!timer && !running) timer = setTimeout(flush, 25);
    return entry.task;
  }
  async function flush() {
    timer = null;
    running = true;
    while (pending.size) {
      const batch = [...pending.values()].slice(0,50);
      for (const entry of batch) pending.delete(entry.id);
      try {
        for (const [stage,fetchRows] of [graph,rest].entries()) {
          const selected = batch.filter(e => e.stage === stage && (stage === 0 || !best(e)));
          if (!selected.length) continue;
          selected.forEach(e => { e.stage++; e.retryAt = Date.now() + 60000; });
          try {
            const rows = await fetchRows(selected.map(e => e.id), {signal:AbortSignal.timeout(8000)});
            for (const raw of rows) {
              const entry = selected.find(e => e.id === Number(raw.id));
              if (entry) add(entry,raw);
            }
          } catch (error) {
            console.warn("[AniWatch] Не удалось получить постеры",error);
          }
          for (const entry of selected) if (best(entry)) update(entry);
        }
      } finally {
        for (const entry of batch) {
          entry.finish();
          entry.task = entry.finish = null;
          // An image can fail while another title in this batch is still loading.
          if (!best(entry) && entry.stage === 1) request(entry);
        }
      }
    }
    running = false;
  }
  function source(d) {
    const entry = track(d), url = best(entry);
    if (!url) request(entry);
    return url;
  }
  async function hydrate(list, needMal = false) {
    const entries = new Set(list.filter(Boolean).map(track));
    await Promise.all([...entries].map(e => request(e,needMal)));
    for (const d of list) {
      if (!d) continue;
      const e = track(d);
      d.img = best(e);
      if (e.mal) d.mal = e.mal;
    }
    for (const e of entries) update(e);
  }
  root.addEventListener("error", event => {
    const img = event.target;
    if (!img.matches?.(".poster-image,.collection-anime-poster img")) return;
    const id = Number(img.closest("[data-anime-id]")?.dataset.animeId);
    const entry = aliases.get(id);
    if (!entry || !img.src || img.naturalWidth) return;
    entry.failed.add(img.src);
    update(entry);
    if (!best(entry)) request(entry);
  },true);
  function refresh() {
    for (const entry of new Set([...root.querySelectorAll("[data-anime-id]")]
      .map(el => aliases.get(Number(el.dataset.animeId))).filter(Boolean))) update(entry);
  }
  return {source, remember, hydrate, refresh};
}
