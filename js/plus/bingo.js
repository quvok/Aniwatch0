import { bingo, dayKey, seasonKey } from "./model.js";
import { readPlus, writePlus } from "./storage.js";

function records(season) {
  const saved = readPlus("bingo", {});
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  return Object.fromEntries(Object.entries(saved).filter(([,event]) =>
    event?.season === season && Array.isArray(event.g) && typeof event.day === "string"));
}

export function recordEpisode(anime, episode, done, now = new Date()) {
  if (!(Number(anime?.id)>0 && Number(episode)>0)) return;
  const season = seasonKey(now), events = records(season);
  const key = Number(anime.id) + ":" + Number(episode);
  if (!done) delete events[key];
  else if (!events[key]) {
    const g = Array.isArray(anime.g) ? anime.g.slice(0,20) : [];
    events[key] = {season, id:Number(anime.id), day:dayKey(now), g};
  }
  return writePlus("bingo", events);
}

export function mountBingo(app, now = new Date()) {
  const page = app.querySelector(".profile-page");
  if (!page || page.querySelector(".aw-bingo")) return;
  const season = seasonKey(now), events = records(season);
  const {board, lines} = bingo(events,season);
  const section = document.createElement("section");
  section.className = "profile-overview aw-bingo";
  const quarter = ["Январь — март","Апрель — июнь","Июль — сентябрь","Октябрь — декабрь"][Math.floor(now.getMonth()/3)];
  const count = board.filter(([,ok]) => ok).length;
  section.innerHTML = '<div class="aw-bingo-intro"><span class="eyebrow">' + quarter + ' · ' + now.getFullYear() +
    '</span><h2>Сезонное бинго</h2><p>Отмечай просмотренные серии и собери пять клеток в ряд по вертикали, горизонтали или диагонали.</p>' +
    '<strong>' + count + ' из 25 клеток · Линий ' + lines + '</strong>' +
    '<progress aria-label="Заполненные клетки" max="25" value="' + count + '"></progress>' +
    '<small>Учитываются новые отметки на этом устройстве за текущий квартал. Снятая отметка убирает серию из бинго.</small></div>' +
    '<ol aria-label="Поле бинго">' + board.map(([label,ok]) =>
      '<li class="' + (ok ? "earned" : "") + '"><span aria-hidden="true">' + (ok ? "✓" : "○") +
      '</span><span>' + label + '</span><span class="aw-sr">' + (ok ? ", выполнено" : ", впереди") + '</span></li>').join("") + '</ol>';
  const anchor = page.querySelector(".profile-watchtime-section");
  if (anchor) anchor.after(section);
  else page.append(section);
}
