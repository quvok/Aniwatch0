// Keep a separate draw history for the catalog and the user's watchlist.
export function createRoulette({state,media,user,load,convert,catalog,hidden,card,modal,button}) {
  const pool = new Map();
  let page = 1, exhausted = false, loading;
  const histories = new Map();
  const key = d => Number(d.shikiId) || (d.id > 1000000000 ? d.id - 1000000000 : 'legacy-' + d.id);
  function add(item) {
    if (item && Number.isSafeInteger(item.id) && item.id > 0) pool.set(key(item),item);
  }
  async function more() {
    if (loading) return loading;
    loading = (async () => {
      const rows = await load({page,limit:50,order:"popularity",signal:AbortSignal.timeout(6000)});
      for (const row of rows) add(convert(row));
      exhausted = rows.length < 50;
      page++;
    })().finally(() => { loading = null; });
    return loading;
  }
  function candidates(mode) {
    const s = state(), items = media();
    if (mode === "planned") {
      const list = Object.keys(s.watchlist).filter(id => s.watchlist[id] === "planned")
        .map(id => items[id] || s.shikiAnime?.[id]).filter(d => d && !hidden(d.id));
      return [...new Map(list.map(d => [key(d), d])).values()];
    }
    return [...pool.values()].filter(d => {
      const id = d.id;
      return d.s !== "Скоро" && !hidden(id) && !s.recommendationDismissed?.[id] &&
        !["completed","dropped","watching"].includes(s.watchlist[id]) &&
        !s.watchedEpisodes?.[id]?.length && !s.hist?.[id]?.ep;
    });
  }
  return function open() {
    const box = modal("Рулетка",`
      <div class="ax-sources" role="group" aria-label="Откуда выбирать">
        ${button("Каталог","catalog")}${button("Запланировано","planned")}
      </div>
      <div class="ax-result-roll" aria-live="polite"></div>
      <div class="ax-roll-actions">${button("Ещё раз","roll")}</div>`);
    const output = box.querySelector(".ax-result-roll");
    const again = box.querySelector('[data-ax="roll"]');
    const tabs = box.querySelectorAll(".ax-sources button");
    let mode = "catalog", turn = 0;
    async function draw(source) {
      mode = source;
      const run = ++turn;
      const owner = user()?.id || "guest";
      const scope = owner + ":" + mode;
      if (!histories.has(scope)) histories.set(scope,{seen:new Set(),last:null});
      const history = histories.get(scope);
      for (const tab of tabs) tab.setAttribute("aria-pressed",String(tab.dataset.ax === mode));
      again.disabled = true;
      output.innerHTML = '<div class="ax-wheel" role="status" aria-label="Выбираем аниме">✦</div>';
      const wait = matchMedia("(prefers-reduced-motion: reduce)").matches ?
        Promise.resolve() : new Promise(resolve => setTimeout(resolve,650));
      const stale = () => !box.open || turn !== run || owner !== (user()?.id || "guest");
      function available() { return candidates(source).filter(d => !history.seen.has(key(d))); }
      let offline = false;
      try {
        if (source === "catalog") {
          for (const item of catalog()) if (!pool.has(key(item))) add(item);
          // Request another page only as needed. Limit lookups on a heavily filtered account.
          for (let n=0; n<3 && !exhausted && (page===1 || !available().length); n++) {
            try { await more(); } catch { offline = true; break; }
            if (stale()) return;
          }
        }
        await wait;
        if (stale()) return;
        let choices = available();
        if (!choices.length && (source === "planned" || exhausted)) {
          history.seen.clear();
          const all = candidates(source);
          choices = all.length > 1 ? all.filter(d => key(d) !== history.last) : all;
        }
        if (!choices.length) {
          output.textContent = source === "planned" ? "Добавь аниме в «Запланировано» или выбери каталог." :
            offline ? "Каталог не ответил. Попробуй ещё раз." : "Подходящих тайтлов пока нет. Попробуй ещё раз.";
          return;
        }
        const item = choices[Math.floor(Math.random()*choices.length)];
        const id = key(item);
        history.seen.add(id);
        history.last = id;
        if (!media()[item.id]) media()[item.id] = item;
        output.innerHTML = '<div class="ax-pick">' + card(item) + '</div>';
        if (offline) {
          const note = document.createElement("small");
          note.textContent = "Пока каталог недоступен, выбираем из загруженных тайтлов.";
          output.append(note);
        }
      } catch (error) {
        if (!stale()) output.textContent = "Не удалось выбрать аниме. Попробуй ещё раз.";
        console.warn("[AniWatch] Roulette",error);
      } finally {
        if (box.open && turn === run) again.disabled = false;
      }
    }
    for (const tab of tabs) tab.onclick = () => { if(tab.dataset.ax !== mode) draw(tab.dataset.ax); };
    again.onclick = () => draw(mode);
    draw("catalog");
  };
}
