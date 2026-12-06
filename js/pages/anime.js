import {tr,isSpanish} from "../core/i18n.js";
import {displayTitle} from "../core/anime-language.js";
import {genreLabel,statusLabel} from "../core/anime-labels.js";

// Anime detail page: poster-led editorial layout with a clear watch action.
export function renderAnimePage({app,anime,state,lists,escapeHtml,background,backdrop,episodes,watchUrl}){
 const d=anime,favorite=state.fav.includes(d.id),history=state.hist[d.id],rating=state.rate[d.id]||0,watched=(state.watchedEpisodes&&state.watchedEpisodes[d.id]||[]).length;
 const count=d.e>0?tr(d.e+" эпизодов",d.e+(d.e===1?" episodio":" episodios")):tr("Количество серий уточняется","Número de episodios por confirmar");
 const status=escapeHtml(statusLabel(d.s||"Аниме"));
 const genres=(Array.isArray(d.g)?d.g:[]).filter(g=>Boolean(g)&&g!=="Аниме").map(genreLabel);
 const genreHeading=tr("Жанры","Géneros");
 const playUrl=watchUrl(d.id,history?history.ep:1);
 const name=displayTitle(d),title=escapeHtml(name),original=isSpanish()&&title===d.o?"":d.o||"";
 const watchLabel=history?tr("Продолжить, серия "+history.ep,"Continuar, episodio "+history.ep):tr("Смотреть онлайн","Ver en línea");
 const favoriteLabel=favorite?tr("♥ В избранном","♥ En favoritos"):tr("♡ В избранное","♡ Añadir a favoritos");
 const watching=tr("ПРОСМОТР","REPRODUCCIÓN");
 app.innerHTML=`<section class="title-page" data-anime-id="${d.id}">
  <div class="title-backdrop" style="background:${backdrop(d)}"></div>
  <div class="title-layout">
   <div class="title-cover"><div class="poster big" data-anime-id="${d.id}" style="background:${background(d)}">${d.img?"":`<i>${escapeHtml([...name][0]||"A")}</i>`}</div><span class="cover-caption">${tr("ANIME DETAILS","FICHA DEL ANIME")}</span></div>
   <div class="title-info">
    <div class="title-kicker"><span class="live-dot"></span> ${tr("ИНФОРМАЦИЯ ОБ АНИМЕ","FICHA DEL ANIME")} <span class="title-status-pill">${status}</span></div>
    <h1 id="tn">${title}</h1><p class="title-original">${original}</p>
    <div class="title-genres"><div class="title-genres-heading">${genreHeading}</div><div class="title-tags" aria-label="${genreHeading}">${genres.length?genres.map(g=>`<span>${escapeHtml(g)}</span>`).join(""):`<span class="genre-empty">${tr("Жанры не указаны","Sin géneros indicados")}</span>`}</div></div>
    <div class="next-episode-info" id="next-episode-info" hidden aria-live="polite"></div>
    <div class="title-metrics">
     <div><b>★ ${d.r?Number(d.r).toFixed(1):"—"}</b><small>${tr("РЕЙТИНГ","PUNTUACIÓN")}</small></div>
     <div><b>${escapeHtml(d.y||"—")}</b><small>${tr("ГОД ВЫХОДА","AÑO DE ESTRENO")}</small></div>
     <div><b id="title-count" data-id="${d.id}">${escapeHtml(count)}</b><small>${tr("ЭПИЗОДЫ","EPISODIOS")}</small></div>
     <div><b>${status}</b><small>${tr("СТАТУС","ESTADO")}</small></div>
    </div>
    <div class="title-description"><div class="title-description-heading">${tr("ОБ АНИМЕ","SINOPSIS")}</div><p id="td" class="desc-text">${tr("Описание загружается…","Cargando la sinopsis…")}</p></div>
    <div id="anime-extra-meta" class="anime-extra-meta" hidden></div>
    <div class="title-list-status"><label for="anime-list-status">${tr("Мой статус","Mi estado")}</label><select id="anime-list-status" data-id="${d.id}"><option value="">${tr("Не добавлено","Sin añadir")}</option>${lists.map(([value,label])=>`<option value="${value}"${state.watchlist[d.id]===value?" selected":""}>${escapeHtml(label)}</option>`).join("")}</select></div>
    <div class="title-actions">
     <a class="btn title-watch-primary" href="${playUrl}">▶ ${watchLabel}</a>
     <button class="btn ghost title-fav-btn${favorite?" is-favorite":""}" data-a="fav" data-i="${d.id}" aria-pressed="${favorite}">${favoriteLabel}</button>
     <button class="btn ghost" type="button" data-a="add-to-collection">${tr("＋ В коллекцию","＋ Añadir a colección")}</button>
     <button class="btn ghost" type="button" data-a="random">${tr("Ещё случайное","Otro al azar")}</button>
     <button class="btn ghost" type="button" data-a="report-anime">${tr("Сообщить об ошибке","Informar de un error")}</button>
    </div>
    <div class="title-rating"><span>${tr("Твоя оценка","Tu valoración")}</span>${[1,2,3,4,5].map(v=>`<button class="st${v<=rating?" on":""}" data-a="rate" data-i="${d.id}" data-v="${v}" aria-label="${tr("Оценить на "+v+" из 5","Valorar con "+v+" de 5")}">★</button>`).join("")}</div>
   </div>
  </div>
 </section>
 <div id="anime-extra-sections" class="anime-extra-sections"></div>
 <section class="title-episodes">
  <div class="title-section-head"><div><span class="title-kicker">${watching}</span><h2>${tr("Список серий","Lista de episodios")}</h2><p class="episode-inline-hint"><span>▶</span> ${tr("Выбери серию — просмотр откроется прямо здесь","Elige un episodio para verlo aquí mismo")}</p></div><span class="episode-count" data-episode-progress="${d.id}">${watched} / ${d.e>0?d.e:"—"} ${tr("просмотрено","vistos")}</span></div>
  <div class="episode-navigator">
   <label class="episode-jump-label" for="episode-jump">${tr("Найти серию","Buscar episodio")}</label>
   <div class="episode-jump-controls"><input id="episode-jump" type="number" min="1" max="${d.e||0}" inputmode="numeric" placeholder="${tr("Например, 770","Por ejemplo, 770")}"><button type="button" class="btn" data-a="episode-jump-go" data-i="${d.id}">${tr("Перейти","Ir al episodio")}</button><button type="button" class="btn ghost" data-a="episode-last-watched" data-i="${d.id}">${tr("Моя серия","Mi episodio")}</button></div>
   <div class="episode-range-list" id="episode-range-list"></div>
  </div>
  <div class="eps">${episodes(d,0)}</div>
 </section>
 <section class="inline-watch-section" id="inline-watch-section" hidden>
  <div class="inline-watch-head"><div><span class="title-kicker">${watching}</span><h2 id="inline-watch-title">${tr("Смотреть на этой странице","Ver en esta página")}</h2></div><a class="btn ghost" id="inline-open-full" href="${watchUrl(d.id,1)}">${tr("Открыть отдельно ↗","Abrir por separado ↗")}</a></div>
  <div class="player-wrap"><div class="player stream-player" id="inline-stream-player" style="background:${backdrop(d)}"><div class="stream-placeholder"><b>ANIWATCH</b><span>${tr("Выбери серию ниже","Elige un episodio abajo")}</span></div></div></div>
 </section>
 <div id="related-anime" class="related-loading"><section class="shelf"><div class="shelf-head"><div><h2>${tr("Связанные релизы","Títulos relacionados")}</h2><p class="shelf-sub">${tr("Продолжения, приквелы и дополнительные истории","Secuelas, precuelas e historias adicionales")}</p></div></div><p class="related-state">${tr("Загружаем связи…","Cargando títulos relacionados…")}</p></section></div>`;
}
