import { tr, getLanguage, isSpanish } from "../core/i18n.js";
import { displayTitle } from "../core/anime-language.js";
import { genreLabel } from "../core/anime-labels.js";
// Presentational pages for the user's saved collection and local profile.
function savedAnime(state,mediaMap,id){
 return mediaMap?.[id]||state?.shikiAnime?.[id]||null;
}
function savedTitle(anime,id){
 return anime?displayTitle(anime):tr("Аниме #", "Anime #")+id;
}
function normalizedWatchlist(state){
 const raw=state?.watchlist||{},out={};
 const aliases={watching:"watching",planned:"planned",planning:"planned",completed:"completed",complete:"completed",dropped:"dropped"};
 if(Array.isArray(raw)){
  raw.forEach(item=>{
   if(!item||typeof item!=="object")return;
   const id=Number(item.id??item.anime_id??item.animeId);
   const status=aliases[String(item.status??item.listStatus??"").toLowerCase()];
   if(Number.isSafeInteger(id)&&id>0&&status)out[id]=status;
  });
  return out;
 }
 if(!raw||typeof raw!=="object")return out;
 Object.entries(raw).forEach(([key,value])=>{
  const id=Number(key),status=aliases[String(typeof value==="string"?value:(value?.status??value?.listStatus??"")).toLowerCase()];
  if(Number.isSafeInteger(id)&&id>0&&status)out[id]=status;
 });
 return out;
}
function animeCards(ids,state,mediaMap,card){
 return ids.map(id=>savedAnime(state,mediaMap,id)).filter(Boolean).map(card).join("");
}
export function renderFavorites({app,state,mediaMap,card}){
 const ids=[...new Set((state.fav||[]).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))]
  .filter(id=>savedAnime(state,mediaMap,id))
  .sort((a,b)=>savedTitle(savedAnime(state,mediaMap,a),a).localeCompare(savedTitle(savedAnime(state,mediaMap,b),b),getLanguage()));
 const content=animeCards(ids,state,mediaMap,card);
 app.innerHTML=('<section class="personal-list-page"><div class="list-heading"><div><div class="eyebrow">' + tr("ТВОЯ КОЛЛЕКЦИЯ", "TU COLECCIÓN") + '</div><h1>' + tr("Избранное", "Favoritos") + '</h1><p>' + tr("Аниме, к которым хочется вернуться.", "Animes que quieres volver a ver.") + '</p></div><b>')+ids.length+'</b></div><div class="list-results">'+(content?'<div class="list-card-grid">'+content+'</div>':('<p class="empty">' + tr("В избранном пока пусто. Добавь аниме с помощью кнопки ♡ на странице тайтла.", "Aún no tienes favoritos. Usa el botón ♡ en la página de un anime para añadirlo.") + '</p>'))+'</div></section>';
}
export function renderMyList({app,state,mediaMap,filters,lists,card}){
 const key=filters.listStatus||"all",watchlist=normalizedWatchlist(state),favorites=[...new Set((state.fav||[]).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))];
 const isFavorites=key==="favorites";
 const ids=(isFavorites?favorites:Object.keys(watchlist).filter(id=>key==="all"||watchlist[id]===key).map(Number))
  .sort((a,b)=>savedTitle(savedAnime(state,mediaMap,a),a).localeCompare(savedTitle(savedAnime(state,mediaMap,b),b),getLanguage()));
 const animeForId=id=>savedAnime(state,mediaMap,id)||{id,n:tr("Аниме #", "Anime #")+id,o:"",g:["Аниме"],y:0,r:0,e:0,s:"",d:tr("Метаданные тайтла временно недоступны. Запись сохранена в аккаунте.", "La información de este anime no está disponible por ahora. La entrada sigue guardada en tu cuenta."),c:["#334155","#0f172a"],img:""};
 const tabs=[["all",tr("Все", "Todos")],...lists],counts={all:Object.keys(watchlist).length};
 lists.forEach(([status])=>{counts[status]=Object.values(watchlist).filter(value=>value===status).length});
 const content=ids.map(id=>card(animeForId(id))).join("");
 const tabButton=(value,label,count,active)=>'<button type="button" data-a="list-filter" data-v="'+value+'" class="'+(active?"on":"")+'" aria-pressed="'+active+'">'+label+(count!==undefined?'<span>'+count+'</span>':"")+'</button>';
 app.innerHTML=('<section class="personal-list-page"><div class="list-heading"><div><div class="eyebrow">' + tr("ТВОЯ КОЛЛЕКЦИЯ", "TU COLECCIÓN") + '</div><h1>' + tr("Мои списки", "Mis listas") + '</h1><p>' + tr("Управляй просмотренным и тем, что собираешься посмотреть.", "Organiza lo que ya viste y lo que quieres ver.") + '</p></div><b>')+ids.length+'</b></div>'+
 ('<div class="collection-switch" role="group" aria-label="' + tr("Раздел коллекции", "Sección de la colección") + '">')+tabButton("all",tr("Мои списки", "Mis listas"),counts.all,!isFavorites)+tabButton("favorites",tr("♥ Избранное", "♥ Favoritos"),favorites.length,isFavorites)+'</div>'+
 (isFavorites?"":('<div class="list-chips" role="group" aria-label="' + tr("Фильтр по статусу", "Filtrar por estado") + '">')+tabs.map(([value,label])=>tabButton(value,label,value==="all"?counts.all:counts[value],key===value)).join("")+'</div>')+
 '<div class="list-results">'+(content?'<div class="list-card-grid">'+content+'</div>':'<div class="list-empty-state"><span class="list-empty-icon">'+(isFavorites?"♡":"▤")+'</span><b>'+(isFavorites?tr("Пока нет избранного", "Aún no tienes favoritos"):tr("Здесь пока пусто", "Esta lista está vacía"))+'</b><p>'+(isFavorites?tr("Добавляй понравившиеся тайтлы в избранное — они появятся здесь.", "Los animes que añadas a favoritos aparecerán aquí."):tr("Открой страницу аниме и выбери статус, чтобы добавить его в этот список.", "Abre la página de un anime y elige un estado para añadirlo a la lista."))+('</p><a class="btn ghost" href="catalog.html">' + tr("Перейти в каталог", "Ir al catálogo") + '</a></div>'))+'</div></section>';
}

