import { tr } from "../core/i18n.js";
import { displayTitle } from "../core/anime-language.js";
import { watchUrl } from "../core/router.js";

function personAvatar(person, escapeHtml) {
 const name = String(person?.username || tr("Пользователь", "Usuario")).trim();
 const initial = escapeHtml(name.slice(0, 1).toUpperCase() || "?");
 const url = String(person?.avatar_url || "");
 return url.startsWith("https://")
  ? '<img src="' + escapeHtml(url) + '" alt="">'
  : '<span>' + initial + '</span>';
}

export function renderTogetherPage({ app, state, animeList, escapeHtml, user, social, error }) {
 const animeName = id => {
  const anime = (animeList || []).find(item => Number(item.id) === Number(id));
  return anime ? displayTitle(anime) : tr("Аниме #", "Anime #") + id;
 };
 const requests = social?.incomingRequests || [];
 const outgoing = social?.outgoingRequests || [];
 const friends = social?.friends || [];
 const invites = social?.incomingInvites || [];
 const sentInvites = social?.outgoingInvites || [];
 const pendingTotal = requests.length + invites.length;
 const friendRows = friends.length ? friends.map(friend =>
  '<article class="social-person"><div class="social-avatar">' + personAvatar(friend, escapeHtml) + '</div><div class="social-person-info"><b>' + escapeHtml(friend.username) + ('</b><small>' + tr("Уже в друзьях", "Ya está en tus amigos") + '</small></div><button class="social-remove" type="button" data-a="friend-remove" data-id="') + escapeHtml(friend.request_id) + ('">' + tr("Удалить", "Eliminar") + '</button></article>')
 ).join("") : ('<p class="social-empty">' + tr("Пока нет друзей. Найди знакомых по нику выше.", "Aún no tienes amigos. Busca a alguien por su nombre de usuario.") + '</p>');
 const requestRows = requests.length ? requests.map(row =>
  '<article class="social-person"><div class="social-avatar">' + personAvatar(row.person, escapeHtml) + '</div><div class="social-person-info"><b>' + escapeHtml(row.person.username) + ('</b><small>' + tr("Хочет добавить тебя в друзья", "Quiere añadirte a sus amigos") + '</small></div><div class="social-actions"><button class="btn" type="button" data-a="friend-accept" data-id="') + escapeHtml(row.id) + ('">' + tr("Принять", "Aceptar") + '</button><button class="social-remove" type="button" data-a="friend-decline" data-id="') + escapeHtml(row.id) + ('">' + tr("Отклонить", "Rechazar") + '</button></div></article>')
 ).join("") : ('<p class="social-empty">' + tr("Новых заявок нет.", "No hay solicitudes nuevas.") + '</p>');
 const outgoingRows = outgoing.length ? ('<div class="social-sublist"><b>' + tr("Ожидают ответа", "Pendientes de respuesta") + '</b>') + outgoing.map(row =>
  '<div class="social-outgoing"><span>' + escapeHtml(row.person.username) + ('</span><small>' + tr("Заявка отправлена", "Solicitud enviada") + '</small><button type="button" data-a="friend-remove" data-id="') + escapeHtml(row.id) + ('">' + tr("Отменить", "Cancelar") + '</button></div>')
 ).join("") + '</div>' : "";
 const inviteRows = invites.length ? invites.map(invite =>
  '<article class="social-person social-invite"><div class="social-avatar">' + personAvatar(invite.person, escapeHtml) + '</div><div class="social-person-info"><b>' + escapeHtml(invite.person.username) + ('</b><small>' + tr("Приглашает смотреть «", "Te invita a ver «")) + escapeHtml(animeName(invite.anime_id)) + (tr("», серия", "», episodio") + ' ') + Number(invite.episode || 1) + '</small></div><div class="social-actions"><button class="btn" type="button" data-a="invite-accept" data-id="' + escapeHtml(invite.id) + '" data-room="' + escapeHtml(invite.room_code) + '" data-anime="' + Number(invite.anime_id) + '" data-episode="' + Number(invite.episode || 1) + ('">' + tr("Присоединиться", "Unirse") + '</button><button class="social-remove" type="button" data-a="invite-decline" data-id="') + escapeHtml(invite.id) + ('">' + tr("Отклонить", "Rechazar") + '</button></div></article>')
 ).join("") : ('<p class="social-empty">' + tr("Пока никто не приглашал тебя смотреть вместе.", "Aún no tienes invitaciones para ver anime en grupo.") + '</p>');
 const sentInviteRows = sentInvites.length ? ('<div class="social-sublist"><b>' + tr("Отправленные приглашения", "Invitaciones enviadas") + '</b>') + sentInvites.map(invite =>
  '<div class="social-outgoing"><span>' + escapeHtml(invite.person.username) + ('</span><small>' + tr("Комната", "Sala") + ' ') + escapeHtml(invite.room_code) + (' ' + tr("· ожидает ответа", "· pendiente de respuesta") + '</small></div>')
 ).join("") + '</div>' : "";
 app.innerHTML =
  ('<section class="together-hero"><div class="eyebrow"><span class="live-dot"></span> ' + tr("ANIWATCH COMMUNITY", "COMUNIDAD ANIWATCH") + '</div><h1>' + tr("Твои", "Tus") + ' <span>' + tr("друзья", "amigos") + '</span></h1><p>' + tr("Находи знакомых по нику, принимай заявки и собирай компанию для совместного просмотра. Все связи и приглашения хранятся в аккаунте.", "Busca a tus amigos por su nombre de usuario, acepta solicitudes y queda para ver anime en grupo. Tus amigos e invitaciones se guardan en tu cuenta.") + '</p><div class="together-steps"><span>' + tr("01 · Найди пользователя", "01 · Busca a alguien") + '</span><span>' + tr("02 · Добавь в друзья", "02 · Añade a tus amigos") + '</span><span>' + tr("03 · Смотри вместе", "03 · Vean anime juntos") + '</span></div></section>') +
  ('<section class="social-hub"><div class="social-heading"><div><span class="eyebrow">' + tr("ТВОЁ СООБЩЕСТВО", "TU COMUNIDAD") + '</span><h2>' + tr("Друзья", "Amigos") + '</h2><p>' + tr("Твои контакты на AniWatch.", "Tus contactos en AniWatch.") + '</p></div><button class="social-refresh" type="button" data-a="social-reload" aria-label="' + tr("Обновить список друзей", "Actualizar lista de amigos") + '">' + tr("↻ Обновить", "↻ Actualizar") + '</button></div>') +
  (user ?
   ('<section class="social-card social-friends"><div class="social-card-title"><h3>' + tr("Мои друзья", "Mis amigos") + '</h3><span>') + friends.length + '</span></div><div class="social-list">' + friendRows + '</div></section>' +
   ('<section class="social-search panel"><form id="friend-search-form"><div><label for="friend-search">' + tr("Найти пользователя", "Buscar usuario") + '</label><small>' + tr("Введи часть его ника — почта не показывается.", "Escribe parte del nombre de usuario. Los correos son privados.") + '</small></div><div class="social-search-controls"><input id="friend-search" maxlength="32" placeholder="' + tr("Например, animefan", "Por ejemplo, animefan") + '" autocomplete="off" required><button class="btn" type="submit">' + tr("Найти", "Buscar") + '</button></div></form><div id="friend-search-results" aria-live="polite"></div></section>') +
   ('<div class="social-columns"><section class="social-card"><div class="social-card-title"><h3>' + tr("Заявки в друзья", "Solicitudes de amistad") + '</h3><span>') + requests.length + '</span></div><div class="social-list">' + requestRows + '</div>' + outgoingRows + '</section></div>' +
   ('<section class="social-card social-invites"><div class="social-card-title"><h3>' + tr("Совместный просмотр", "Ver en grupo") + '</h3><span>') + invites.length + '</span></div><div class="social-list">' + inviteRows + '</div>' + sentInviteRows + '</section>'
   : ('<div class="social-login panel"><h3>' + tr("Войди, чтобы завести друзей", "Inicia sesión para añadir amigos") + '</h3><p>' + tr("Друзья, заявки и приглашения будут синхронизироваться между устройствами.", "Tus amigos, solicitudes e invitaciones se sincronizarán entre dispositivos.") + '</p><button class="btn" type="button" data-a="profile-entry">' + tr("Войти или зарегистрироваться", "Iniciar sesión o registrarse") + '</button></div>')) +
  (error ? '<p class="social-error">' + escapeHtml(error) + '</p>' : '') +
  '</section>' +
  ('<section class="together-grid"><div class="panel together-panel"><span class="eyebrow">' + tr("НОВАЯ КОМНАТА", "NUEVA SALA") + '</span><h2>' + tr("Стань ведущим", "Sé el anfitrión") + '</h2><p>' + tr("Создай комнату, затем выбери аниме на главной странице или в каталоге. Друзья смогут присоединиться по приглашению.", "Crea una sala y elige un anime en la página de inicio o en el catálogo. Tus amigos podrán entrar con una invitación.") + '</p><button class="btn" type="button" data-a="room">' + tr("Создать комнату и выбрать аниме", "Crear sala y elegir anime") + '</button></div>') +
  ('<div class="panel together-panel"><span class="eyebrow">' + tr("УЖЕ ЕСТЬ КОД?", "¿YA TIENES UN CÓDIGO?") + '</span><h2>' + tr("Присоединиться", "Unirse") + '</h2><p>' + tr("Введи код активной комнаты. Ведущий должен уже находиться на странице просмотра — тогда AniWatch получит от него аниме и текущую серию.", "Introduce el código de una sala activa. El anfitrión debe estar en la página del reproductor para que AniWatch reciba el anime y el episodio actual.") + '</p><form id="jf"><label for="jc">' + tr("Код комнаты", "Código de sala") + '</label><input id="jc" placeholder="' + tr("Например, 8K4M2P9Q", "Por ejemplo, 8K4M2P9Q") + '" maxlength="12" autocomplete="off" required><button class="btn ghost" type="submit">' + tr("Войти в комнату", "Entrar en la sala") + '</button></form></div></section>');
}
