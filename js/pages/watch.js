import { genreLabel, statusLabel } from "../core/anime-labels.js";
import { displayTitle } from "../core/anime-language.js";
import { tr } from "../core/i18n.js";
import { titleUrl, watchUrl } from "../core/router.js";

export function renderWatchPage({ app, anime, episode, inRoom, state, escapeHtml, backdrop, episodes, episodeTotal }) {
  const d = anime;
  const n = episode;
  const total = episodeTotal(d);
  const watched = (state.watchedEpisodes?.[d.id] || []).length;
  const roomQuery = inRoom ? "&room=" + encodeURIComponent(state.room) : "";

  const roomHeader = inRoom ? `
    <div class="watch-room"><span class="live-dot"></span>
      <div>
        <b>${tr("Совместный просмотр", "Ver juntos")}</b>
        <small>${tr("Комната", "Sala")} ${escapeHtml(state.room)} · <span id="room-status">${tr("Подключение…", "Conectando…")}</span></small>
      </div>
      <button type="button" class="room-copy" data-a="room-invite-friends">${tr("Позвать друга", "Invitar a un amigo")}</button>
      <button type="button" class="room-copy" data-a="room-copy">${tr("Ссылка", "Enlace")}</button>
      <button type="button" class="room-leave" data-a="room-leave">${tr("Выйти", "Salir")}</button>
    </div>` : `<span class="watch-mode">${tr("Личный просмотр", "Visualización individual")}</span>`;

  const roomInvites = inRoom ? `
    <section class="room-invite-panel" id="room-invite-panel" hidden>
      <div class="room-invite-title">
        <div><b>${tr("Пригласить друзей", "Invitar amigos")}</b><small>${tr("Приглашение появится у друга во вкладке «Вместе».", "La invitación aparecerá en «Ver juntos».")}</small></div>
        <button type="button" data-a="room-invite-close" aria-label="${tr("Закрыть", "Cerrar")}">×</button>
      </div>
      <div id="room-invite-friend-list"><p class="social-empty">${tr("Загружаем друзей…", "Cargando amigos…")}</p></div>
    </section>` : "";

  const roomChat = inRoom ? `
    <aside class="chat party-chat">
      <div class="chat-head">
        <div><span class="live-dot"></span><div>
          <h3>${tr("Комната просмотра", "Sala de reproducción")}</h3>
          <small><span id="room-online">${tr("1 участник", "1 participante")}</span> · ${tr("чат в реальном времени", "chat en directo")}</small>
        </div></div>
        <span class="chat-online" id="room-role">${state.roomHost ? tr("Ведущий", "Anfitrión") : tr("Участник", "Participante")}</span>
      </div>
      <div id="ms"><p class="chat-empty">${tr("Подключаем участников…", "Conectando participantes…")}</p></div>
      <form id="cf">
        <input id="ci" maxlength="500" placeholder="${tr("Написать сообщение…", "Escribe un mensaje…")}" autocomplete="off">
        <button aria-label="${tr("Отправить", "Enviar")}">➤</button>
      </form>
    </aside>` : "";

  app.innerHTML = `
    <section class="watch-page">
      <div class="watch-head">
        <div>
          <a class="watch-back" href="${titleUrl(d.id)}">← ${tr("К странице аниме", "Volver al anime")}</a>
          <h1>${escapeHtml(displayTitle(d))}</h1>
          <p>${d.g.slice(0, 3).map(genreLabel).join(" · ")} <span>•</span> ${d.y || ""} <span>•</span> ${statusLabel(d.s || "Аниме")}</p>
        </div>
        ${roomHeader}
      </div>
      ${roomInvites}
      <div class="watch-layout${inRoom ? " has-chat" : ""}">
        <div class="watch-main">
          <div class="player-wrap"><div class="player stream-player" id="stream-player" style="background:${backdrop(d)}">
            <div class="stream-placeholder"><b>ANIWATCH</b><span>${tr("Подключаем источники видео…", "Conectando las fuentes de video…")}</span></div>
          </div></div>
          <div class="watch-toolbar">
            <div><b>${tr("Серия", "Episodio")} ${n}</b><span>${tr("из", "de")} ${total || "?"}</span></div>
            <div class="nv">
              ${n > 1 ? `<a class="btn ghost" href="${watchUrl(d.id, n - 1)}${roomQuery}">← ${tr("Предыдущая", "Anterior")}</a>` : ""}
              <a class="btn ghost" href="${titleUrl(d.id)}">${tr("Об аниме", "Sobre el anime")}</a>
              ${n < total ? `<a class="btn" href="${watchUrl(d.id, n + 1)}${roomQuery}">${tr("Следующая серия", "Siguiente episodio")} →</a>` : ""}
            </div>
          </div>
          <div class="watch-hint"><span>ⓘ</span><p>${tr(
            "Если нужной озвучки или серии нет, выбери другой доступный вариант воспроизведения. В некоторых встроенных плеерах синхронизация совместного просмотра и сохранение точного времени могут быть недоступны. Озвучка обычно выбирается в меню над видео.",
            "Cuando estén disponibles, puedes elegir doblaje en español o subtítulos en el menú superior. Algunos reproductores integrados no permiten sincronizar la sala ni guardar el minuto exacto."
          )}</p></div>
          <section class="watch-episodes">
            <div class="watch-section-title">
              <div><span class="eyebrow">${tr("ПРОСМОТР", "REPRODUCCIÓN")}</span><h2>${tr("Все серии", "Todos los episodios")}</h2></div>
              <span data-episode-progress="${d.id}">${watched} / ${total || "—"} ${tr("просмотрено", "vistos")}</span>
            </div>
            <div class="episode-navigator">
              <label class="episode-jump-label" for="episode-jump">${tr("Перейти к серии", "Ir al episodio")}</label>
              <div class="episode-jump-controls">
                <input id="episode-jump" data-i="${d.id}" type="number" min="1" max="${total || ""}" inputmode="numeric" placeholder="${tr("Номер серии", "Número de episodio")}">
                <button type="button" class="btn" data-a="episode-jump-go" data-i="${d.id}">${tr("Перейти", "Ir")}</button>
                <button type="button" class="btn ghost" data-a="episode-last-watched" data-i="${d.id}">${tr("Моя серия", "Mi episodio")}</button>
              </div>
            </div>
            <div class="eps">${episodes(d, n)}</div>
          </section>
        </div>
        ${roomChat}
      </div>
    </section>`;
}