export function renderProfile({app,state,escapeHtml,user,mediaMap={},watchStats=null,watchStatsError=""}){
 const watchlist=normalizedWatchlist(state),counts={watching:0,planned:0,completed:0,dropped:0};
 Object.values(watchlist).forEach(status=>{if(Object.prototype.hasOwnProperty.call(counts,status))counts[status]++});
 const rated=Object.values(state.rate||{}).map(Number).filter(value=>Number.isFinite(value)&&value>0);
 const average=rated.length?(rated.reduce((sum,value)=>sum+value,0)/rated.length).toFixed(1):"—";
 const total=Object.keys(watchlist).length,started=Object.keys(state.hist||{}).length,fav=(state.fav||[]).length;
 const watchedEpisodes=Object.values(state.watchedEpisodes||{}).reduce((sum,list)=>sum+(Array.isArray(list)?new Set(list.map(Number).filter(n=>n>0)).size:0),0);
 const progress=total?Math.round(counts.completed/total*100):0;
 const storedName=String(state.name||"").trim().slice(0,20);
 const name=!storedName||(!user&&isSpanish()&&storedName==="Гость")?tr("Гость","Invitado"):storedName;
 const bio=String(state.bio||"").slice(0,280);
 const avatar=typeof state.avatar==="string"&&(/^(https:\/\/|data:image\/)/i).test(state.avatar)
  ?'<img class="profile-avatar-image" src="'+escapeHtml(state.avatar)+'" alt="">':escapeHtml(name.slice(0,1).toUpperCase()||"A");
 const banner=typeof state.banner==="string"&&(/^(https:\/\/|data:image\/)/i).test(state.banner)?' style="background-image:linear-gradient(90deg,rgba(10,11,20,.82),rgba(10,11,20,.25)),url(&quot;'+escapeHtml(state.banner)+'&quot;)"':"";
 const account=user
  ?('<div class="profile-account-inline"><span class="profile-online-dot"></span><span>' + tr("Аккаунт синхронизирован", "Cuenta sincronizada") + '</span><button type="button" class="profile-logout" data-a="auth-logout">' + tr("Выйти", "Cerrar sesión") + '</button></div>')
  :('<div class="profile-account-inline is-guest"><span class="profile-online-dot"></span><span>' + tr("Гостевой профиль · данные на этом устройстве", "Perfil de invitado · datos guardados en este dispositivo") + '</span><button type="button" class="profile-login" data-a="profile-entry">' + tr("Войти в аккаунт", "Iniciar sesión") + '</button></div>');
 const ids=[...new Set([...(state.fav||[]).map(Number),...Object.keys(watchlist).map(Number),...Object.keys(state.hist||{}).map(Number)])];
 const genreCounts={};
 ids.forEach(id=>{const anime=mediaMap[id]||state.shikiAnime?.[id];(anime?.g||[]).filter(genre=>String(genre).trim().toLowerCase()!=="аниме").forEach(genre=>{genreCounts[genre]=(genreCounts[genre]||0)+1})});
 const topGenres=Object.entries(genreCounts).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const achievementData=[
  {icon:"▤",title:tr("Коллекционер", "Coleccionista"),description:tr("Добавь 10 аниме в свои списки", "Añade 10 animes a tus listas"),value:total,target:10},
  {icon:"✓",title:tr("До финала", "Hasta el final"),description:tr("Заверши просмотр 10 тайтлов", "Termina de ver 10 animes"),value:counts.completed,target:10},
  {icon:"▶",title:tr("Марафонец", "Maratonista"),description:tr("Отметь 100 просмотренных серий", "Marca 100 episodios como vistos"),value:watchedEpisodes,target:100},
  {icon:"★",title:tr("Кинокритик", "Crítico"),description:tr("Поставь оценки 10 аниме", "Valora 10 animes"),value:rated.length,target:10},
  {icon:"♥",title:tr("Фанат", "Fan"),description:tr("Добавь 10 тайтлов в избранное", "Añade 10 animes a favoritos"),value:fav,target:10},
  {icon:"⌁",title:tr("На волне", "En racha"),description:tr("Смотри 5 аниме одновременно", "Mira 5 animes a la vez"),value:counts.watching,target:5}
 ];
 const achievementHtml=achievementData.map(item=>{
  const value=Math.max(0,Number(item.value)||0),target=item.target,unlocked=value>=target,percent=Math.min(100,Math.round(value/target*100));
  return '<article class="profile-achievement-card '+(unlocked?'is-unlocked':'is-locked')+'"><div class="profile-achievement-icon">'+item.icon+'</div><div class="profile-achievement-copy"><b>'+item.title+'</b><span>'+item.description+'</span><div class="profile-achievement-progress"><i style="width:'+percent+'%"></i></div><small>'+Math.min(value,target)+' / '+target+'</small></div><span class="profile-achievement-state">'+(unlocked?tr("Получено", "Conseguido"):tr("В процессе", "En curso"))+'</span></article>';
 }).join("");


 const watch=watchStats||{totalSeconds:0,byAnimeSeconds:{},byDaySeconds:{}};
 const watchDays=watch.byDaySeconds||{},watchAnime=watch.byAnimeSeconds||{};
 const totalWatchSeconds=Math.max(0,Number(watch.totalSeconds)||0);
 const formatWatchDuration=value=>{const seconds=Math.max(0,Math.floor(Number(value)||0)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60);return hours?hours+(" " + tr("ч", "h") + " ")+minutes+(" " + tr("мин", "min")):minutes+(" " + tr("мин", "min"))};
 const dayKey=date=>date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
 const today=new Date(),weeklyDays=Array.from({length:7},(_,index)=>{const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()-6+index),key=dayKey(date);return {key,label:new Intl.DateTimeFormat(getLanguage(),{weekday:"short"}).format(date).replace(".",""),seconds:Math.max(0,Number(watchDays[key])||0)}});
 const monthItems=Array.from({length:6},(_,index)=>{const date=new Date(today.getFullYear(),today.getMonth()-5+index,1),prefix=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0"),seconds=Object.entries(watchDays).reduce((sum,[key,value])=>sum+(key.startsWith(prefix)?Math.max(0,Number(value)||0):0),0);return {label:new Intl.DateTimeFormat(getLanguage(),{month:"short"}).format(date).replace(".",""),seconds}});
 const weekSeconds=weeklyDays.reduce((sum,item)=>sum+item.seconds,0),monthSeconds=Object.entries(watchDays).reduce((sum,[key,value])=>{const date=new Date(key+"T12:00:00");return sum+(Number.isFinite(date.getTime())&&today-date<=30*864e5&&today>=date?Math.max(0,Number(value)||0):0)},0);
 const activeWatchDays=Object.values(watchDays).filter(value=>Number(value)>0).length;
 const weeklyMax=Math.max(1,...weeklyDays.map(item=>item.seconds)),monthlyMax=Math.max(1,...monthItems.map(item=>item.seconds));
 const weeklyBars=weeklyDays.map(item=>'<div class="profile-watchtime-bar-item" title="'+item.label+': '+formatWatchDuration(item.seconds)+'"><div class="profile-watchtime-bar-track"><i style="height:'+(item.seconds?Math.max(4,Math.round(item.seconds/weeklyMax*100)):0)+'%"></i></div><small>'+item.label+'</small></div>').join("");
 const monthlyBars=monthItems.map(item=>'<div class="profile-watchtime-bar-item" title="'+item.label+': '+formatWatchDuration(item.seconds)+'"><div class="profile-watchtime-bar-track"><i style="height:'+(item.seconds?Math.max(4,Math.round(item.seconds/monthlyMax*100)):0)+'%"></i></div><small>'+item.label+'</small></div>').join("");
 const topWatchHtml=Object.entries(watchAnime).filter(([id,value])=>Number(value)>0).sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,5).map(([id,value])=>{const anime=mediaMap[id]||state.shikiAnime?.[id];return '<div class="profile-watchtime-top-item"><span>'+escapeHtml(savedTitle(anime,id))+'</span><b>'+formatWatchDuration(value)+'</b></div>'}).join("");
 const watchTimeHtml=('<section class="profile-overview profile-watchtime-section"><div class="profile-block-title"><div><span class="eyebrow">' + tr("АНАЛИТИКА ПРОСМОТРА", "ESTADÍSTICAS DE REPRODUCCIÓN") + '</span><h2>' + tr("Время просмотра", "Tiempo de reproducción") + '</h2></div><span>' + tr("Учёт с даты обновления", "Registrado desde la actualización") + '</span></div><div class="profile-watchtime-metrics"><article><small>' + tr("Всего", "Total") + '</small><b>')+formatWatchDuration(totalWatchSeconds)+('</b></article><article><small>' + tr("За 7 дней", "Últimos 7 días") + '</small><b>')+formatWatchDuration(weekSeconds)+('</b></article><article><small>' + tr("За 30 дней", "Últimos 30 días") + '</small><b>')+formatWatchDuration(monthSeconds)+('</b></article></div><div class="profile-watchtime-charts"><div class="profile-watchtime-chart"><div class="profile-watchtime-chart-title"><b>' + tr("По дням", "Por día") + '</b><small>' + tr("Последние 7 дней", "Últimos 7 días") + '</small></div><div class="profile-watchtime-bars">')+weeklyBars+('</div></div><div class="profile-watchtime-chart"><div class="profile-watchtime-chart-title"><b>' + tr("По месяцам", "Por mes") + '</b><small>' + tr("Последние 6 месяцев", "Últimos 6 meses") + '</small></div><div class="profile-watchtime-bars">')+monthlyBars+('</div></div></div><div class="profile-watchtime-footer"><span>' + tr("Активных дней:", "Días activos:") + ' <b>')+activeWatchDays+('</b></span><span>' + tr("Серий отмечено:", "Episodios marcados:") + ' <b>')+watchedEpisodes+('</b></span></div><div class="profile-watchtime-top"><b>' + tr("Больше всего времени", "Lo que más has visto") + '</b>')+(topWatchHtml||('<p class="profile-hint">' + tr("Пока нет накопленного времени просмотра.", "Aún no hay tiempo de reproducción registrado.") + '</p>'))+'</div>'+(watchStatsError?'<p class="profile-watchtime-warning">'+escapeHtml(watchStatsError)+'</p>':'')+('<p class="profile-watchtime-note">' + tr("Учитывается только реальное воспроизведение. Паузы и перемотки не засчитываются; старые просмотры не пересчитываются.", "Solo se cuenta el tiempo de reproducción. Las pausas y los saltos quedan fuera del cálculo. El historial anterior conserva sus valores.") + '</p></section>');

 const recent=Object.entries(state.hist||{}).filter(([id,item])=>item&&Number(item.at)>0).sort((a,b)=>Number(b[1].at)-Number(a[1].at)).slice(0,5);
 const recentHtml=recent.length?recent.map(([id,item])=>{const anime=mediaMap[id]||state.shikiAnime?.[id];return '<div class="profile-recent-item"><span><b>'+escapeHtml(savedTitle(anime,id))+('</b><small>' + tr("Серия", "Episodio") + ' ')+Math.max(1,Number(item.ep)||1)+'</small></span><time>'+new Intl.DateTimeFormat(getLanguage(),{day:"numeric",month:"short"}).format(new Date(Number(item.at)))+'</time></div>'}).join(""):('<p class="profile-hint">' + tr("История просмотра пока пуста.", "Aún no tienes historial de reproducción.") + '</p>');
 const favoriteIds=(state.fav||[]).map(Number).slice(0,5);
 const favoriteHtml=favoriteIds.length?favoriteIds.map(id=>{const anime=mediaMap[id]||state.shikiAnime?.[id];return '<a class="profile-favorite-card" href="anime.html?id='+encodeURIComponent(id)+'">'+(anime?.img?'<img src="'+escapeHtml(anime.img)+'" alt="" loading="lazy">':'<span class="profile-favorite-placeholder">AW</span>')+'<b>'+escapeHtml(savedTitle(anime,id))+'</b></a>'}).join(""):('<p class="profile-hint">' + tr("Добавь тайтлы в избранное — они появятся здесь.", "Los animes que añadas a favoritos aparecerán aquí.") + '</p>');
 app.innerHTML=
 '<section class="profile-page">'+
  '<header class="profile-top-card">'+
   '<div class="profile-banner'+(state.banner?' has-image':'')+'"'+banner+('><span class="profile-banner-label">' + tr("ANIWATCH PROFILE", "PERFIL ANIWATCH") + '</span><button class="profile-banner-edit" type="button" data-a="profile-banner" aria-label="' + tr("Изменить баннер", "Cambiar portada") + '">' + tr("Изменить обложку", "Cambiar portada") + '</button></div>')+
   '<input id="profile-banner-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>'+
   '<div class="profile-top-main">'+
    ('<button class="profile-avatar profile-avatar-edit" type="button" data-a="profile-avatar" aria-label="' + tr("Изменить фото", "Cambiar foto") + '">')+avatar+'<span class="profile-avatar-camera">✎</span></button>'+
    '<input id="profile-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>'+
    ('<div class="profile-top-identity"><span class="eyebrow">' + tr("ЛИЧНЫЙ ПРОФИЛЬ", "PERFIL PERSONAL") + '</span><h1>')+escapeHtml(name)+'</h1><p>'+(bio?escapeHtml(bio):tr("Расскажи немного о себе и своём аниме-вкусе", "Cuéntanos un poco sobre ti y tus gustos"))+'</p></div>'+
   '</div>'+account+
  '</header>'+

  ('<section class="profile-edit-card"><div class="profile-block-title"><div><span class="eyebrow">' + tr("НАСТРОЙКИ", "CONFIGURACIÓN") + '</span><h2>' + tr("Оформление профиля", "Personalización del perfil") + '</h2></div><span>' + tr("Изменения сохраняются в аккаунте", "Los cambios se guardan en tu cuenta") + '</span></div>')+
   ('<form id="profile-form" class="profile-edit-form"><label>' + tr("О себе", "Sobre mí") + ' <small>' + tr("До 280 символов", "Hasta 280 caracteres") + '</small><textarea name="bio" maxlength="280" rows="3" placeholder="' + tr("Какие жанры любишь? Что сейчас смотришь?", "¿Qué géneros te gustan? ¿Qué estás viendo?") + '">')+escapeHtml(bio)+('</textarea></label><button class="btn" type="submit">' + tr("Сохранить описание", "Guardar descripción") + '</button></form>')+
   (!user?('<p class="profile-hint">' + tr("Гостевой профиль хранится только на этом устройстве. Войди, чтобы синхронизировать оформление.", "El perfil de invitado se guarda en este dispositivo. Inicia sesión para sincronizarlo.") + '</p>'):'')+
   (user?('<form id="profile-privacy-form" class="profile-privacy-form"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ПРИВАТНОСТЬ", "PRIVACIDAD") + '</span><h2>' + tr("Кто видит профиль", "Quién puede ver el perfil") + '</h2></div></div><label>' + tr("Видимость профиля", "Visibilidad del perfil") + '<select name="profile_visibility"><option value="public" ')+(state.profileVisibility==="public"?"selected":"")+('>' + tr("Все пользователи", "Todos los usuarios") + '</option><option value="friends" ')+((state.profileVisibility||"friends")==="friends"?"selected":"")+('>' + tr("Только друзья", "Solo amigos") + '</option><option value="private" ')+(state.profileVisibility==="private"?"selected":"")+('>' + tr("Только я", "Solo yo") + '</option></select><small>' + tr("Ник и аватар остаются доступны в поиске друзей; настройки скрывают содержимое профиля.", "Tu nombre de usuario y tu avatar siguen visibles en la búsqueda de amigos. Estos ajustes ocultan el contenido del perfil.") + '</small></label><label class="profile-privacy-check"><input type="checkbox" name="show_stats" ')+(state.showStats!==false?"checked":"")+('> ' + tr("Показывать статистику просмотра", "Mostrar estadísticas de reproducción") + '</label><label class="profile-privacy-check"><input type="checkbox" name="show_favorites" ')+(state.showFavorites!==false?"checked":"")+('> ' + tr("Показывать избранные аниме", "Mostrar animes favoritos") + '</label><button class="btn ghost" type="submit">' + tr("Сохранить приватность", "Guardar privacidad") + '</button><button class="profile-share-button" type="button" data-a="profile-share">' + tr("Скопировать ссылку на профиль", "Copiar enlace del perfil") + '</button></form>'):'')+
  '</section>'+
  ('<section class="profile-edit-card profile-playback-card"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ПРОСМОТР", "REPRODUCCIÓN") + '</span><h2>' + tr("Настройки просмотра", "Ajustes de reproducción") + '</h2></div></div><form id="playback-settings-form" class="profile-playback-form"><label class="profile-privacy-check"><input type="checkbox" name="auto_next_episode" ')+(state.autoNextEpisode!==false?"checked":"")+('> ' + tr("Автоматически включать следующую серию", "Reproducir el siguiente episodio automáticamente") + '</label><small>' + tr("После окончания текущей серии AniWatch откроет следующую доступную. Можно отключить в любой момент.", "Cuando termine el episodio actual, AniWatch abrirá el siguiente disponible. Puedes desactivar esta opción en cualquier momento.") + '</small><button class="btn ghost" type="submit">' + tr("Сохранить настройки", "Guardar ajustes") + '</button></form></section>')+
  ('<section class="profile-edit-card profile-import-card"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ПЕРЕНОС ДАННЫХ", "TRANSFERENCIA DE DATOS") + '</span><h2>' + tr("Импорт библиотеки", "Importar biblioteca") + '</h2></div><span>Shikimori · AniList</span></div>')+
   '<form id="library-import-form" class="profile-import-form">'+
    ('<label>' + tr("Сервис", "Servicio") + '<select name="source"><option value="shikimori">Shikimori</option><option value="anilist">AniList</option></select></label>')+
    ('<label>' + tr("Ник или ссылка на профиль", "Nombre de usuario o enlace al perfil") + '<input name="username" maxlength="200" required autocomplete="off" placeholder="' + tr("например, animefan", "Por ejemplo, animefan") + '"></label>')+
    ('<button class="btn" type="submit">' + tr("Импортировать", "Importar") + '</button>')+
    ('<label class="profile-privacy-check profile-import-check"><input type="checkbox" name="update_existing"> ' + tr("Обновлять статусы и оценки уже добавленных тайтлов", "Actualizar los estados y las valoraciones de los animes que ya están en tus listas") + '</label>')+
   '</form>'+
   ('<p id="library-import-status" class="profile-import-status" role="status" aria-live="polite">' + tr("Импортируются только публичные списки. Оценки переводятся в 5-звёздочную шкалу приблизительно, прогресс серий объединяется с локальными отметками.", "Solo se importan listas públicas. Las valoraciones se convierten aproximadamente a una escala de cinco estrellas y el progreso se combina con el de este dispositivo.") + '</p>')+
  '</section>'+
  ('<div class="profile-recap-action"><button type="button" class="btn ghost" data-a="profile-recap">' + tr("Скачать карточку итогов", "Descargar tarjeta de resumen") + '</button><small>' + tr("Изображение создаётся на устройстве, ничего не публикуется автоматически.", "La imagen se genera en tu dispositivo y solo se comparte si tú decides publicarla.") + '</small></div>')+
  watchTimeHtml+
  ('<section class="profile-overview"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ТВОЯ АКТИВНОСТЬ", "TU ACTIVIDAD") + '</span><h2>' + tr("Статистика", "Estadísticas") + '</h2></div><span>')+total+(' ' + tr("в списках", "en listas") + '</span></div>')+
   '<div class="profile-metric-grid profile-metric-grid-expanded">'+
    '<article><b>'+total+('</b><span>' + tr("В коллекции", "En la colección") + '</span></article><article><b>')+counts.watching+('</b><span>' + tr("Смотрю", "En curso") + '</span></article><article><b>')+counts.completed+('</b><span>' + tr("Завершено", "Completados") + '</span></article><article><b>')+fav+('</b><span>' + tr("Избранное", "Favoritos") + '</span></article><article><b>')+started+('</b><span>' + tr("Начато", "Iniciados") + '</span></article><article><b>')+watchedEpisodes+('</b><span>' + tr("Отмечено серий", "Episodios marcados") + '</span></article>')+
   '</div>'+
   ('<div class="profile-stat-secondary"><div><span>' + tr("Средняя оценка", "Valoración media") + '</span><b>★ ')+average+'</b><small>'+rated.length+(' ' + tr("оценок", "valoraciones") + '</small></div><div><span>' + tr("Завершение списков", "Progreso de las listas") + '</span><b>')+progress+'%</b><small>'+counts.completed+(' ' + tr("из", "de") + ' ')+total+(' ' + tr("тайтлов", "animes") + '</small></div></div>')+
   ('<div class="profile-progress"><div><div><b>' + tr("Завершение коллекции", "Progreso de la colección") + '</b><small>')+counts.completed+(' ' + tr("из", "de") + ' ')+total+(' ' + tr("тайтлов", "animes") + '</small></div><strong>')+progress+'%</strong></div><div class="profile-progress-track"><i style="width:'+progress+'%"></i></div></div>'+
  '</section>'+
  ('<section class="profile-achievements-section"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ТВОИ РЕЗУЛЬТАТЫ", "TUS LOGROS") + '</span><h2>' + tr("Достижения", "Logros") + '</h2></div><span>' + tr("Открывается автоматически", "Se desbloquean automáticamente") + '</span></div><div class="profile-achievement-grid-modern">')+achievementHtml+'</div></section>'+
  ('<section class="profile-status-block profile-favorites-block"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ТВОЙ ВКУС", "TUS GUSTOS") + '</span><h2>' + tr("Любимые аниме", "Animes favoritos") + '</h2></div><a href="favorites.html">' + tr("Все избранное ↗", "Ver favoritos ↗") + '</a></div><div class="profile-favorite-grid">')+favoriteHtml+'</div></section>'+
  ('<div class="profile-insights-grid"><section class="profile-status-block"><div class="profile-block-title"><div><span class="eyebrow">' + tr("РАСПРЕДЕЛЕНИЕ", "POR ESTADO") + '</span><h2>' + tr("Мои списки", "Mis listas") + '</h2></div><a href="lists.html">' + tr("Открыть списки ↗", "Abrir listas ↗") + '</a></div><div class="profile-status-list"><div><span class="status-mark watching"></span><span>' + tr("Смотрю", "En curso") + '</span><b>')+counts.watching+('</b></div><div><span class="status-mark planned"></span><span>' + tr("В планах", "Pendientes") + '</span><b>')+counts.planned+('</b></div><div><span class="status-mark completed"></span><span>' + tr("Просмотрено", "Completados") + '</span><b>')+counts.completed+('</b></div><div><span class="status-mark dropped"></span><span>' + tr("Брошено", "Abandonados") + '</span><b>')+counts.dropped+('</b></div></div></section><section class="profile-status-block"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ТВОИ ПРЕДПОЧТЕНИЯ", "TUS PREFERENCIAS") + '</span><h2>' + tr("Любимые жанры", "Géneros favoritos") + '</h2></div></div>')+(topGenres.length?'<div class="profile-genre-list">'+topGenres.map(([name,count])=>'<div><span>'+escapeHtml(genreLabel(name))+'</span><b>'+count+'</b></div>').join("")+'</div>':('<p class="profile-hint">' + tr("Добавляй аниме в списки, чтобы здесь появились жанры.", "Añade animes a tus listas para ver aquí tus géneros favoritos.") + '</p>'))+'</section></div>'+
   ('<section class="profile-status-block profile-recent-block"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ПОСЛЕДНИЕ ДЕЙСТВИЯ", "ACTIVIDAD RECIENTE") + '</span><h2>' + tr("Недавно смотрел", "Visto recientemente") + '</h2></div></div><div class="profile-recent-list">')+recentHtml+'</div></section>'+
 '</section>';
}


export function renderPublicProfile({app,profile,escapeHtml,mediaMap={}}){
 const stats=profile?.stats||null,ids=Array.isArray(profile?.favorite_ids)?profile.favorite_ids:[];
 const name=String(profile?.username||tr("Пользователь AniWatch", "Usuario de AniWatch"));
 const avatar=profile?.avatar_url&&/^https:\/\//i.test(profile.avatar_url)?'<img src="'+escapeHtml(profile.avatar_url)+'" alt="">':escapeHtml(name.slice(0,1).toUpperCase());
 const banner=profile?.banner_url&&/^https:\/\//i.test(profile.banner_url)?' style="background-image:linear-gradient(90deg,rgba(10,11,20,.82),rgba(10,11,20,.25)),url(&quot;'+escapeHtml(profile.banner_url)+'&quot;)"':"";
 const favoriteHtml=ids.length?ids.map(id=>{const anime=mediaMap[id];return '<a class="profile-favorite-card" href="anime.html?id='+encodeURIComponent(id)+'">'+(anime?.img?'<img src="'+escapeHtml(anime.img)+'" alt="" loading="lazy">':'<span class="profile-favorite-placeholder">AW</span>')+'<b>'+escapeHtml(savedTitle(anime,id))+'</b></a>'}).join(""):('<p class="profile-hint">' + tr("Пользователь пока не добавил избранное в публичный профиль.", "Esta persona aún no ha añadido favoritos a su perfil público.") + '</p>');
 const statsHtml=stats?('<section class="profile-overview"><div class="profile-block-title"><div><span class="eyebrow">' + tr("АКТИВНОСТЬ", "ACTIVIDAD") + '</span><h2>' + tr("Статистика", "Estadísticas") + '</h2></div></div><div class="profile-metric-grid"><article><b>')+Number(stats.total||0)+('</b><span>' + tr("В коллекции", "En la colección") + '</span></article><article><b>')+Number(stats.watching||0)+('</b><span>' + tr("Смотрю", "En curso") + '</span></article><article><b>')+Number(stats.completed||0)+('</b><span>' + tr("Завершено", "Completados") + '</span></article>')+(stats.favorites==null?'':'<article><b>'+Number(stats.favorites)+('</b><span>' + tr("Избранное", "Favoritos") + '</span></article>'))+'<article><b>'+Number(stats.rated||0)+('</b><span>' + tr("Оценок", "Valoraciones") + '</span></article><article><b>')+(stats.average_rating==null?"—":Number(stats.average_rating).toFixed(1))+('</b><span>' + tr("Средняя оценка", "Valoración media") + '</span></article></div></section>'):'';
 app.innerHTML='<section class="profile-page public-profile-page"><header class="profile-top-card"><div class="profile-banner'+(profile.banner_url?' has-image':'')+'"'+banner+'><span class="profile-banner-label">' + tr("ANIWATCH PROFILE", "PERFIL ANIWATCH") + '</span></div><div class="profile-top-main"><div class="profile-avatar">'+avatar+('</div><div class="profile-top-identity"><span class="eyebrow">' + tr("ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ", "PERFIL DE USUARIO") + '</span><h1>')+escapeHtml(name)+'</h1><p>'+escapeHtml(profile.bio||tr("Пользователь пока ничего не рассказал о себе.", "Esta persona aún no ha escrito una descripción."))+('</p></div></div><div class="profile-account-inline"><span class="profile-online-dot"></span><span>' + tr("Профиль AniWatch", "Perfil de AniWatch") + '</span><a class="profile-share-button" href="profile.html">' + tr("Мой профиль", "Mi perfil") + '</a></div></header>')+statsHtml+(profile.favorite_ids!==null?('<section class="profile-status-block"><div class="profile-block-title"><div><span class="eyebrow">' + tr("ИЗБРАННОЕ", "FAVORITOS") + '</span><h2>' + tr("Любимые аниме", "Animes favoritos") + '</h2></div></div><div class="profile-favorite-grid">')+favoriteHtml+'</div></section>':('<p class="profile-hint">' + tr("Избранное скрыто настройками приватности.", "Los favoritos están ocultos por los ajustes de privacidad.") + '</p>'))+'</section>';
}
