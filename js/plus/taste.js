import { compareTaste } from "./model.js";
import { displayTitle } from "../core/anime-language.js";
import { isSpanish } from "../core/i18n.js";

const format = "aniwatch-ratings-v1";
const limit = 30000;
function valid(id, stars) {
  return /^[1-9]\d{0,15}$/.test(id) && Number.isSafeInteger(+id)
    && Number.isInteger(stars) && stars >= 1 && stars <= 5;
}
function readRatings(text) {
  const file = JSON.parse(text);
  if (file?.format !== format || !file.ratings || typeof file.ratings !== "object"
      || Array.isArray(file.ratings)) throw Error();
  const rows = Object.entries(file.ratings);
  if (!rows.length || rows.length > limit || rows.some(([id, stars]) => !valid(id, stars))) throw Error();
  return file.ratings;
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  if (tag === "button") node.type = "button";
  return node;
}
export function mountTaste(app, state, media) {
  const page = app.querySelector(".profile-page:not(.public-profile-page)");
  if (!page || isSpanish() || page.querySelector(".awt-panel")) return;
  const mine = Object.fromEntries(Object.entries(state.rate || {})
    .map(([id, stars]) => [id, Number(stars)]).filter(([id, stars]) => valid(id, stars)));
  const count = Object.keys(mine).length;
  const panel = element("section", "", "profile-overview awt-panel");
  panel.append(element("h2", "Сравнить вкусы с другом"));
  const anchor = page.querySelector(".profile-watchtime-section");
  if (anchor) anchor.after(panel);
  else page.append(panel);
  if (!count) {
    panel.append(element("p", "Оцени хотя бы одно аниме, чтобы сравнить оценки с другом."));
    return;
  }
  panel.append(element("p", "Скачай JSON и отправь другу. В файле будут ID всех оценённых аниме и твои оценки (" + count + "), включая тайтлы из закрытого профиля. Ник и история просмотров в файл не попадут."),
    element("p", "Выбери файл друга для сравнения. Файл останется на устройстве, твои списки и оценки не изменятся."));
  const actions = element("div", "", "awt-actions");
  const save = element("button", "Скачать мои оценки", "btn ghost");
  const load = element("button", "Выбрать файл друга", "btn");
  const input = element("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  const result = element("div", "", "awt-result");
  result.setAttribute("role", "status");
  if (count > limit) {
    save.disabled = true;
    panel.append(element("p", "В один файл можно выгрузить до 30 000 оценок."));
  }
  actions.append(save, load, input);
  panel.append(actions, result);
  save.onclick = () => {
    const blob = new Blob([JSON.stringify({format, ratings: mine})], {type:"application/json"});
    const link = element("a");
    link.download = "aniwatch-ratings.json";
    link.href = URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  };
  load.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.size > 1048576) {
      result.textContent = "Выбери файл оценок AniWatch размером до 1 МБ.";
      return;
    }
    load.disabled = true;
    result.textContent = "Сравниваем оценки…";
    let other;
    try {
      other = readRatings(await file.text());
    } catch {
      result.textContent = "Не удалось прочитать оценки. Попроси друга скачать JSON из раздела «Сравнить вкусы с другом».";
      return;
    } finally {
      load.disabled = false;
    }
    const {rated, percent} = compareTaste(mine, other);
    if (!rated.length) {
      result.textContent = "Вы пока не оценили ни одного общего аниме.";
      return;
    }
    const clear = element("button", "Скрыть результат", "btn ghost");
    clear.onclick = () => { result.replaceChildren(); load.focus(); };
    result.replaceChildren(element("h3", "Сходство оценок · " + percent + "%"),
      element("p", "Общих оценок — " + rated.length + ". За каждую звезду разницы вычитаем 25 баллов из 100 и берём среднее."
        + (rated.length < 5 ? " Пока общих оценок мало, результат может сильно измениться." : "")));
    function group(label, ids) {
      if (!ids.length) return;
      result.append(element("h4", label + " · " + ids.length));
      for (const id of ids.slice(0, 5)) {
        const anime = media?.[id] || state.shikiAnime?.[id];
        const row = element("div", "", "awt-row");
        const title = element("a", (anime && displayTitle(anime)) || "Аниме №" + id);
        title.href = "anime.html?id=" + id;
        row.append(title, element("span", "Ты " + mine[id] + "★ · Друг " + other[id] + "★"));
        result.append(row);
      }
      if (ids.length > 5) result.append(element("p", "Показаны первые пять тайтлов."));
    }
    group("Самые разные оценки", rated.filter(id => mine[id] !== other[id]));
    group("Полное совпадение", rated.filter(id => mine[id] === other[id]).sort((a,b) => mine[b]-mine[a]));
    result.append(clear);
  };
}
