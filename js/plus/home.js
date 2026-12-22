import { shelves } from "./model.js";
import { readPlus, writePlus } from "./storage.js";
import { fetchAnimeByIds } from "../api/shikimori.js";

const groups = {
  away: ["Пока тебя не было", "Серии, вышедшие с начала отслеживания на этом устройстве."],
  almost: ["Осталось совсем немного", "До конца осталось не больше трёх неотмеченных серий."],
  back: ["Ты забыл досмотреть", "Ты не возвращался к этим тайтлам как минимум две недели."],
  short: ["Аниме на один день", "Завершённые тайтлы до 13 серий, которые ты ещё не начинал."]
};
const checked = new Map();
let revision = 0;

export async function renderPicks({host, state, media, catalog, card, convert}) {
  if (!host) return;
  const stamp = ++revision;
  const active = new Set([...Object.keys(state.hist || {}), ...Object.keys(state.watchedEpisodes || {}),
    ...Object.keys(state.watchlist || {}).filter(id => state.watchlist[id] === "watching")]);
  const ids = [...active].filter(id => media[id] && !["completed","dropped"].includes(state.watchlist?.[id]))
    .sort((a,b) => (state.hist?.[b]?.at || 0) - (state.hist?.[a]?.at || 0));
  const baseline = readPlus("aired", {});
  if (!baseline || typeof baseline !== "object" || Array.isArray(baseline)) return;
  const items = new Map([...catalog, ...ids.map(id => media[id])].map(d => [Number(d.id),d]));
  const available = d => Number(d.s === "Завершён" && d.e || d.ae) || 0;
  let changed = false;
  function remember(d) {
    if (!Object.hasOwn(baseline,d.id) && available(d) > 0) {
      baseline[d.id] = available(d);
      changed = true;
    }
  }
  for (const id of ids) remember(state.shikiAnime?.[id] || media[id]);
  function paint() {
    if (stamp !== revision || !host.isConnected) return;
    for (const id of ids) remember(items.get(Number(id)));
    const data = shelves([...items.values()], state, state.recommendationDismissed, Date.now(), baseline);
    if (changed) {
      writePlus("aired",baseline);
      changed = false;
    }
    const keys = Object.keys(groups).filter(key => data[key].length);
    if (!keys.length) { host.hidden = true; host.replaceChildren(); delete host.dataset.markup; return; }
    host.hidden = false;
    const selected = host.querySelector('[aria-pressed="true"]')?.dataset.pick;
    const current = keys.includes(selected) ? selected : keys[0];
    const signature = keys.map(k => k + data[k].length).join("|");
    const html = '<div class="aw-pick-tabs" role="group" aria-label="Подборки для тебя">' +
      keys.map(k => '<button type="button" data-pick="' + k + '" aria-pressed="' + (k === current) + '">' +
        groups[k][0] + ' <span>' + data[k].length + '</span></button>').join("") + '</div>' +
      '<div class="aw-pick-info"><p class="shelf-sub" aria-live="polite"></p><button type="button" hidden>Скрыть до новых серий</button></div><div class="row"></div>';
    const focus = host.contains(document.activeElement) && document.activeElement?.dataset.pick;
    if (host.dataset.markup !== signature) {
      host.innerHTML = html;
      host.dataset.markup = signature;
    }
    const buttons = host.querySelectorAll("[data-pick]");
    const clear = host.querySelector(".aw-pick-info button");
    const rail = host.querySelector(".row");
    function choose(key) {
      for (const button of buttons) button.setAttribute("aria-pressed", String(key === button.dataset.pick));
      host.querySelector("p").textContent = groups[key][1];
      clear.hidden = key !== "away";
      const cards = data[key].map(d => card(d,null,null,d.badge)).join("");
      if (rail._cards !== cards) {
        rail.innerHTML = cards;
        rail._cards = cards;
        rail.scrollLeft = 0;
      }
    }
    buttons.forEach(button => {button.onclick = () => choose(button.dataset.pick);});
    clear.onclick = () => {
      for (const d of data.away) baseline[d.id] = available(d);
      changed = true;
      paint();
      host.querySelector('[aria-pressed="true"]')?.focus();
    };
    choose(current);
    if (focus) host.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  paint();
  // Refresh only the currently followed shows in a single batch, using the existing API cache.
  const due = ids.filter(id => Number(id) > 1000000000 &&
    (media[id].s !== "Завершён" || !media[id].img) &&
    Date.now() - (checked.get(id) || 0) >= 900000).slice(0,50);
  if (!due.length) return;
  try {
    const rows = await fetchAnimeByIds(due.map(id => Number(id)-1000000000));
    if (stamp !== revision || !host.isConnected) return;
    due.forEach(id => checked.set(id,Date.now()));
    for (const row of rows) {
      const fresh = convert(row), d = items.get(fresh.id);
      if (!d) continue;
      const updated = {...d, ae:Math.max(Number(d.ae)||0, fresh.ae), e:fresh.e || d.e,
        img:fresh.img || d.img, s:fresh.s || d.s};
      items.set(fresh.id, updated);
      media[fresh.id] = updated;
    }
    paint();
  } catch (error) {
    console.warn("[AniWatch] Не удалось обновить серии в подборках",error);
  }
}
