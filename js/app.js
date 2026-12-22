import { createPosters, posterUrl } from "./core/posters.js";
import { mountTaste } from "./plus/taste.js";
import { renderPicks } from "./plus/home.js";
import { mountBingo, recordEpisode } from "./plus/bingo.js";
import { bindPlusOwner } from "./plus/storage.js";
import { getLanguage, isSpanish, tr } from "./core/i18n.js";
import {nextSolo,replayLinks,replayPosition,saveReplay,soloControls} from "./plus/playback.js";
import { displayTitle, spanishTitleIds } from "./core/anime-language.js";
import { genreLabel, statusLabel } from "./core/anime-labels.js";
import { fetchAnimeGenres as fetchDedicatedAnimeGenres } from "./api/genders.js";
import { fetchAnimeGenres as fetchShikimoriGenreList } from "./api/shikimori.js";
import { fetchRandomAnime, fetchCatalogPage, fetchAnimeByIds, fetchAnimeById, fetchAnimePostersByIds, fetchAnimeRelated, fetchAnimeSimilar, fetchHomeAnime, fetchAnimeCredits, fetchPersonAnime, fetchAnimeGenresByIds } from "./api/shikimori.js";
import { renderAnimeCard } from "./components/anime-card.js";
import { loadLocalState, initializeLocalState, saveLocalState, normalizeState } from "./core/storage.js";
import { initializeSupabaseAuth, signInWithEmail, signUpWithEmail, signOut, restoreCloudState, scheduleCloudSync, saveEpisodeProgress, saveEpisodeProgressBatch, uploadProfileAvatar, uploadProfileBanner, saveProfileDetails, saveProfilePrivacy, fetchPublicProfile, loadRecommendationFeedback, saveRecommendationFeedback, loadCalendarFollows, saveCalendarFollow, saveWatchTimeSessions, loadWatchTimeStats } from "./core/supabase.js";
import { buildTasteProfile, rankRecommendations, normalizeRecommendationGenre } from "./core/recommendations.js";
import { extend } from "./plus/library.js";
import { logActivity, logRating } from "./plus/awards.js";
import { PAGES, activePage as getActivePage, updateNavigation, renderRoute, pageUrl, titleUrl, watchUrl as routeWatchUrl, routeArgs, isRoute, legacyRedirect } from "./core/router.js";
import { renderSiteHeader } from "./components/site-header.js";
import { renderFavorites, renderMyList, renderProfile, renderPublicProfile } from "./pages/collection.js";
import { renderCatalogPage } from "./pages/catalog.js";
import { renderHomePage } from "./pages/home.js";
import { renderAnimePage } from "./pages/anime.js";
import { renderWatchPage } from "./pages/watch.js";
import { renderRandomLoading, renderRandomError } from "./pages/discovery.js";
import { listen } from "./core/events.js";
import { renderTogetherPage } from "./pages/together.js";
import { listCollections, getCollection, createCollection, updateCollection, deleteCollection, addCollectionAnime, removeCollectionAnime, rateCollection } from "./core/collections.js";
import { renderCollectionsPage } from "./pages/collections.js";
import { createRoomCode, connectRoom, sendRoomEvent, disconnectRoom } from "./core/rooms.js";
import { searchProfiles, loadSocialHub, sendFriendRequest, respondFriendRequest, removeFriend, sendWatchInvite, respondWatchInvite, subscribeSocialUpdates } from "./core/friends.js";
import { fetchLibrary, mergeImportedLibrary } from "./core/library-import.js";
import { mountStreamPlayer } from "./core/streaming-player.js";
import { fetchAniLibriaHomeCollections } from "./api/anilibria.js";
import { searchKodikAnime } from "./api/kodik.js";
import { fetchShikimoriCalendar } from "./api/shikimori.js";
import { renderCalendarPage } from "./pages/calendar.js";
import { getCalendarPushState, enableCalendarPush, disableCalendarPush } from "./core/calendar-push.js";
import { createBannerManager } from "./components/banner.js";
import { applyAnimeTheme } from "./core/anime-theme.js";
import { trackPageView } from "./core/analytics.js";
function applySiteTheme(preference){
 const mode=["dark","light","system"].includes(preference)?preference:"dark";
 const resolved=mode==="system"?(window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;
 document.documentElement.dataset.theme=resolved;
 document.documentElement.dataset.themePreference=mode;
 return mode;
}
try{applySiteTheme(localStorage.getItem("aw.theme")||"dark")}catch(error){applySiteTheme("dark")}
if(window.matchMedia){const themeMedia=window.matchMedia("(prefers-color-scheme: light)");themeMedia.addEventListener?.("change",()=>{if(document.documentElement.dataset.themePreference==="system")applySiteTheme("system")})}

(function(){
if(legacyRedirect())return;
try{document.documentElement.dataset.dataSaver=localStorage.getItem("aw.dataSaver")==="1"?"true":"false"}catch(error){document.documentElement.dataset.dataSaver="false"}
renderSiteHeader();
trackPageView();
var collectionSearchTimer=null,collectionSearchRequest=0,myListCloudAt=0,myListCloudPromise=null,myListRenderRequest=0,profileWatchStatsCache=null;
var DUR=1420,GN=["Фэнтези","Экшен","Приключения","Романтика","Sci-Fi","Комедия","Детектив","Драма"];
var D=[];
var M={},H=[],AUTH_USER=null,AUTH_BUSY=false,socialChannelCleanup=null,socialLoadRequest=0,socialRefreshPending=false;
var $=s=>document.querySelector(s),app=$("#app"),S=loadLocalState(),F={g:"",s:"r",q:"",status:""},T=[],P=null,AP=false,V={};
bindPlusOwner(() => AUTH_USER?.id);
if (!isSpanish()) {
 const theme=document.createElement("link");
 theme.rel="stylesheet";
 theme.href="css/plus.css";
 document.head.append(theme);
}
function sv(){saveLocalState(S,M);scheduleCloudSync(S);if(activePage()==="home")refreshContinueShelf()}
function setAnimeHistory(id,patch){S.hist=S.hist||{};var previous=S.hist[id]&&typeof S.hist[id]==="object"?S.hist[id]:{};S.hist[id]={...previous,...patch}}
function clearAnimePlaybackHistory(id){var previous=S.hist&&S.hist[id]||{};if(previous.voice)S.hist[id]={voice:previous.voice};else delete S.hist[id]}
function recordWatchEntry(anime,episode){if(!anime||!Number(anime.id)||!Number(episode))return;S.hist=S.hist||{};var previous=S.hist[anime.id],same=previous&&Number(previous.ep)===Number(episode);setAnimeHistory(anime.id,{ep:Number(episode),t:same?Math.max(0,Number(previous.t)||0):0,duration:same?Math.max(0,Number(previous.duration)||0):0,at:Date.now(),speed:same&&Number(previous.speed)>0?Number(previous.speed):1});sv()}

var watchTimeBuffers=new Map(),watchTimeFlushes=new Map(),watchTimeGuestLastSave=0;
function watchDateKey(date=new Date()){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")}
function createWatchTimeSessionId(){if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();var bytes=new Uint8Array(16);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes);else for(var i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;var hex=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20)}
function enqueueWatchTimeSegment(userId,animeId,milliseconds,day){var seconds=Math.min(30,Math.round(milliseconds/1000));if(seconds<1)return;S.watchTimePending=Array.isArray(S.watchTimePending)?S.watchTimePending:[];S.watchTimePending.push({userId:String(userId),sessionId:createWatchTimeSessionId(),animeId:Number(animeId),watchedSeconds:seconds,watchedOn:day||watchDateKey()})}
function flushWatchTimeQueue(userId=AUTH_USER?.id){if(!userId)return Promise.resolve(false);userId=String(userId);var existing=watchTimeFlushes.get(userId);if(existing)return existing;var batch=(Array.isArray(S.watchTimePending)?S.watchTimePending:[]).filter(item=>item&&item.userId===userId).slice(0,100);if(!batch.length)return Promise.resolve(true);var task=(async()=>{try{await saveWatchTimeSessions(userId,batch);var ids=new Set(batch.map(item=>item.sessionId));S.watchTimePending=(S.watchTimePending||[]).filter(item=>!ids.has(item.sessionId));saveLocalState(S,M);return true}catch(error){console.warn("[AniWatch] Watch-time sync deferred; intervals remain queued:",error);return false}})();watchTimeFlushes.set(userId,task);return task.then(success=>{watchTimeFlushes.delete(userId);if(success&&(S.watchTimePending||[]).some(item=>item&&item.userId===userId))setTimeout(()=>flushWatchTimeQueue(userId),0);return success},error=>{watchTimeFlushes.delete(userId);throw error})}
function flushWatchTimeBuffers(){var owners=new Set();watchTimeBuffers.forEach(buffer=>{if(buffer.ms>=1000){enqueueWatchTimeSegment(buffer.userId,buffer.animeId,buffer.ms,buffer.day);buffer.ms=0;owners.add(buffer.userId)}});saveLocalState(S,M);owners.forEach(owner=>flushWatchTimeQueue(owner))}
function recordWatchedTime(animeId,seconds,meta={},ownerId=null){var id=Number(animeId),ms=Math.round(Math.max(0,Math.min(30,Number(seconds)||0))*1000);if(!Number.isSafeInteger(id)||id<=0||(ms<50&&!meta?.flush))return;var day=watchDateKey();if(ownerId){var key=String(ownerId)+":"+id,buffer=watchTimeBuffers.get(key);if(!buffer){buffer={userId:String(ownerId),animeId:id,ms:0,day};watchTimeBuffers.set(key,buffer)}var queued=false;if(buffer.day!==day){if(buffer.ms>=1000){enqueueWatchTimeSegment(buffer.userId,id,buffer.ms,buffer.day);queued=true}buffer.ms=0;buffer.day=day}buffer.ms+=ms;while(buffer.ms>=30000){enqueueWatchTimeSegment(buffer.userId,id,30000,buffer.day);buffer.ms-=30000;queued=true}if(meta?.flush&&buffer.ms>=1000){enqueueWatchTimeSegment(buffer.userId,id,buffer.ms,buffer.day);buffer.ms=0;queued=true}if(queued){saveLocalState(S,M);flushWatchTimeQueue(buffer.userId)}return}
 if(ms<50){if(meta?.flush){watchTimeGuestLastSave=Date.now();saveLocalState(S,M)}return}var guest=S.watchTimeGuest||(S.watchTimeGuest={totalMs:0,byAnimeMs:{},byDayMs:{}});guest.totalMs=(Number(guest.totalMs)||0)+ms;guest.byAnimeMs=guest.byAnimeMs||{};guest.byDayMs=guest.byDayMs||{};guest.byAnimeMs[id]=(Number(guest.byAnimeMs[id])||0)+ms;guest.byDayMs[day]=(Number(guest.byDayMs[day])||0)+ms;if(Date.now()-watchTimeGuestLastSave>=15000||meta?.flush){watchTimeGuestLastSave=Date.now();saveLocalState(S,M)}}
function buildLocalWatchTimeStats(){var guest=S.watchTimeGuest||{},stats={totalSeconds:Math.floor((Number(guest.totalMs)||0)/1000),byAnimeSeconds:{},byDaySeconds:{},sessionIds:[]};Object.entries(guest.byAnimeMs||{}).forEach(([id,value])=>stats.byAnimeSeconds[id]=Math.floor((Number(value)||0)/1000));Object.entries(guest.byDayMs||{}).forEach(([day,value])=>stats.byDaySeconds[day]=Math.floor((Number(value)||0)/1000));return stats}
async function loadProfileWatchTimeStats(userId){if(!userId)return buildLocalWatchTimeStats();await flushWatchTimeQueue(userId);var stats;try{stats=await loadWatchTimeStats(userId)}catch(error){stats={totalSeconds:0,byAnimeSeconds:{},byDaySeconds:{},sessionIds:[],error:tr("Облачная статистика временно недоступна. Локальная очередь сохранена.", "Las estadísticas en la nube no están disponibles por ahora. Los datos pendientes se guardaron en este dispositivo.")}}var known=new Set(stats.sessionIds||[]);(S.watchTimePending||[]).filter(item=>item&&item.userId===String(userId)&&!known.has(item.sessionId)).forEach(item=>{var seconds=Number(item.watchedSeconds)||0,id=String(item.animeId),day=String(item.watchedOn||"");stats.totalSeconds+=seconds;stats.byAnimeSeconds[id]=(stats.byAnimeSeconds[id]||0)+seconds;if(day)stats.byDaySeconds[day]=(stats.byDaySeconds[day]||0)+seconds});return stats}
window.addEventListener("online",()=>flushWatchTimeQueue());
window.addEventListener("pagehide",flushWatchTimeBuffers);
function df(){S=normalizeState(S)}
df();
function watchUrl(id,episode){var url=routeWatchUrl(id,episode);if(!S.room&&P?.replay&&Number(P.d.id)===Number(id))url+="&replay=1";if(S&&S.room)url+=(url.indexOf("?")>=0?"&":"?")+"room="+encodeURIComponent(S.room);return url}
var LISTS=[["watching",tr("Смотрю", "En curso")],["planned",tr("Запланировано", "Pendiente")],["completed",tr("Просмотрено", "Visto")],["dropped",tr("Брошено", "Abandonado")]];
var esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
var un=s=>String(s||"").replace(/&quot;/g,'"').replace(/&gt;/g,">").replace(/&lt;/g,"<").replace(/&amp;/g,"&");
var gr=d=>"linear-gradient(160deg,"+d.c[0]+","+d.c[1]+")";
const shikiImageUrl = posterUrl;
const posters = createPosters({
 root:document, graph:fetchAnimePostersByIds, rest:fetchAnimeByIds, optimize:optimizedPoster, model:id=>M[id]
});
var bg=d=>{var image=shikiImageUrl(d.img);return(image?"url('"+image+"') center/cover no-repeat,":"")+gr(d)};
function bn(d,includePoster=false){
 var images=[shikiImageUrl(d.ban)];
 if(includePoster)images.push(shikiImageUrl(d.img));
 var layers=[...new Set(images.filter(Boolean))].map(url=>"url('"+url.replace(/['\\]/g,"\\$&")+"') center/cover no-repeat");
 return ["linear-gradient(0deg,#000 5%,rgba(0,0,0,.12) 65%,rgba(0,0,0,.08))",...layers,gr(d)].join(", ");
}
var fm=t=>{t=Math.floor(t);return(t/60|0)+":"+("0"+t%60).slice(-2)};
function card(d,pr,href,badge){if(extra?.hidden(d.id))return "";return renderAnimeCard(d,{state:S,background:gr,progress:pr,href:href||titleUrl(d.id),badge:badge,imageUrl:()=>posters.source(d)})}
function optimizedPoster(path){if(!path)return "";var value=shikiImageUrl(path);if(document.documentElement.dataset.dataSaver!=="true")return value;return value.replace(/\/cover\/large\//,"/cover/medium/").replace(/\/original\//,"/preview/")}
var row=(t,a,sub,id)=>'<section class="shelf"'+(id?' id="'+id+'"':"")+'><div class="shelf-head"><div><h2>'+t+'</h2>'+(sub?'<p class="shelf-sub">'+sub+'</p>':"")+'</div></div><div class="row">'+a.join("")+'</div></section>';
var epLabel=d=>d.e>0?d.e+tr(" серий", " episodios"):d.ae>0?tr("Вышло ", "Publicados: ")+d.ae+tr(" серий", " episodios"):tr("Количество серий уточняется", "Número de episodios por confirmar");
var epTotal=d=>Math.max(Number(d&&d.e)||0,Number(d&&d.kodikEpisodeCount)||0,Number(d&&d.ae)||0);
var availableEpCount=d=>{
 if(Number(d?.kodikAvailableEpisodes)>0)return Number(d.kodikAvailableEpisodes);
 if(["Завершён","FINISHED"].includes(d?.s))return epTotal(d);
 return Number(d?.ae)>0?Number(d.ae):null;
};
var watchedFor=id=>Array.isArray(S.watchedEpisodes&&S.watchedEpisodes[id])?S.watchedEpisodes[id].map(Number):[];
function nextUnwatchedEpisode(anime,afterEpisode){var available=anime?availableEpCount(anime):null;if(available===null||available<=0)return null;var watched=new Set(watchedFor(anime.id));for(var episode=Math.max(1,Number(afterEpisode)||0)+1;episode<=available;episode++)if(!watched.has(episode))return episode;return null;}
function episodeMarkLabel(episode, watched){
 return (watched
  ?tr("Убрать отметку о просмотре серии ", "Desmarcar el episodio ")
  :tr("Отметить серию как просмотренную ", "Marcar como visto el episodio "))+episode;
}
function eps(d,cur,inline=false){
 const total=epTotal(d);
 if(!total)return '<p class="m">'+tr("Количество серий пока неизвестно.", "Aún se desconoce el número de episodios.")+'</p>';
 const watched=new Set(watchedFor(d.id));
 const available=availableEpCount(d);
 const unreleased=tr("Серия ещё не вышла", "El episodio aún no se ha estrenado");
 return Array.from({length:total},(_,k)=>{
  const n=k+1,done=watched.has(n),upcoming=available!==null&&n>available;
  const itemClass="episode-item"+(done?" is-watched":"")+(upcoming?" is-upcoming":"");
  const disabled=upcoming?' disabled title="'+unreleased+'"':"";
  const navigation=upcoming
   ?'<span class="episode-number" aria-label="'+tr("Серия ", "Episodio ")+n+tr(" ещё не вышла", " aún no publicado")+'">'+n+'</span>'+
     '<small class="episode-upcoming-label">'+tr("Скоро", "Próximamente")+'</small>'
   :'<a href="'+watchUrl(d.id,n)+'" class="'+(n==cur?"on":"")+'" aria-label="'+
     tr("Открыть отдельную страницу просмотра, серия ", "Abrir la página de reproducción del episodio ")+n+'">'+n+'</a>';
  const inlinePlay=inline
   ?'<button type="button" class="episode-inline-play" data-a="inline-watch" data-i="'+d.id+'" data-v="'+n+'" aria-label="'+
     (upcoming?unreleased:tr("Смотреть серию ", "Ver el episodio ")+n+tr(" здесь", " aquí"))+'"'+disabled+'>▶</button>'
   :"";
  const markClass="episode-watch-toggle"+(done?" is-watched":"");
  const markLabel=upcoming?unreleased:episodeMarkLabel(n,done);
  const markIcon=upcoming?"–":done?"✓":"○";
  return '<span class="'+itemClass+'">'+navigation+inlinePlay+
   '<button type="button" class="'+markClass+'" data-a="episode-toggle" data-i="'+d.id+'" data-v="'+n+'" aria-label="'+
    markLabel+'" aria-pressed="'+done+'"'+disabled+'>'+markIcon+'</button></span>';
 }).join("");
}
function refreshEpisodeMarks(id){
 const watched=watchedFor(id),total=epTotal(M[id]||{});
 document.querySelectorAll(".episode-item").forEach(item=>{
  const button=item.querySelector('[data-a="episode-toggle"]');
  if(!button||button.disabled||Number(button.dataset.i)!==Number(id))return;
  const episode=Number(button.dataset.v),done=watched.includes(episode);
  item.classList.toggle("is-watched",done);
  button.classList.toggle("is-watched",done);
  button.setAttribute("aria-pressed",String(done));
  button.setAttribute("aria-label",episodeMarkLabel(episode,done));
  button.textContent=done?"✓":"○";
 });
 document.querySelectorAll('[data-episode-progress="'+id+'"]').forEach(el=>{
  el.textContent=watched.length+" / "+(total||"—")+tr(" просмотрено", " vistos");
 });
}
function setEpisodeWatched(id,episode,done){var anime=M[Number(id)],available=anime?availableEpCount(anime):null;if(available!==null&&Number(episode)>available){toast(tr("Эта серия ещё не вышла", "Este episodio aún no se ha estrenado"));return}S.watchedEpisodes=S.watchedEpisodes||{};S.episodeProgressPending=S.episodeProgressPending||{};var number=Number(episode),owner=AUTH_USER?AUTH_USER.id:"guest",key=owner+"|"+Number(id)+":"+number,list=watchedFor(id).filter(n=>n!==number);if(!isSpanish() && (!done || !watchedFor(id).includes(number))){recordEpisode(anime,number,done);logActivity(id,number,done)}
 if(done)list.push(number);list.sort((a,b)=>a-b);if(list.length)S.watchedEpisodes[id]=list;else delete S.watchedEpisodes[id];S.episodeProgressPending[key]=!!done;sv();refreshEpisodeMarks(id);if(AUTH_USER){var userId=AUTH_USER.id;saveEpisodeProgress(id,number,!!done,userId).then(saved=>{if(saved===true&&S.episodeProgressPending&&S.episodeProgressPending[key]===!!done){delete S.episodeProgressPending[key];saveLocalState(S,M)}}).catch(error=>console.warn("[AniWatch] Episode progress save failed; change kept locally:",error))}}
window.addEventListener("aw-episode-progress-changed",event=>{
 var detail=event.detail||{};if(!AUTH_USER||detail.userId!==AUTH_USER.id)return;
 var previous=S.watchedEpisodes||{},next={};
 if(Array.isArray(detail.rows)){
  detail.rows.forEach(row=>{var id=String(Number(row.anime_id)),episode=Number(row.episode);if(row.is_watched&&Number.isSafeInteger(Number(id))&&Number(id)>0&&Number.isInteger(episode)&&episode>0){next[id]=next[id]||[];next[id].push(episode)}});
 }else if(detail.row){
  Object.entries(previous).forEach(([id,list])=>{next[id]=Array.isArray(list)?list.slice():[]});
  var row=detail.row,id=String(Number(row.anime_id)),episode=Number(row.episode);
  if(Number.isSafeInteger(Number(id))&&Number(id)>0&&Number.isInteger(episode)&&episode>0){
   next[id]=(next[id]||[]).filter(n=>n!==episode);
   if(row.is_watched)next[id].push(episode);
   if(!next[id].length)delete next[id];
  }
 }
 Object.values(next).forEach(list=>{list.sort((a,b)=>a-b)});
 Object.entries(S.episodeProgressPending||{}).forEach(([key,value])=>{
  var match=/^(?:(guest|[0-9a-f-]+)\|)?(\d+):(\d+)$/i.exec(key);if(!match)return;
  var owner=match[1]||"guest";if(owner!=="guest"&&owner!==AUTH_USER.id)return;
  if(owner==="guest"&&S.episodeProgressOwner&&S.episodeProgressOwner!==AUTH_USER.id)return;
  var id=match[2],episode=Number(match[3]);next[id]=(next[id]||[]).filter(n=>n!==episode);
  if(value){next[id].push(episode);next[id].sort((a,b)=>a-b)}
  if(!next[id].length)delete next[id];
 });
 var changedIds=new Set([...Object.keys(previous),...Object.keys(next)]);
 S.watchedEpisodes=next;saveLocalState(S,M);changedIds.forEach(refreshEpisodeMarks);
 if(activePage()==="home")refreshContinueShelf();
});
function toast(m){var t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove("on"),2000)}
// Dialogs keep keyboard focus inside themselves and return it to the opener.
var dialogReturnFocus=null;
function dialogFocusables(root){return Array.prototype.slice.call(root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(function(el){return el.getClientRects().length>0})}
function openDialog(root,preferred){dialogReturnFocus=document.activeElement;var target=preferred||dialogFocusables(root)[0];if(target&&typeof target.focus==="function")target.focus()}
function closeDialog(root){if(root&&root.parentNode)root.remove();var back=dialogReturnFocus;dialogReturnFocus=null;if(back&&document.contains(back))back.focus()}
listen(document,"keydown",e=>{
 if(e.key!=="Tab")return;
 var dialog=document.querySelector('[role="dialog"][aria-modal="true"]');if(!dialog)return;
 var list=dialogFocusables(dialog);if(!list.length){e.preventDefault();return}
 var first=list[0],last=list[list.length-1];
 if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 else if(!dialog.contains(document.activeElement)){e.preventDefault();first.focus()}
});
function exportBackup(){
 try{
  var payload={format:"AniWatchBackup",version:1,exportedAt:new Date().toISOString(),state:S};
  var blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  var url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="aniwatch-backup-"+new Date().toISOString().slice(0,10)+".json";
  document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  toast(tr("Резервная копия сохранена", "Copia de seguridad guardada"));
 }catch(e){console.error("[AniWatch] Backup export failed",e);toast(tr("Не удалось экспортировать данные", "No se pudieron exportar los datos"))}
}
async function importBackup(file){
 if(!file)return;
 try{
  var payload=JSON.parse(await file.text()),state=payload&&payload.state;
  if(!payload||payload.format!=="AniWatchBackup"||payload.version!==1||!state||typeof state!=="object"||Array.isArray(state))throw new Error(tr("Неподдерживаемый формат резервной копии", "Formato de copia de seguridad no compatible"));
  if(!Array.isArray(state.fav)||!state.hist||typeof state.hist!=="object"||!state.rate||typeof state.rate!=="object")throw new Error(tr("Файл не похож на резервную копию AniWatch", "El archivo no parece una copia de seguridad de AniWatch"));
  if(!confirm(tr("Импорт заменит текущие локальные данные. Продолжить?", "La importación sustituirá los datos locales actuales. ¿Continuar?")))return;
  S=state;df();sv();draw();toast(tr("Резервная копия восстановлена", "Copia de seguridad restaurada"));
 }catch(e){console.error("[AniWatch] Backup import failed",e);toast(e.message||tr("Не удалось импортировать файл", "No se pudo importar el archivo"))}
}
function cleanDesc(v){return String(v||"").replace(/<[^>]*>/g," ").replace(/\[\/?[a-z][a-z0-9_]*(?:=[^\]]*)?\]/gi,"").replace(/\[\[|\]\]/g,"").replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff々〆ヵヶ]+/g," ").replace(/\s+/g," ").trim()}
function shortDesc(v,n){var s=cleanDesc(v);if(s.length<=n)return s;var cut=s.slice(0,n);return cut.slice(0,cut.lastIndexOf(" "))+"…"}

var featuredIndex=0;
function featured(){
 var d=H[featuredIndex%H.length]||D[0];
 var rd=shortDesc(isSpanish()?(d.descriptionEs||d.dEs):d.d,190);
 var rating=d.r?Number(d.r).toFixed(1):"—";
 return '<section class="hero hero-editorial aurora-hero" style="background:'+esc(bn(d,true))+'">'+
  '<div class="hero-copy">'+
   ('<div class="eyebrow"><span class="live-dot"></span>'+tr(' В центре внимания', ' En portada')+'</div>')+
   '<small class="hero-meta">'+d.g.slice(0,3).map(genreLabel).map(esc).join(" · ")+' <i>•</i> '+esc(d.y)+' <i>•</i> '+esc(statusLabel(d.s||"Аниме"))+'</small>'+
   '<h1>'+esc(displayTitle(d))+'</h1>'+
   (rd||!isSpanish()?'<p id="featured-desc" data-id="'+d.id+'">'+esc(rd)+'</p>':"")+
   '<div class="hero-facts">'+
    '<span class="hero-rating"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 1.8 2.45 5 5.52.8-3.99 3.89.94 5.5L10 14.4l-4.92 2.59.94-5.5L2.03 7.6l5.52-.8L10 1.8Z" fill="currentColor"/></svg><b>'+rating+'</b></span>'+
    '<span class="hero-episodes" id="featured-count" data-id="'+d.id+'">'+esc(epLabel(d))+'</span>'+
   '</div>'+
   '<div class="acts">'+
    '<a class="btn hero-watch" href="'+watchUrl(d.id,1)+('"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.8c0-.8.9-1.3 1.6-.9l9 5.2a1 1 0 0 1 0 1.8l-9 5.2c-.7.4-1.6-.1-1.6-.9V3.8Z" fill="currentColor"/></svg><span>'+tr('Смотреть', 'Ver')+'</span></a>')+
    '<a class="btn ghost hero-details" href="'+titleUrl(d.id)+('"><span>'+tr('Подробнее', 'Más información')+'</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></a>')+
   '</div>'+
  '</div>'+

  (H.length>1?('<button class="hero-arrow hero-prev" data-a="slide" data-v="-1" aria-label="'+tr('Предыдущий баннер', 'Banner anterior')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="hero-arrow hero-next" data-a="slide" data-v="1" aria-label="'+tr('Следующий баннер', 'Banner siguiente')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="hero-dots">')+H.map((x,i)=>'<button data-a="slide-to" data-v="'+i+'" class="'+(i===featuredIndex%H.length?"on":"")+('" aria-label="'+tr('Баннер ', 'Banner '))+(i+1)+'"></button>').join("")+'</div>':"")+
 '</section>';
}
function showFeatured(){var hw=$("#hw");if(hw)hw.innerHTML=featured()}
function animeProgress(d){
 var total=availableEpCount(d)||epTotal(d);
 if(!total)return 0;
 var watched=watchedFor(d.id).filter(n=>n>0&&n<=total).length;
 return Math.min(100,Math.round(watched/total*100));
}
function continueWatchingEntries(){return Object.keys(S.hist||{}).map(k=>{var anime=M[k],history=S.hist[k],episode=Number(history&&history.ep);if(!(Number(k)>0&&anime&&history&&episode>0))return null;if(watchedFor(k).includes(episode)){episode=!S.room&&!isSpanish()?nextSolo(anime.id,episode,availableEpCount(anime),watchedFor(anime.id)):nextUnwatchedEpisode(anime,episode);if(!episode)return null;return {id:k,episode,time:0,duration:0,at:Number(history.at)||0,speed:Number(history.speed)||1}}return {id:k,episode,time:Math.max(0,Number(history.t)||0),duration:Math.max(0,Number(history.duration)||0),at:Number(history.at)||0,speed:Number(history.speed)||1}}).filter(Boolean).sort((a,b)=>b.at-a.at).slice(0,6)}
function continueWatchingCards(){return continueWatchingEntries().map(entry=>{var progress=entry.duration>0?Math.min(100,Math.round(entry.time/entry.duration*100)):null;return card(M[entry.id],progress,watchUrl(entry.id,entry.episode),tr("Серия ", "Episodio ")+entry.episode)})}
function refreshContinueShelf(){
 var host=$("#continue-shelf");if(!host)return;
 if(!isSpanish()){
  let picks=$("#aw-picks");
  if(!picks){
   picks=document.createElement("section");
   picks.hidden=true;
   picks.id="aw-picks";
   picks.className="shelf aw-picks";
   picks.setAttribute("aria-label","Подборки для тебя");
   host.after(picks);
  }
  renderPicks({host:picks,state:S,media:M,catalog:D,card,convert:shikiToItem})
   .catch(error=>console.warn("[AniWatch] Подборки временно недоступны",error));
 }
 var cards=continueWatchingCards();host.outerHTML=row(tr("Продолжить просмотр", "Seguir viendo"),cards.length?cards:[('<p class="m">'+tr('Начни смотреть аниме — здесь появится твой прогресс.', 'Tu progreso aparecerá aquí cuando empieces a ver anime.')+'</p>')],tr("Вернись к серии, на которой остановился", "Retoma el episodio donde lo dejaste"),"continue-shelf");extra?.feed.arrange()}

var cloudRefreshPromise=null,cloudRefreshAt=0;
async function refreshCloudProgress(force=false){
 if(!AUTH_USER||cloudRefreshPromise||(!force&&Date.now()-cloudRefreshAt<20000))return cloudRefreshPromise;
 cloudRefreshAt=Date.now();
 cloudRefreshPromise=(async()=>{
  try{
   var merged=await restoreCloudState(S,AUTH_USER.id);
   if(!AUTH_USER)return;
   S=merged;
   saveLocalState(S,M);
   syncCurrentVoicePreference();
   await xhyd();
   if(activePage()==="home")refreshContinueShelf();
  }catch(error){console.warn("[AniWatch] Cloud progress refresh failed:",error)}
  finally{cloudRefreshPromise=null}
 })();
 return cloudRefreshPromise;
}
window.addEventListener("focus",()=>refreshCloudProgress(true));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshCloudProgress(true)});
setInterval(()=>{if(!document.hidden)refreshCloudProgress(false)},30000);

V.home=()=>{
 if(!D.length){app.innerHTML=('<section class="offline-state"><div class="eyebrow">'+tr('КАТАЛОГ', 'CATÁLOGO')+'</div><h1>'+tr('Не удалось загрузить каталог', 'No se pudo cargar el catálogo')+'</h1><p>'+tr('Проверь подключение к интернету и попробуй ещё раз. Мы не будем показывать выдуманные карточки вместо реальных данных.', 'Comprueba tu conexión a Internet e inténtalo de nuevo.')+'</p><button class="btn" type="button" data-a="reload">'+tr('Повторить загрузку', 'Reintentar')+'</button></section>');return}
 featuredIndex=0;
 var cont=continueWatchingCards();
 var source=homeCollections;
 var popular=source.popular.map(d=>{M[d.id]=d;return card(d)});
 var ongoing=source.ongoing.map(d=>{M[d.id]=d;return card(d)});
 var recent=source.recent.map(d=>{M[d.id]=d;return card(d)});
 renderHomePage({app,featured:H.length?featured():"",continueCards:cont,popularCards:popular,ongoingCards:ongoing,recentCards:recent,row});
 extra?.home();
 var genreSelect=$("#tonight-genre");if(genreSelect){genreSelect.innerHTML=('<option value="">'+tr('Загружаем жанры…', 'Cargando géneros…')+'</option>');fetchShikimoriGenreList().then(list=>{if(activePage()!=="home"||!$("#tonight-genre"))return;var genres=(list||[]).filter(g=>g&&g.kind==="genre"&&String(g.entry_type||"").toLowerCase()==="anime").map(g=>({id:String(g.id||""),name:String(g.russian||g.name||"")})).filter(g=>g.id&&g.name).sort((a,b)=>genreLabel(a.name).localeCompare(genreLabel(b.name),getLanguage()));$("#tonight-genre").innerHTML=('<option value="">'+tr('Любой', 'Cualquiera')+'</option>')+genres.map(g=>'<option value="'+esc(g.id)+'">'+esc(genreLabel(g.name))+'</option>').join("")}).catch(error=>{console.warn("[AniWatch] Tonight picker genres unavailable:",error);if($("#tonight-genre"))$("#tonight-genre").innerHTML=('<option value="">'+tr('Любой', 'Cualquiera')+'</option>')})}
 bannerManager.loadFeatured(H).catch(error=>console.warn("[AniWatch] Featured banners could not be loaded:",error));
 loadHomeRecommendations();
 refreshContinueShelf();
 if(H.length>1&&document.documentElement.dataset.dataSaver!=="true")T.push(setInterval(()=>{featuredIndex=(featuredIndex+1)%H.length;showFeatured()},7000));

};


var recommendationRequest=0,recommendationLoading=false;
function recommendationLibrary(){
 var ids=new Set([].concat(Object.keys(S.rate||{}),Object.keys(S.watchlist||{}),Object.keys(S.hist||{}),Object.keys(S.watchedEpisodes||{}),S.fav||[]).map(Number));
 return [...ids].map(id=>{
  var anime=M[id]||(S.shikiAnime&&S.shikiAnime[id]);
  if(!anime)return null;
  var stars=Number(S.rate&&S.rate[id])||0;
  return {id:id,shikiId:Number(anime.shikiId)||(anime.source==="shikimori"&&id>=1000000000?id-1000000000:0),mal:Number(anime.mal)||0,title:displayTitle(anime),genres:anime.g||[],rating:stars>0?stars*2:null,ratingStars:stars,favorite:(S.fav||[]).map(Number).includes(id),status:S.watchlist&&S.watchlist[id],watchedCount:Array.isArray(S.watchedEpisodes&&S.watchedEpisodes[id])?S.watchedEpisodes[id].length:0};
 }).filter(Boolean);
}
function recommendationExcludedIds(){
 var excluded=new Set([].concat(Object.keys(S.rate||{}),Object.keys(S.watchlist||{}),Object.keys(S.hist||{}),Object.keys(S.watchedEpisodes||{}),Object.keys(S.recommendationDismissed||{}),S.fav||[]).map(Number).filter(id=>Number.isFinite(id)&&id>0));
 recommendationLibrary().forEach(item=>{if(item.mal>0)excluded.add("mal:"+item.mal)});
 ["recent","ongoing","popular"].forEach(key=>(homeCollections&&homeCollections[key]||[]).forEach(item=>{if(Number(item.id)>0)excluded.add(Number(item.id));if(Number(item.mal)>0)excluded.add("mal:"+Number(item.mal));if(Number(item.shikiId)>0)excluded.add(1000000000+Number(item.shikiId))}));
 return excluded;
}
function recommendationSeeds(library){
 return library.filter(item=>item.shikiId>0&&(item.ratingStars>=4||item.favorite||item.watchedCount>0||item.status==="completed"||item.status==="watching"))
  .map(item=>({item:item,priority:(item.ratingStars>=4?item.ratingStars*2:0)+(item.favorite?3:0)+(item.status==="completed"?1.5:0)+(item.status==="watching"?1:0)+Math.min(2,item.watchedCount*0.15)}))
  .sort((a,b)=>b.priority-a.priority).slice(0,3).map(entry=>entry.item);
}
function renderRecommendationStarter(host,selected){
 if(!host)return;
 var choices=Array.isArray(selected)?selected:[];
 host.innerHTML=('<div class="recommendation-starter"><p>'+tr('Выбери до трёх жанров, чтобы настроить эту подборку.', 'Elige hasta tres géneros para personalizar tus recomendaciones.')+'</p><div class="recommendation-starter-genres">')+GN.map(genre=>'<button type="button" class="btn ghost'+(choices.includes(genre)?' active':'')+'" data-a="recommendation-genre" data-v="'+esc(genre)+'" aria-pressed="'+choices.includes(genre)+'">'+esc(genreLabel(genre))+'</button>').join("")+'</div><button type="button" class="btn" data-a="recommendation-start" '+(choices.length?'':'disabled')+('>'+tr('Показать аниме', 'Mostrar anime')+'</button></div>');
}
function recommendationCacheKey(profile,seeds){
 return (isSpanish()?"es|":"")+(profile.topGenres||[]).slice(0,3).map(item=>item.name).join(",")+"|"+seeds.map(item=>item.shikiId).join(",");
}
function readRecommendationPool(key){
 try{
  var cached=JSON.parse(localStorage.getItem("aw.recommendation.pool.v1")||"null");
  if(cached&&cached.key===key&&Date.now()-Number(cached.at)<6*60*60*1000&&Array.isArray(cached.items))return cached.items;
 }catch(error){}
 return null;
}
function writeRecommendationPool(key,items){
 try{
  var compact=items.slice(0,180).map(entry=>{
   var a=entry.anime||{};
   return {sourceType:entry.sourceType||"catalog",sourceTitle:entry.sourceTitle||"",anime:{id:Number(a.id),name:a.name||"",russian:a.russian||"",myanimelist_id:Number(a.myanimelist_id)||null,score:Number(a.score)||0,status:a.status||"",genres:Array.isArray(a.genres)?a.genres.map(g=>({name:g.name||"",russian:g.russian||""})):[],aired_on:a.aired_on||null,episodes:Number(a.episodes)||0,description:String(a.description||"").slice(0,500),kind:a.kind||""}};
  }).filter(entry=>entry.anime.id>0);
  localStorage.setItem("aw.recommendation.pool.v1",JSON.stringify({key:key,at:Date.now(),items:compact}));
 }catch(error){console.warn("[AniWatch] Recommendation pool cache unavailable:",error)}
}
async function loadHomeRecommendations(){
 var host=$("#recommendation-cards");
 if(!host||recommendationLoading)return;
 recommendationLoading=true;
 var request=++recommendationRequest;
 host.innerHTML=('<p class="m">'+tr('Загружаем подборку…', 'Cargando recomendaciones…')+'</p>');
 try{
  var library=recommendationLibrary(),raw=[],seeds=recommendationSeeds(library);
  var unknownLibrary=library.filter(item=>item.shikiId&&!item.genres.some(normalizeRecommendationGenre));
  var libraryGenres=await fetchAnimeGenresByIds(unknownLibrary.map(item=>item.shikiId));
  for(var item of unknownLibrary){
   var genres=libraryGenres.get(item.shikiId);
   if(genres?.length)item.genres=genres.map(genre=>genre.russian||genre.name);
  }
  var profile=buildTasteProfile(library,S.recommendationGenres||[]);
  var shelf=host.closest(".shelf");
  if(shelf)shelf.hidden=false;
  if(profile.usefulSignals<1||profile.topGenres.length<1){renderRecommendationStarter(host,S.recommendationGenres||[]);if(shelf)shelf.hidden=false;return}
  var cacheKey=recommendationCacheKey(profile,seeds),cached=readRecommendationPool(cacheKey);
  if(cached)raw=cached;
  else{
   var seen=new Map();
   function addCandidate(value,sourceType,sourceTitle){
    var anime=value&&value.anime?value.anime:value;
    var id=Number(anime&&anime.id);if(!Number.isInteger(id)||id<=0)return;
    var previous=seen.get(id);
    if(previous){if(previous.sourceType!=="similar"&&sourceType==="similar")seen.set(id,{anime:anime,sourceType:sourceType,sourceTitle:sourceTitle||""});return}
    var entry={anime:anime,sourceType:sourceType||"catalog",sourceTitle:sourceTitle||""};seen.set(id,entry);raw.push(entry);
   }
   // Similarity calls are bounded to the three strongest positive library signals.
   for(var seed of seeds){
    try{
     var similar=await fetchAnimeSimilar(seed.shikiId);
     (similar||[]).forEach(item=>addCandidate(item,"similar",seed.title));
    }catch(error){console.warn("[AniWatch] Similar-title recommendation request failed:",error)}
   }
   // Explore the three strongest preferred genres rather than only the first one.
   try{
    var genreRows=await fetchShikimoriGenreList(),wanted=(profile.topGenres||[]).slice(0,3);
    var genreIds=wanted.map(preference=>{
     var match=genreRows.find(g=>g&&g.kind==="genre"&&String(g.entry_type||"").toLowerCase()==="anime"&&[g.russian,g.name].some(name=>normalizeRecommendationGenre(name)===normalizeRecommendationGenre(preference.name)));
     return match&&String(match.id||"");
    }).filter(Boolean);
    for(var genreId of genreIds){
     try{var genreItems=await fetchCatalogPage({page:1,limit:35,order:"popularity",genre:genreId});(genreItems||[]).forEach(item=>addCandidate(item,"genre",""))}
     catch(error){console.warn("[AniWatch] Recommendation genre request failed:",error)}
    }
   }catch(error){console.warn("[AniWatch] Recommendation genres unavailable:",error)}
   if(raw.length<30){
    try{var popularItems=await fetchCatalogPage({page:1,limit:50,order:"popularity"});(popularItems||[]).forEach(item=>addCandidate(item,"catalog",""))}
    catch(error){console.warn("[AniWatch] Recommendation popularity fallback failed:",error)}
   }
   if(raw.length<18){
    try{var rankedItems=await fetchCatalogPage({page:1,limit:50,order:"ranked"});(rankedItems||[]).forEach(item=>addCandidate(item,"catalog",""))}
    catch(error){console.warn("[AniWatch] Recommendation ranking fallback failed:",error)}
   }
  }
  var unknownCandidates=raw.map(entry=>entry.anime).filter(anime=>anime&&!anime.genres?.some(genre=>normalizeRecommendationGenre(genre.russian||genre.name)));
  var candidateGenres=await fetchAnimeGenresByIds(unknownCandidates.map(anime=>Number(anime.id)));
  for(var anime of unknownCandidates){
   var knownGenres=candidateGenres.get(Number(anime.id));
   if(knownGenres?.length)anime.genres=knownGenres;
  }
  if(raw.length&&(!cached||candidateGenres.size))writeRecommendationPool(cacheKey,raw);
  if(request!==recommendationRequest||activePage()!=="home")return;
  var candidates=raw.map(entry=>{
   var anime=shikiToItem(entry.anime||entry);
   anime.recommendationSourceType=entry.sourceType||"catalog";
   anime.recommendationSourceTitle=entry.sourceTitle||"";
   return anime;
  }),excluded=recommendationExcludedIds();
  var ranked=rankRecommendations(candidates,profile,excluded,12,{translate:tr,genreLabel});
  if(!ranked.length){if(shelf)shelf.hidden=true;return}
  ranked.forEach(item=>{M[item.anime.id]=item.anime;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[item.anime.id]=item.anime});
  host.innerHTML=ranked.map(item=>'<div class="recommendation-item">'+card(item.anime)+'<p class="recommendation-reason">'+esc(item.reason)+'</p><button class="recommendation-dismiss" type="button" data-a="recommendation-dismiss" data-i="'+item.anime.id+('">'+tr('Не интересно', 'No me interesa')+'</button></div>')).join("");
  xshikiPosters(ranked.map(item=>item.anime)).catch(error=>console.warn("[AniWatch] Recommendation poster lookup failed:",error));
  sv();
 }catch(error){
  console.warn("[AniWatch] Recommendations unavailable:",error);
  if(request===recommendationRequest&&activePage()==="home")host.innerHTML=('<p class="m">'+tr('Не удалось загрузить рекомендации. Попробуй обновить главную позже.', 'No se pudieron cargar las recomendaciones. Vuelve a cargar la página más tarde.')+'</p>');
 }finally{recommendationLoading=false}
}
var rc;

function startInlineWatch(anime,episode){
 var available=availableEpCount(anime);if(available!==null&&Number(episode)>available){toast(tr("Эта серия ещё не вышла", "Este episodio aún no se ha estrenado"));return}
 var host=$("#inline-stream-player"),section=$("#inline-watch-section");if(!host||!section)return;
 if(INLINE_STREAM_PLAYER){INLINE_STREAM_PLAYER.destroy();INLINE_STREAM_PLAYER=null}
 section.hidden=false;
 var title=$("#inline-watch-title");if(title)title.textContent=displayTitle(anime)+tr(" · серия ", " · episodio ")+episode;var full=$("#inline-open-full");if(full)full.href=watchUrl(anime.id,episode);
 document.querySelectorAll(".episode-inline-play").forEach(b=>{b.classList.toggle("on",Number(b.dataset.v)===Number(episode));b.textContent=Number(b.dataset.v)===Number(episode)?"Ⅱ":"▶"});
 var inlineHistory=S.hist[anime.id],inlineResume=inlineHistory&&Number(inlineHistory.ep)===Number(episode)?inlineHistory:{};
 recordWatchEntry(anime,episode);
 var inlineWatchOwnerId=AUTH_USER&&AUTH_USER.id||null;INLINE_STREAM_PLAYER=mountStreamPlayer({root:host,anime,episode,resumeAt:Number(inlineResume.t)||0,resumeSpeed:Number(inlineResume.speed)||1,onEpisodeEnded:()=>{
  setEpisodeWatched(anime.id,episode,true);
  var nextEpisode=!S.room&&!isSpanish()?nextSolo(anime.id,episode,availableEpCount(anime),watchedFor(anime.id)):nextUnwatchedEpisode(anime,episode);
  var next=nextEpisode&&section.querySelector('.episode-inline-play[data-v="'+nextEpisode+'"]');
  if(nextEpisode){
   setAnimeHistory(anime.id,{ep:nextEpisode,t:0,duration:0,at:Date.now()});sv();
   if(next){next.classList.add("next-ready");toast(tr("Серия отмечена. Можно включить следующую.", "Episodio marcado. Ya puedes ver el siguiente."));}
   else toast(tr("Серия отмечена. Следующая доступная — ", "Episodio marcado. El siguiente disponible es el ")+nextEpisode+".");
  }else{
   clearAnimePlaybackHistory(anime.id);sv();
   toast(tr("Серия отмечена как просмотренная", "Episodio marcado como visto"));
  }
 },onWatchTime:(seconds,meta)=>recordWatchedTime(anime.id,seconds,meta,inlineWatchOwnerId),onPlayback:media=>{
  var now=Date.now(),time=Math.max(0,Number(media.time)||0);
  if(time>0){setAnimeHistory(anime.id,{ep:episode,t:time,duration:Math.max(0,Number(media.duration)||0),at:now,speed:Number(media.speed)||1});if(!startInlineWatch.lastSave||now-startInlineWatch.lastSave>=5000||!media.playing){startInlineWatch.lastSave=now;sv()}}
 }});
 section.scrollIntoView({behavior:"smooth",block:"start"});
}
var nextAiringRequest=0;
async function loadNextEpisode(d){
 var host=$("#next-episode-info");
 if(!host||!d)return;
 var request=++nextAiringRequest,cacheKey="",shikiId=Number(d.shikiId)||((Number(d.id)>=1000000000)?Number(d.id)-1000000000:0);
 try{
  if(!shikiId&&Number(d.mal)>0){
   cacheKey="aw-shiki-id-mal-"+Number(d.mal);
   try{var saved=JSON.parse(localStorage.getItem(cacheKey)||"null");if(saved&&Number(saved.id)>0&&Date.now()-Number(saved.at)<30*864e5)shikiId=Number(saved.id)}catch(e){}
   if(!shikiId){
    var names=[un(d.n),un(d.o)].filter((value,index,list)=>value&&list.indexOf(value)===index);
    for(var name of names){
     var matches=await fetchCatalogPage({query:name,page:1,limit:30,order:"popularity"});
     var exact=matches.find(item=>Number(item.mal_id||item.myanimelist_id)===Number(d.mal));
     if(exact){shikiId=Number(exact.id)||0;break}
    }
    if(shikiId&&cacheKey){try{localStorage.setItem(cacheKey,JSON.stringify({id:shikiId,at:Date.now()}))}catch(e){}}
   }
  }
  if(!shikiId)return;
  var detail=await fetchAnimeById(shikiId);
  if(request!==nextAiringRequest||!isRoute("title",d.id)||!document.getElementById("next-episode-info"))return;
  var at=detail&&detail.next_episode_at,episode=Number(detail&&detail.next_episode)||((Number(detail&&detail.episodes_aired)||0)+1);
  if(!at||!Number.isFinite(new Date(at).getTime())||!Number.isFinite(episode)||episode<1)return;
  var date=new Date(at),dateText=new Intl.DateTimeFormat(getLanguage(),{day:"numeric",month:"long",year:date.getFullYear()!==new Date().getFullYear()?"numeric":undefined}).format(date);
  var timeText=new Intl.DateTimeFormat(getLanguage(),{hour:"2-digit",minute:"2-digit"}).format(date);
  host.innerHTML=('<span class="next-episode-icon" aria-hidden="true">◷</span><span class="next-episode-copy"><small>'+tr('СЛЕДУЮЩАЯ СЕРИЯ · ', 'PRÓXIMO EPISODIO · '))+Math.floor(episode)+tr('-Я', '')+'</small><strong>'+dateText+' · '+timeText+'</strong></span>';
  host.hidden=false;
 }catch(error){if(request===nextAiringRequest)console.warn("[AniWatch] Shikimori next episode lookup failed:",error)}
}

var animeExtraPending={},animeExtraMemory={},kodikEpisodePending={},kodikEpisodeMemory={};
function safeAnimeMediaUrl(value,base){
 try{var u=new URL(String(value||""),base||location.href);if(u.protocol==="http:"&&u.hostname==="img.youtube.com")u.protocol="https:";return u.protocol==="https:"||u.protocol==="http:"?u.href:""}catch(e){return ""}
}
async function loadKodikEpisodes(d){
 if(!d)return;
 var cacheId=Number(d.shikiId)||Number(d.id);
 if(!cacheId)return;
 var apply=data=>{
  d.kodikEpisodeCount=Math.max(Number(d.e)||0,Number(data.total)||0);
  d.kodikAvailableEpisodes=Number(data.available)||0;
  d.kodikEpisodeNumbers=data.numbers||[];
  if(isRoute("title",d.id)){
   var count=$("#title-count");if(count)count.textContent=epTotal(d)>0?epTotal(d)+tr(" эпизодов", " episodios"):tr("Количество серий уточняется", "Número de episodios por confirmar");
   var list=$(".title-episodes .eps");if(list)list.innerHTML=eps(d,0,true);
   document.querySelectorAll('[data-episode-progress="'+d.id+'"]').forEach(el=>{el.textContent=watchedFor(d.id).length+" / "+(epTotal(d)||"—")+tr(" просмотрено", " vistos")});
  }else if(isRoute("watch",d.id)){
   var list=$(".watch-episodes .eps");if(list)list.innerHTML=eps(d,Number(routeArgs()[1])||1);
   document.querySelectorAll('[data-episode-progress="'+d.id+'"]').forEach(el=>{el.textContent=watchedFor(d.id).length+" / "+(epTotal(d)||"—")+tr(" просмотрено", " vistos")});
   var toolbarTotal=$(".watch-toolbar > div span");if(toolbarTotal)toolbarTotal.textContent=tr("из ", "de ")+(epTotal(d)||"?");
   if(P?.d===d)P.refreshSolo?.();
  }
 };
 if(kodikEpisodeMemory[cacheId]){apply(kodikEpisodeMemory[cacheId]);return}
 if(kodikEpisodePending[cacheId])return kodikEpisodePending[cacheId];
 kodikEpisodePending[cacheId]=(async()=>{
  var releases=await searchKodikAnime(d);
  var candidates=releases.map(item=>{
   var numbers=[];
   Object.entries(item&&item.seasons||{}).forEach(([seasonKey,season])=>{
    Object.entries(season&&season.episodes||{}).forEach(([key,value])=>{
     var n=Number(value&&(value.episode??value.number)||key);
     if(Number.isFinite(n)&&n>0)numbers.push(n);
    });
   });
   numbers=[...new Set(numbers)].sort((a,b)=>a-b);
   return {numbers,total:numbers.length?Math.max(...numbers):0};
  }).filter(x=>x.total>0).sort((a,b)=>b.total-a.total);
  if(!candidates.length)return;
  var best=candidates[0],data={total:best.total,available:best.total,numbers:best.numbers};
  kodikEpisodeMemory[cacheId]=data;apply(data);
 })().catch(error=>console.warn("[AniWatch] Kodik episode metadata unavailable:",error)).finally(()=>{delete kodikEpisodePending[cacheId]});
 return kodikEpisodePending[cacheId];
}
function renderAnimeDescription(d,description){
 var node=$("#td");if(!node||!isRoute("title",d.id))return;
 var value=cleanDesc(isSpanish()?(d.descriptionEs||d.dEs||""):description||"");
 node.textContent=value||tr("Описание пока недоступно.", "Aún no hay una sinopsis en español.");
 var expanded=value.length>260;
 node.classList.toggle("collapsed",expanded);
 var toggle=node.parentElement&&node.parentElement.querySelector(".desc-toggle");
 if(expanded&&!toggle){
  toggle=document.createElement("button");toggle.type="button";toggle.className="desc-toggle";toggle.dataset.a="desc";toggle.setAttribute("aria-expanded","false");toggle.textContent=tr("Читать полностью", "Leer más");
  node.insertAdjacentElement("afterend",toggle);
 }else if(!expanded&&toggle)toggle.remove();
}
function renderAnimeExtras(d,data){
 var host=$("#anime-extra-sections");if(!host||!isRoute("title",d.id))return;
 renderAnimeDescription(d,data.description);
 var videos=Array.isArray(data.videos)?data.videos:[];
 var screenshots=Array.isArray(data.screenshots)?data.screenshots:[];
 var scoreStats=Array.isArray(data.rates_scores_stats)?data.rates_scores_stats:[];
 var trailerKinds=["pv","character_trailer","cm","clip","episode_preview"];
 var trailer=videos.slice().sort((a,b)=>trailerKinds.indexOf(String(a.kind||"").toLowerCase())-trailerKinds.indexOf(String(b.kind||"").toLowerCase())).find(v=>trailerKinds.includes(String(v.kind||"").toLowerCase())&&safeAnimeMediaUrl(v.player_url||v.playerUrl||v.url));
 var videoHtml="";
 if(trailer){
  var trailerUrl=safeAnimeMediaUrl(trailer.player_url||trailer.playerUrl||trailer.url),trailerImage=safeAnimeMediaUrl(trailer.image_url||trailer.imageUrl);
  videoHtml=('<section class="anime-media-section"><div class="anime-media-heading"><h2>'+tr('Трейлер', 'Tráiler')+'</h2><span>'+tr('Нажми, чтобы увеличить', 'Pulsa para ampliar')+'</span></div><div class="anime-video-grid"><button type="button" class="anime-video-card" data-a="anime-media-open" data-src="')+esc(trailerUrl)+'" data-kind="video" data-title="'+esc(trailer.name||tr("Трейлер", "Tráiler"))+'">'+(trailerImage?'<img src="'+esc(trailerImage)+'" alt="" loading="lazy">':'<span class="anime-video-placeholder">▶</span>')+'<span class="anime-video-caption">'+esc(trailer.name||tr("Смотреть трейлер", "Ver tráiler"))+'</span><span class="anime-video-play">▶</span></button><a class="anime-trailer-open" href="'+esc(trailerUrl)+('" target="_blank" rel="noopener noreferrer">'+tr('Открыть трейлер ↗', 'Abrir tráiler ↗')+'</a></div></section>');
 }
 var ratingHtml="";
 if(scoreStats.length){
  var rows=scoreStats.map(x=>({score:Number(x.score)||0,count:Math.max(0,Number(x.count)||0)})).filter(x=>x.score>0&&x.count>0).sort((a,b)=>b.score-a.score).slice(0,10);
  var total=rows.reduce((sum,x)=>sum+x.count,0),max=Math.max(1,...rows.map(x=>x.count));
  if(rows.length)ratingHtml=('<section class="anime-rating-section"><div class="anime-media-heading"><h2>'+tr('Оценки зрителей', 'Valoraciones de la comunidad')+'</h2><span>')+total.toLocaleString(getLanguage())+(tr(' голосов', ' votos')+'</span></div><div class="anime-rating-layout"><div class="anime-rating-score"><b>')+(Number(data.score)||Number(d.r)||0).toFixed(1)+('</b><span>'+tr('средняя оценка', 'valoración media')+'</span></div><div class="anime-rating-bars">')+rows.map(x=>'<div class="anime-rating-row"><span>'+x.score+'</span><i><b style="width:'+Math.round(x.count/max*100)+'%"></b></i><small>'+x.count.toLocaleString("ru-RU")+'</small></div>').join("")+'</div></div></section>';
 }
 var shots=screenshots.map(x=>{
  if(typeof x==="string"){var url=safeAnimeMediaUrl(x);return{full:url,preview:url}}
  x=x||{};
  var full=safeAnimeMediaUrl(x.original||x.original_url||x.originalUrl||x.url||x.src||x.image_url||x.imageUrl,"https://shikimori.io/");
  var preview=safeAnimeMediaUrl(x.preview||x.x332||x.x166||x.preview_url||x.previewUrl||x.original||x.original_url||x.originalUrl||x.url||x.src||x.image_url||x.imageUrl,"https://shikimori.io/");
  return{full:full,preview:preview};
 }).filter(x=>x.full&&x.preview).slice(0,12);
 var shotHtml=shots.length?('<section class="anime-media-section"><div class="anime-media-heading"><h2>'+tr('Кадры', 'Capturas')+'</h2><span>')+shots.length+(tr(' · нажми, чтобы увеличить', ' · pulsa para ampliar')+'</span></div><div class="anime-screenshot-grid">')+shots.map((x,index)=>'<button type="button" class="anime-screenshot-card" data-a="anime-media-open" data-src="'+esc(x.full)+('" data-title="'+tr('Кадр ', 'Captura '))+(index+1)+'"><img src="'+esc(x.preview)+('" alt="'+tr('Кадр из аниме', 'Fotograma del anime')+'" loading="lazy"></button>')).join("")+'</div></section>':"";
 host.innerHTML=videoHtml+ratingHtml+shotHtml;
 host.hidden=!host.innerHTML;
}
function loadAnimeExtras(d){
 var host=$("#anime-extra-sections");if(!host)return;
 var cacheId=Number(d.shikiId)||Number(d.id),now=Date.now(),key="aw-anime-detail-v1-"+cacheId;
 if(animeExtraMemory[cacheId]&&typeof animeExtraMemory[cacheId].description==="string"){renderAnimeExtras(d,animeExtraMemory[cacheId]);return}
 try{
  var saved=JSON.parse(localStorage.getItem(key)||"null");
  if(saved&&now-Number(saved.at)<86400000&&saved.data&&typeof saved.data.description==="string"){animeExtraMemory[cacheId]=saved.data;renderAnimeExtras(d,saved.data);return}
 }catch(e){}
 if(animeExtraPending[cacheId])return;
 animeExtraPending[cacheId]=(async()=>{
  var id=Number(d.shikiId)||(Number(d.id)>=1000000000?Number(d.id)-1000000000:0);
  if(!id&&Number(d.mal)>0){
   try{
    var matches=await fetchCatalogPage({query:un(d.n),page:1,limit:50,order:"popularity"});
    var exact=matches.find(item=>Number(item.mal_id)===Number(d.mal));
    id=Number(exact&&exact.id)||0;
   }catch(resolveError){console.warn("[AniWatch] Shikimori ID resolution failed:",resolveError)}
  }
  if(!id){renderAnimeDescription(d,"");return}
  var raw=await fetchAnimeById(id);
  var screenshots=Array.isArray(raw.screenshots)?raw.screenshots.slice(0,16):[];
  var data={
   videos:Array.isArray(raw.videos)?raw.videos.slice(0,24):[],
   screenshots:screenshots,
   rates_scores_stats:Array.isArray(raw.rates_scores_stats)?raw.rates_scores_stats:(Array.isArray(raw.scores_stats)?raw.scores_stats:(Array.isArray(raw.scoresStats)?raw.scoresStats:[])),
   score:Number(raw.score)||Number(d.r)||0,
   description:cleanDesc(raw.description_html||raw.description||"")
  };
  animeExtraMemory[cacheId]=data;
  try{localStorage.setItem(key,JSON.stringify({at:Date.now(),data:data}))}catch(e){}
  renderAnimeExtras(d,data);
 })().catch(error=>console.warn("[AniWatch] Anime media metadata unavailable:",error)).finally(()=>{delete animeExtraPending[cacheId]});
}
async function loadAnimeGenres(anime){
 const shikiId=Number(anime&&anime.shikiId)||0;
 const container=app.querySelector(".title-tags");
 if(!shikiId||!container)return;
 try{
  const genres=await fetchDedicatedAnimeGenres(shikiId);
  if(!isRoute("title",anime.id)||!app.querySelector(".title-tags"))return;
  anime.g=genres;
  const target=app.querySelector(".title-tags");
  target.innerHTML=genres.length?genres.map(genre=>"<span>"+esc(genreLabel(genre))+"</span>").join(""):('<span class="genre-empty">'+tr('Жанры не указаны', 'Sin géneros indicados')+'</span>');
 }catch(error){console.warn("[AniWatch] Dedicated genre lookup failed:",error)}
}
V.title=p=>{
 var d=M[p[0]];if(!d)return renderMissing();
 document.title=displayTitle(d)+" — AniWatch";
 renderAnimePage({app,anime:d,state:S,lists:LISTS,cleanDescription:cleanDesc,escapeHtml:esc,background:bg,backdrop:bn,episodes:(anime,cur)=>eps(anime,cur,true),watchUrl});
 extra?.title(d.id);
 if(!S.room&&!isSpanish()&&d.s!=='Скоро'&&availableEpCount(d)!==0)replayLinks(d.id);
  applyAnimeTheme(d,d.ban||d.img);
 setupEpisodeNavigator(d);
 loadNextEpisode(d);loadAnimeGenres(d);loadAnimeExtras(d);loadKodikEpisodes(d);loadRelated(d)
};


function setupEpisodeNavigator(anime){
 var host=$("#episode-range-list"),input=$("#episode-jump");if(!host||!input)return;
 var total=epTotal(anime),watched=watchedFor(anime.id),last=Number(S.hist&&S.hist[anime.id]&&S.hist[anime.id].ep)|| (watched.length?Math.max(...watched):0);
 input.max=String(total||"");
 var ranges=[];for(var start=1;start<=total;start+=100){var end=Math.min(total,start+99);ranges.push('<button type="button" class="episode-range-btn" data-a="episode-range" data-from="'+start+'" data-to="'+end+'">'+start+'–'+end+'</button>')}
 host.innerHTML=ranges.join("");
 var target=last||1,from=Math.floor((target-1)/100)*100+1,to=Math.min(total,from+99);
 applyEpisodeRange(from,to);
}
function applyEpisodeRange(from,to){
 var items=document.querySelectorAll(".title-episodes .eps .episode-item");
 items.forEach(function(item,index){var number=index+1;item.hidden=number<from||number>to});
 document.querySelectorAll(".episode-range-btn").forEach(function(button){var active=Number(button.dataset.from)===from;button.classList.toggle("on",active);button.setAttribute("aria-pressed",String(active))});
 var host=$("#episode-range-list");if(host)host.dataset.activeFrom=String(from);
}
function jumpToEpisode(value,animeId){
 var anime=M[Number(animeId)]||M[routeArgs()[0]],n=Math.floor(Number(value));
 if(!anime||!Number.isFinite(n)||n<1||n>epTotal(anime)){toast(tr("Такого номера серии нет", "El episodio no existe"));return}
 var available=availableEpCount(anime);
 if(available!==null&&n>available){toast(tr("Эта серия ещё не вышла", "Este episodio aún no se ha estrenado"));return}
 location.href=watchUrl(anime.id,n);
}

var ROOM_CONNECTED=false,ROOM_LAST_SYNC=0,STREAM_PLAYER=null,INLINE_STREAM_PLAYER=null,ROOM_CLOCK_OFFSET=0,ROOM_CLOCK_READY=false,ROOM_CLOCK_TIMER=null,ROOM_CLOCK_ID=Math.random().toString(36).slice(2);
function syncCurrentVoicePreference(){if(P?.replay)return;var voice=P&&S.hist&&S.hist[P.d.id]&&S.hist[P.d.id].voice;if(!voice||!["kodik","liberty"].includes(voice.provider)||!voice.id||!STREAM_PLAYER||!STREAM_PLAYER.syncTranslation)return;var media=STREAM_PLAYER.getPlaybackState?STREAM_PLAYER.getPlaybackState():{time:P.t||0,duration:0,playing:!!P.on,speed:P.sp||1};STREAM_PLAYER.syncTranslation(voice.id,media,voice.provider).then(changed=>{if(changed&&STREAM_PLAYER&&STREAM_PLAYER.syncPlayback)STREAM_PLAYER.syncPlayback(media)}).catch(error=>console.warn("[AniWatch] Cloud voice preference restore failed:",error))}
function broadcastPlayback(type){
 if(!ROOM_CONNECTED||!P||STREAM_PLAYER?.supportsRoomSync?.()===false)return;
 var media=STREAM_PLAYER&&STREAM_PLAYER.getPlaybackState?STREAM_PLAYER.getPlaybackState():null;
 var state=media||{time:P.t,playing:P.on,speed:P.sp||1};
 sendRoomEvent(type||"playback",{animeId:P.d.id,episode:P.n,time:state.time,duration:state.duration,playing:state.playing,speed:state.speed,translationId:state.translationId??null,translationTitle:state.translationTitle||"",host:true}).catch(e=>console.warn("[AniWatch] Playback broadcast failed:",e))
}
function connectWatchParty(){
 ROOM_CONNECTED=false;
 var status=$("#room-status"),online=$("#room-online");
 if(status)status.textContent=tr("Подключение…", "Conectando…");
 connectRoom(S.room,{name:S.name||tr("Гость", "Invitado"),host:!!S.roomHost,
  onStatus:(state,error)=>{if(status)status.textContent=state==="connected"?tr("На связи", "En línea"):tr("Нет связи", "Sin conexión");if(state==="error")console.warn("[AniWatch] Room status:",error)},
  onPresence:presence=>{var users=Object.values(presence||{}).flat(),count=users.length,hostOnline=users.some(user=>user&&user.host);if(online)online.textContent=count+" "+(count===1?tr("участник", "participante"):count<5?tr("участника", "participantes"):tr("участников", "participantes"));if(status)status.textContent=S.roomHost?tr("Вы ведущий", "Eres el anfitrión"):hostOnline?tr("Ведущий на связи", "Anfitrión conectado"):tr("Ожидание ведущего", "Esperando al anfitrión")},
  onEvent:payload=>{
   if(String(payload.type).startsWith("ax-")){extra?.play.receive(payload);return}
   if(payload.type==="clock-ping"&&S.roomHost){sendRoomEvent("clock-pong",{echo:Number(payload.clientTime)||0,hostTime:Date.now(),pingId:payload.pingId,host:true}).catch(()=>{});return}
   if(payload.type==="clock-pong"&&!S.roomHost&&payload.pingId===ROOM_CLOCK_ID){var receivedAt=Date.now(),sentAt=Number(payload.echo)||receivedAt,hostAt=Number(payload.hostTime)||receivedAt;if(receivedAt>=sentAt&&receivedAt-sentAt<5000){ROOM_CLOCK_OFFSET=hostAt-((sentAt+receivedAt)/2);ROOM_CLOCK_READY=true}return}
   if(payload.type==="request-state"&&S.roomHost){broadcastPlayback("state");return}
   if(payload.type==="chat"){var empty=$("#ms .chat-empty");if(empty)empty.remove();msg(payload.name||tr("Гость", "Invitado"),String(payload.text||"").slice(0,500));return}
   if(payload.type==="episode-change"||payload.type==="translation-change"||payload.type==="state"||payload.type==="playback"){
    if(S.roomHost||!payload.host||!P||!payload.animeId)return;
    if(Number(payload.animeId)!==Number(P.d.id)||Number(payload.episode)!==Number(P.n)){
     var target=watchUrl(Number(payload.animeId),Number(payload.episode)||1)+"&room="+encodeURIComponent(S.room);
     if(location.href.indexOf(target.split("#")[0])<0)location.href=target;
     return;
    }
    var hostNow=Date.now()+(ROOM_CLOCK_READY?ROOM_CLOCK_OFFSET:0),drift=Math.max(0,(hostNow-Number(payload.sentAt||hostNow))/1000);
    P.t=Math.max(0,Number(payload.time)||0)+(payload.playing?drift*(Number(payload.speed)||1):0);
    P.on=!!payload.playing;P.sp=Number(payload.speed)||1;
    var roomMedia={time:P.t,duration:Number(payload.duration)||0,playing:P.on,speed:P.sp};
    if(payload.translationId&&STREAM_PLAYER&&STREAM_PLAYER.syncTranslation){
     STREAM_PLAYER.syncTranslation(payload.translationId,roomMedia).then(function(changed){
      if(changed&&STREAM_PLAYER&&STREAM_PLAYER.syncPlayback)STREAM_PLAYER.syncPlayback(roomMedia);
     }).catch(function(error){console.warn("[AniWatch] Room translation sync failed:",error)});
    }else if(STREAM_PLAYER&&STREAM_PLAYER.syncPlayback)STREAM_PLAYER.syncPlayback(roomMedia);
    var speed=$("#sp");if(speed)speed.textContent=P.sp+"×";
   }
  }
 }).then(()=>{
  ROOM_CONNECTED=true;ROOM_LAST_SYNC=Date.now();
  if(ROOM_CLOCK_TIMER)clearInterval(ROOM_CLOCK_TIMER);
  if(!S.roomHost){var pingClock=()=>{if(ROOM_CONNECTED)sendRoomEvent("clock-ping",{clientTime:Date.now(),pingId:ROOM_CLOCK_ID}).catch(()=>{})};pingClock();ROOM_CLOCK_TIMER=setInterval(pingClock,5000)}else{ROOM_CLOCK_OFFSET=0;ROOM_CLOCK_READY=true}
  var empty=$("#ms .chat-empty");if(empty)empty.remove();
  msg("AniWatch",tr("Вы подключились к комнате.", "Te has conectado a la sala."));
  if(S.roomHost)broadcastPlayback("state");
  else sendRoomEvent("request-state",{name:S.name||tr("Гость", "Invitado")}).catch(()=>{});
 }).catch(error=>{ROOM_CONNECTED=false;if(status)status.textContent=tr("Не удалось подключиться", "No se pudo conectar");console.error("[AniWatch] Room connect failed:",error);toast(tr("Не удалось подключиться к комнате", "No se pudo conectar a la sala"))});
}
function tick(s){if(!P||P.replay)return;P.t=Math.min(DUR,P.t+s);if(P.t>=DUR){P.on=false;return nextEp()}
 var tc=$("#tc"),pg=$("#pg"),pl=$(".play");if(!tc||!pg||!pl)return;tc.textContent=fm(P.t);pg.style.width=P.t/DUR*100+"%";pl.textContent=P.on?"❚❚":"▶";if(s){setAnimeHistory(P.d.id,{ep:P.n,t:P.t,at:Date.now()});if(!tick.l||Date.now()-tick.l>5000){tick.l=Date.now();sv()}}
 if(P.on&&ROOM_CONNECTED&&Date.now()-ROOM_LAST_SYNC>8000){ROOM_LAST_SYNC=Date.now();broadcastPlayback("playback")}}
function pauseSave(){if(P?.replay)return;if(P&&!P.on&&P.t>0){setAnimeHistory(P.d.id,{ep:P.n,t:P.t,at:Date.now()});sv()}}
function nextEp(){var d=P.d,n=P.n,tot=epTotal(d);setEpisodeWatched(d.id,n,true);if(n<tot){setAnimeHistory(d.id,{ep:n+1,t:0,at:Date.now()});sv();try{sessionStorage.setItem("aw.ap","1")}catch(e){}location.href=watchUrl(d.id,n+1)}else if(!tot){setAnimeHistory(d.id,{ep:n,t:0,at:Date.now()});sv();toast(tr("Серия закончилась", "El episodio ha terminado"));$(".play").textContent="▶"}else{clearAnimePlaybackHistory(d.id);sv();toast(tr("Тайтл досмотрен 🎉", "Has terminado de ver el anime 🎉"));$(".play").textContent="▶"}}
V.watch=p=>{
 var d=M[p[0]];if(!d)return renderMissing();
 loadKodikEpisodes(d);
 var queryRoom=new URLSearchParams(location.search).get("room");
 if(queryRoom){var normalized=queryRoom.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12),guestInvite=new URLSearchParams(location.search).get("guest")==="1",roomChanged=S.room!==normalized;if(roomChanged||guestInvite){S.room=normalized;if(roomChanged||guestInvite)S.roomHost=false;S.roomAnime=d.id;sv()}}
 var n=Math.max(p[1]||1,1),h=S.hist[d.id],available=availableEpCount(d);if(epTotal(d)>0)n=Math.min(n,epTotal(d));if(available!==null&&n>available){document.title=displayTitle(d)+tr(" · серия ещё не вышла — AniWatch", " · episodio aún no publicado — AniWatch");app.innerHTML=('<section class="offline-state"><div class="eyebrow">'+tr('СКОРО', 'PRÓXIMAMENTE')+'</div><h1>'+tr('Эта серия ещё не вышла', 'Este episodio aún no se ha estrenado')+'</h1><p>'+tr('Сейчас доступно ', 'Ahora mismo hay '))+available+tr(' серий. Вернись позже, когда выйдет серия ', ' episodios disponibles. Vuelve cuando se estrene el episodio ')+n+'.</p><a class="btn" href="'+titleUrl(d.id)+('">'+tr('Вернуться к аниме', 'Volver al anime')+'</a></section>');return}document.title=displayTitle(d)+tr(" · серия ", " · episodio ")+n+" — AniWatch";
 var inRoom=!!S.room;if(inRoom){S.roomAnime=d.id;S.roomEpisode=n;sv()}
 var solo=!inRoom&&!isSpanish(),replay=solo&&new URLSearchParams(location.search).get("replay")==="1",finished=false;
 if(replay){
  h=replayPosition(d.id);
  var addr=new URL(location.href);
  if(addr.searchParams.has("restart")){h=null;addr.searchParams.delete("restart");history.replaceState(history.state,"",addr)}
 }
 P={replay,d:d,n:n,t:h&&h.ep==n?h.t:0,on:readAutoplay(),sp:h&&h.ep==n&&Number(h.speed)>0?Number(h.speed):1};
 // External iframe players cannot expose playback events; save the selected title/episode without inventing a time or percentage.
 const partner=inRoom&&extra?.pair.session();
 const params=new URLSearchParams(location.search);
 const jump=Number(params.get("at"));
 const selectedVoice=solo&&/^\d{1,12}$/.test(params.get("voice")||"")?{provider:"kodik",id:params.get("voice")}:null;
 if(partner)P.t=partner.id===d.id&&partner.ep===n?partner.t:0;
 if(solo&&params.has("at")&&Number.isFinite(jump)&&jump>=0&&jump<=86400)P.t=jump;
 if(replay)saveReplay(d.id,n,P.t);else if(!partner)recordWatchEntry(d,n);
 renderWatchPage({app,anime:d,episode:n,inRoom,state:S,escapeHtml:esc,backdrop:bn,episodes:eps,episodeTotal:epTotal});
 extra?.play.attach(d,n,inRoom,replay);
 if(solo)P.refreshSolo=soloControls(d.id,n,()=>availableEpCount(d),replay);
 var historySaveAt=0;
 var playbackOwnerId=AUTH_USER&&AUTH_USER.id||null;STREAM_PLAYER=mountStreamPlayer({root:$("#stream-player"),anime:d,episode:n,inRoom,resumeAt:P.t,resumeSpeed:P.sp,preferredVoice:selectedVoice||S.hist[d.id]?.voice||null,onEpisodeChange:async change=>{if(!inRoom||!S.roomHost||!change||!Number(change.episode)||Number(change.episode)===n)return;var next=Math.floor(Number(change.episode));await sendRoomEvent("episode-change",{animeId:d.id,episode:next,host:true});location.href=watchUrl(d.id,next)+"&room="+encodeURIComponent(S.room)},onTranslationChange:change=>{if(replay||!change)return;var voiceId=change.translationId??change.voiceId;if(!voiceId)return;if(!partner)setAnimeHistory(d.id,{voice:{provider:String(change.provider||"kodik"),id:String(voiceId),title:String(change.title||""),updatedAt:Date.now()}});sv();if(!inRoom||!S.roomHost||!change.translationId)return;sendRoomEvent("translation-change",{animeId:d.id,episode:n,translationId:change.translationId,translationTitle:change.title||"",time:change.time,duration:change.duration,playing:change.playing,speed:change.speed,host:true}).catch(error=>console.warn("[AniWatch] Room translation broadcast failed:",error))},onReady:()=>{if(!selectedVoice&&!partner)syncCurrentVoicePreference();if(inRoom){if(S.roomHost)broadcastPlayback("state");else sendRoomEvent("request-state",{name:S.name||tr("Гость", "Invitado")}).catch(()=>{})}},onEpisodeEnded:async()=>{
  if(finished)return;
  finished=true;
  var nextEpisode=solo?nextSolo(d.id,n,availableEpCount(d),watchedFor(d.id),replay):nextUnwatchedEpisode(d,n);
  if(partner)nextEpisode=n<availableEpCount(d)?n+1:null;
  const auto=(extra?.play.limit(nextEpisode)??(S.autoNextEpisode!==false));
  if(partner){
   await Promise.race([extra.pair.progress(d.id,nextEpisode||n,0,true),new Promise(resolve=>setTimeout(resolve,1500))]);
   if(S.roomHost&&nextEpisode&&auto){await sendRoomEvent('episode-change',{host:true,animeId:d.id,episode:nextEpisode}).catch(()=>{});location.href=watchUrl(d.id,nextEpisode)}
   return;
  }
  if(replay){
   saveReplay(d.id,nextEpisode,0);
   if(nextEpisode&&auto){
    try{sessionStorage.setItem("aw.ap","1")}catch(e){}
    location.href=watchUrl(d.id,nextEpisode);
   }else toast(nextEpisode?"Повтор приостановлен. Следующая серия — "+nextEpisode:"Повтор завершён");
   return;
  }
  setEpisodeWatched(d.id,n,true);if(nextEpisode&&auto){setAnimeHistory(d.id,{ep:nextEpisode,t:0,duration:0,at:Date.now(),speed:P.sp||1});sv();try{sessionStorage.setItem("aw.ap","1")}catch(e){}setTimeout(()=>{location.href=watchUrl(d.id,nextEpisode)+(inRoom?"&room="+encodeURIComponent(S.room):"")},250)}else{if(nextEpisode)setAnimeHistory(d.id,{ep:nextEpisode,t:0,duration:0,at:Date.now(),speed:P.sp||1});else clearAnimePlaybackHistory(d.id);sv();toast(nextEpisode?tr("Серия завершена. Автопереход отключён.", "Episodio terminado. El salto automático está desactivado."):tr("Серия завершена", "Episodio terminado"))}},onWatchTime:(seconds,meta)=>recordWatchedTime(d.id,seconds,meta,playbackOwnerId),onPlayback:media=>{
  if(finished)return;
  extra?.play.checkpoint(media);
  if(partner){
   if(S.roomHost&&ROOM_CONNECTED&&Date.now()-ROOM_LAST_SYNC>=650){ROOM_LAST_SYNC=Date.now();broadcastPlayback("playback")}
   return;
  }
  // Save real HTML5 player progress; the legacy custom-player tick is not used here.
  var now=Date.now(),time=Math.max(0,Number(media.time)||0);
  if(time>0){
   if(replay){
    if(!finished&&(now-historySaveAt>=5000||!media.playing)){historySaveAt=now;saveReplay(d.id,n,time)}
    return;
   }
   setAnimeHistory(d.id,{ep:n,t:time,duration:Math.max(0,Number(media.duration)||0),at:now,speed:Number(media.speed)||1});
   P.t=time;P.on=!!media.playing;P.sp=Number(media.speed)||1;
   if(now-historySaveAt>=5000||!media.playing){historySaveAt=now;sv()}
  }
  if(!ROOM_CONNECTED||!S.roomHost)return;
  if(now-ROOM_LAST_SYNC<650&&media.playing)return;ROOM_LAST_SYNC=now;
  sendRoomEvent("playback",{animeId:d.id,episode:n,time:media.time,duration:media.duration,playing:media.playing,speed:media.speed,translationId:media.translationId??null,translationTitle:media.translationTitle||"",host:true}).catch(e=>console.warn("[AniWatch] Player sync failed:",e));
 }});
 loadBanner(d);
 if(inRoom)connectWatchParty();
};

async function loadTogetherView(){
 var request=++socialLoadRequest;
 app.innerHTML=('<p class="empty">'+tr('Загружаем друзей и приглашения…', 'Cargando amigos e invitaciones…')+'</p>');
 try{
  if(!AUTH_USER){var auth=await initializeSupabaseAuth();AUTH_USER=auth.user;if(AUTH_USER){S=await restoreCloudState(S,AUTH_USER.id);saveLocalState(S,M)}}
  if(request!==socialLoadRequest||activePage()!=="together")return;
  if(!AUTH_USER){
   if(socialChannelCleanup){socialChannelCleanup();socialChannelCleanup=null}
   renderTogetherPage({app,state:S,animeList:D.filter(d=>!extra?.hidden(d.id)),escapeHtml:esc,user:null,social:null});
   return;
  }
  // Subscribe before reading the snapshot so changes cannot be lost between
  // the initial query and the Realtime connection.
  if(socialChannelCleanup){socialChannelCleanup();socialChannelCleanup=null}
  var requestCleanup=null;
  try{
   requestCleanup=await subscribeSocialUpdates(AUTH_USER.id,()=>{
    if(activePage()!=="together"||socialRefreshPending)return;
    socialRefreshPending=true;
    setTimeout(()=>{socialRefreshPending=false;if(activePage()==="together")loadTogetherView()},350);
   });
  }catch(realtimeError){
   console.warn("[AniWatch] Social Realtime unavailable; manual refresh remains available:",realtimeError);
  }
  if(request!==socialLoadRequest||activePage()!=="together"){
   if(requestCleanup)requestCleanup();
   return;
  }
  socialChannelCleanup=requestCleanup;
  var social=await loadSocialHub(AUTH_USER.id);
  if(request!==socialLoadRequest||activePage()!=="together")return;
  renderTogetherPage({app,state:S,animeList:D.filter(d=>!extra?.hidden(d.id)),escapeHtml:esc,user:AUTH_USER,social});extra?.together();
 }catch(error){
  console.error("[AniWatch] Social hub failed:",error);
  if(request===socialLoadRequest&&activePage()==="together")renderTogetherPage({app,state:S,animeList:D.filter(d=>!extra?.hidden(d.id)),escapeHtml:esc,user:AUTH_USER,social:{friends:[],incomingRequests:[],outgoingRequests:[],incomingInvites:[],outgoingInvites:[]},error:error.message||tr("Не удалось загрузить друзей.", "No se pudieron cargar los amigos.")});
 }
}
V.together=()=>loadTogetherView();
async function openRoomInvitePanel(){
 var panel=$("#room-invite-panel"),host=$("#room-invite-friend-list");
 if(!panel||!host)return;
 if(panel.hidden===false){panel.hidden=true;return}
 if(!AUTH_USER){try{var auth=await initializeSupabaseAuth();AUTH_USER=auth.user;if(AUTH_USER)S=await restoreCloudState(S,AUTH_USER.id)}catch(error){console.warn("[AniWatch] Auth refresh failed:",error)}}
 if(!AUTH_USER){openAuthModal();toast(tr("Войди в аккаунт, чтобы приглашать друзей", "Inicia sesión para invitar a amigos"));return}
 panel.hidden=false;host.innerHTML=('<p class="social-empty">'+tr('Загружаем друзей…', 'Cargando amigos…')+'</p>');
 try{
  var social=await loadSocialHub(AUTH_USER.id);
  if(!P||!S.room){host.innerHTML=('<p class="social-empty">'+tr('Комната больше не активна. Создай новую.', 'La sala ya no está activa. Crea una nueva.')+'</p>');return}
  host.innerHTML=social.friends.length?social.friends.map(friend=>{
   var avatar=friend.avatar_url&&/^https:\/\//i.test(friend.avatar_url)?'<img src="'+esc(friend.avatar_url)+'" alt="">':'<span>'+esc(String(friend.username||"?").slice(0,1).toUpperCase())+'</span>';
   return '<article class="social-person"><div class="social-avatar">'+avatar+'</div><div class="social-person-info"><b>'+esc(friend.username)+('</b><small>'+tr('Друг', 'Amigo')+'</small></div><button class="btn" type="button" data-a="room-send-invite" data-id="')+esc(friend.id)+('">'+tr('Пригласить', 'Invitar')+'</button></article>');
  }).join(""):('<p class="social-empty">'+tr('У тебя пока нет друзей. Добавь их во вкладке «Вместе».', 'Aún no tienes amigos. Añádelos desde la pestaña «Amigos».')+'</p>');
 }catch(error){host.innerHTML='<p class="social-error">'+esc(error.message||tr("Не удалось загрузить друзей.", "No se pudieron cargar los amigos."))+'</p>'}
}
async function searchCatalog(params){
 var results=await fetchCatalogPage(params);
 if(!isSpanish()||results.length||params.page>1||params.genre||params.format||params.status)return results;
 var ids=spanishTitleIds(params.query,Math.min(params.limit||50,20));
 if(!ids.length)return results;
 try{
  // Resolve only results with a verified MAL ID. A matching numeric Shikimori ID alone is insufficient.
  var candidates=await fetchAnimePostersByIds(ids);
  var byMal=new Map(candidates.filter(item=>ids.includes(Number(item.malId))).map(item=>[Number(item.malId),Number(item.id)]));
  var records=await fetchAnimeByIds(ids.map(id=>byMal.get(id)).filter(Boolean));
  var byId=new Map(records.map(item=>[Number(item.id),item]));
  return ids.flatMap(id=>{
   var item=byId.get(byMal.get(id));
   return item?[{...item,myanimelist_id:id}]:[];
  });
 }catch(error){
  console.warn("[AniWatch] Spanish title search unavailable:",error);
  return results;
 }
}
async function searchCollectionAnime(query){
 var host=$("#collection-anime-search-results"),q=String(query||"").trim(),request=++collectionSearchRequest;if(!host)return;
 if(q.length<2){host.innerHTML=('<p class="profile-hint">'+tr('Введи минимум 2 символа для поиска.', 'Escribe al menos dos caracteres para buscar.')+'</p>');return}
 host.innerHTML=('<p class="profile-hint">'+tr('Ищем аниме…', 'Buscando anime…')+'</p>');
 try{
  var raw=await searchCatalog({query:q,page:1,limit:30,order:"popularity"});
  if(request!==collectionSearchRequest||!$("#collection-anime-search-results"))return;
  var list=(Array.isArray(raw)?raw:[]).map(shikiToItem).filter(x=>x&&Number(x.shikiId)>0);
  list.forEach(d=>{M[d.id]=d;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[d.id]=d});
  await xshikiPosters(list);if(request!==collectionSearchRequest)return;host=$("#collection-anime-search-results");if(!host)return;
  host.innerHTML=list.length?list.map(d=>'<article class="collection-search-result"><div class="collection-search-poster">'+(shikiImageUrl(d.img)?'<img src="'+esc(d.img)+'" alt="" loading="lazy">':'<span>AW</span>')+'</div><div class="collection-search-info"><b>'+esc(displayTitle(d))+'</b><small>'+esc(d.y||tr("Год неизвестен", "Año desconocido"))+' · '+esc((d.g||[]).slice(0,2).map(genreLabel).join(", "))+'</small></div><button type="button" class="btn collection-search-add" data-a="collection-add-search-item" data-id="'+d.id+('">'+tr('Добавить', 'Añadir')+'</button></article>')).join(""):('<p class="profile-hint">'+tr('Ничего не найдено. Попробуй другое название.', 'No se encontraron resultados. Prueba con otro título.')+'</p>');
 }catch(error){if(request!==collectionSearchRequest)return;console.warn("[AniWatch] Collection anime search failed:",error);host.innerHTML=('<p class="profile-hint">'+tr('Не удалось выполнить поиск. Попробуй ещё раз.', 'No se pudo realizar la búsqueda. Inténtalo de nuevo.')+'</p>')}
}
async function loadCollectionsView(params){
 app.innerHTML=('<p class="empty">'+tr('Загружаем коллекции…', 'Cargando colecciones…')+'</p>');
 try{
  var id=params&&params[0],currentUserId=AUTH_USER?.id||null;
  if(id){var detail=await getCollection(id);detail.items.forEach(item=>{if(item.anime_data&&!M[item.anime_id])M[item.anime_id]=item.anime_data});renderCollectionsPage({app,detail:{...detail,items:detail.items.filter(i=>!extra?.hidden(i.anime_id))},user:AUTH_USER,animeList:Object.values(M).filter(d=>!extra?.hidden(d.id)),currentUserId});xshikiPosters(detail.items.map(item=>M[item.anime_id]).filter(Boolean));}
  else{var collections=await listCollections(currentUserId);renderCollectionsPage({app,collections,user:AUTH_USER,animeList:Object.values(M).filter(d=>!extra?.hidden(d.id)),currentUserId});}
 }catch(error){console.error("[AniWatch] Collections load failed:",error);app.innerHTML=('<section class="offline-state"><h1>'+tr('Не удалось загрузить коллекции', 'No se pudieron cargar las colecciones')+'</h1><p>'+tr('Проверь подключение и попробуй ещё раз.', 'Comprueba tu conexión e inténtalo de nuevo.')+'</p><button class="btn" data-a="collections-reload">'+tr('Повторить', 'Reintentar')+'</button></section>')}
}
V.collections=loadCollectionsView;
function collectionPosterItems(){
 var ids=new Set([...(S.fav||[]).map(Number)]),raw=S.watchlist||{};
 if(Array.isArray(raw))raw.forEach(item=>{var id=Number(item&&(item.id??item.anime_id??item.animeId));if(id>0)ids.add(id)});
 else Object.keys(raw).forEach(id=>{if(Number(id)>0)ids.add(Number(id))});
 return [...ids].map(id=>M[id]||S.shikiAnime&&S.shikiAnime[id]).filter(Boolean);
}
V.favorites=()=>{renderFavorites({app,state:S,mediaMap:M,card:d=>card(d,animeProgress(d))});extra?.list();xshikiPosters(collectionPosterItems()).catch(error=>console.warn("[AniWatch] Collection poster enrichment failed:",error))};
async function refreshMyListFromCloud(){
 if(!AUTH_USER)return;
 if(myListCloudPromise)return myListCloudPromise;
 var userId=AUTH_USER.id;
 myListCloudPromise=(async()=>{
  var merged=await restoreCloudState(S,userId);
  if(!AUTH_USER||AUTH_USER.id!==userId)return;
  S=merged;
  await xhyd();
  saveLocalState(S,M);
  myListCloudAt=Date.now();
 })().finally(()=>{myListCloudPromise=null});
 return myListCloudPromise;
}
V.mylist=()=>{
 var request=++myListRenderRequest;
 var render=()=>{
  if(request!==myListRenderRequest||activePage()!=="mylist")return;
  renderMyList({app,state:S,mediaMap:M,filters:F,lists:LISTS,card:d=>card(d,animeProgress(d))});extra?.list();
  xshikiPosters(collectionPosterItems()).catch(error=>console.warn("[AniWatch] Collection poster enrichment failed:",error));
 };
 if(!AUTH_USER||Date.now()-myListCloudAt<15000){render();return}
 render();
 var syncNotice=app.querySelector(".personal-list-page");
 if(syncNotice)syncNotice.insertAdjacentHTML("afterbegin",('<p class="empty" role="status">'+tr('Обновляем списки из аккаунта…', 'Actualizando las listas de tu cuenta…')+'</p>'));
 refreshMyListFromCloud().then(render).catch(error=>{
  console.error("[AniWatch] My Lists cloud load failed:",error);
  if(request!==myListRenderRequest||activePage()!=="mylist")return;
  render();
  var page=app.querySelector(".personal-list-page");
  if(page)page.insertAdjacentHTML("afterbegin",('<p class="empty" role="status">'+tr('Не удалось обновить данные из БД. Ниже показан сохранённый локальный снимок. ', 'No se pudieron actualizar los datos. Se muestra la última copia de este dispositivo. ')+'<button class="btn ghost" type="button" data-a="mylist-reload">'+tr('Повторить загрузку', 'Reintentar')+'</button></p>'));
 });
};
var calendarLoadRequest=0,calendarItems=[],calendarFollows={},calendarFilter="all",calendarSelectedDate="",calendarPushState={supported:false,enabled:false};
 function calendarPosterModels(items){
  return (items||[]).map(item=>{
   var shikiId=Number(item.shikimoriId),id=1000000000+shikiId;
   if(!Number.isInteger(shikiId)||shikiId<=0)return null;
   var d=M[id]||(S.shikiAnime&&S.shikiAnime[id]);
   if(!d){
    d={id,shikiId,source:"shikimori",mal:Number(item.malId)||null,n:String(item.title||"Без названия"),o:String(item.originalTitle||""),g:["Аниме"],y:Number(item.year)||0,r:0,e:0,s:"Онгоинг",d:"",c:["#7c3aed","#0f0f1a"],img:shikiImageUrl(item.poster),ban:"",kind:String(item.type||"").toLowerCase()};
   }else if(!shikiImageUrl(d.img)&&item.poster)d.img=shikiImageUrl(item.poster);
   if(!d.o&&item.originalTitle)d.o=esc(item.originalTitle);
   if(!Number(d.mal)&&Number(item.malId)>0)d.mal=Number(item.malId);
   d.shikiId=shikiId;d.source=d.source||"shikimori";
   M[id]=d;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[id]=d;
   return {item,d};
  }).filter(Boolean);
 }
 function calendarLibraryIds(){
  var ids=new Set((S.fav||[]).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0)),watch=S.watchlist||{};
  if(Array.isArray(watch))watch.forEach(item=>{var id=Number(item&&(item.id??item.anime_id??item.animeId));if(id>0)ids.add(id)});
  else Object.keys(watch).forEach(key=>{var id=Number(key);if(id>0)ids.add(id)});
  var shiki=new Set(),mal=new Set();
  ids.forEach(id=>{
   var d=M[id]||(S.shikiAnime&&S.shikiAnime[id]);
   var shikiId=Number(d&&d.shikiId)||(id>=1000000000?id-1000000000:0),malId=Number(d&&d.mal)||0;
   if(shikiId>0)shiki.add(shikiId);
   if(malId>0)mal.add(malId);
  });
  return {shiki:[...shiki],mal:[...mal]};
 }
 function renderCalendarCurrent(){
  var library=calendarLibraryIds();
  renderCalendarPage({app,items:calendarItems.filter(item=>!extra?.hidden(1000000000+Number(item.shikimoriId))),filter:calendarFilter,selectedDate:calendarSelectedDate,libraryShikiIds:library.shiki,libraryMalIds:library.mal,follows:calendarFollows,loggedIn:!!AUTH_USER,pushState:calendarPushState});
 }
 async function loadCalendarFollowState(){
  if(AUTH_USER){
   try{
    var localFollows={...(S.calendarFollows||{})},cloudFollows=await loadCalendarFollows(AUTH_USER.id);
    for(var id of Object.keys(localFollows))if(!cloudFollows[id])await saveCalendarFollow(AUTH_USER.id,id,true);
    calendarFollows=await loadCalendarFollows(AUTH_USER.id);
    if(Object.keys(localFollows).length){S.calendarFollows={};saveLocalState(S,M)}
    return;
   }catch(error){console.warn("[AniWatch] Calendar follows could not be loaded:",error)}
  }
  calendarFollows={...(S.calendarFollows||{})};
 }
 async function loadCalendar(force=false){
  var request=++calendarLoadRequest;
  renderCalendarPage({app,loading:true});
  try{
   var items=await fetchShikimoriCalendar({force});
   var posterEntries=calendarPosterModels(items);
   if(posterEntries.length)await xshikiPosters(posterEntries.map(entry=>entry.d),{resolveMalIds:true});
   posterEntries.forEach(entry=>{entry.item.poster=shikiImageUrl(entry.d.img);entry.item.malId=Number(entry.d.mal)||Number(entry.item.malId)||0});
   calendarItems=items;
   await loadCalendarFollowState();
   try{calendarPushState=await getCalendarPushState()}catch(error){calendarPushState={supported:false,enabled:false}}
   if(request===calendarLoadRequest&&activePage()==="calendar")renderCalendarCurrent();
  }catch(error){
   console.warn("[AniWatch] Shikimori calendar failed:",error);
   if(request===calendarLoadRequest&&activePage()==="calendar")renderCalendarPage({app,error:tr("Не удалось загрузить расписание Shikimori. Попробуй ещё раз.", "No se pudo cargar el calendario de Shikimori. Inténtalo de nuevo.")});
  }
 }
 V.calendar=()=>loadCalendar(false);
 var profileStatsRequest=0;
 V.profile=async()=>{
  var request=++profileStatsRequest,targetId=routeArgs()[0];
  if(targetId&&(!AUTH_USER||targetId!==AUTH_USER.id)){
   app.innerHTML=('<p class="empty">'+tr('Загружаем профиль…', 'Cargando perfil…')+'</p>');
   try{
    var publicProfile=await fetchPublicProfile(targetId);
    if(!publicProfile){if(request===profileStatsRequest)app.innerHTML=('<p class="empty">'+tr('Профиль недоступен или пользователь ограничил доступ.', 'Este perfil no está disponible o el usuario ha limitado el acceso.')+'</p>');return}
    var publicIds=(publicProfile.favorite_ids||[]).map(Number);
    if(publicIds.length){try{(await fetchAnimeByIds(publicIds)).forEach(item=>{var d=shikiToItem(item);M[d.id]=d})}catch(error){console.warn("[AniWatch] Public profile favorites could not be hydrated:",error)}}
    if(request===profileStatsRequest&&activePage()==="profile")renderPublicProfile({app,profile:publicProfile,escapeHtml:esc,mediaMap:M});
   }catch(error){console.error("[AniWatch] Public profile load failed:",error);if(request===profileStatsRequest)app.innerHTML=('<p class="empty">'+tr('Не удалось загрузить профиль. Попробуй позже.', 'No se pudo cargar el perfil. Inténtalo más tarde.')+'</p>')}
   return;
  }
  app.innerHTML=('<p class="empty">'+tr('Загружаем статистику просмотра…', 'Cargando estadísticas de reproducción…')+'</p>');
  var userId=AUTH_USER&&AUTH_USER.id||null,watchStats=null,watchStatsError="";
  try{watchStats=await loadProfileWatchTimeStats(userId);watchStatsError=watchStats.error||""}catch(error){console.warn("[AniWatch] Watch-time statistics unavailable:",error);watchStats=userId?{totalSeconds:0,byAnimeSeconds:{},byDaySeconds:{},sessionIds:[]}:buildLocalWatchTimeStats();watchStatsError=tr("Не удалось загрузить облачную статистику. Накопленные интервалы останутся в очереди и будут отправлены при восстановлении связи.", "No se pudieron cargar las estadísticas en la nube. El tiempo registrado se enviará cuando vuelva la conexión.")}
  try{
   await xhyd();
   if(request!==profileStatsRequest||activePage()!=="profile")return;
   var profilePosterIds=[...(S.fav||[]).slice(0,5),...Object.entries(S.hist||{}).filter(([id,item])=>item&&Number(item.at)>0).sort((a,b)=>Number(b[1].at)-Number(a[1].at)).slice(0,5).map(([id])=>Number(id))];
   var profilePosterItems=[...new Set(profilePosterIds.map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))].map(id=>M[id]||(S.shikiAnime&&S.shikiAnime[id])).filter(Boolean);
   if(profilePosterItems.length)await xshikiPosters(profilePosterItems);
  }catch(error){console.warn("[AniWatch] Profile anime posters could not be hydrated:",error)}
  if(request!==profileStatsRequest||activePage()!=="profile")return;
  profileWatchStatsCache=watchStats;renderProfile({app,state:S,mediaMap:M,escapeHtml:esc,user:AUTH_USER,watchStats,watchStatsError});
  if(!isSpanish()){mountTaste(app,S,M);mountBingo(app);extra?.profile()}
  if(AUTH_USER&&AUTH_USER.id==="a0cf372c-5d93-4899-ab5d-1fb507387c06"&&String(AUTH_USER.email||"").trim().toLowerCase()==="demid.prim@gmail.com"){app.insertAdjacentHTML("afterbegin",('<a class="site-stats-shortcut" href="stats.html"><span><b>'+tr('Статистика сайта', 'Estadísticas del sitio')+'</b><small>'+tr('demid.prim@gmail.com · панель владельца', 'demid.prim@gmail.com · Panel de administración')+'</small></span><strong>↗</strong></a>'))}
 };
function openAuthModal(){
 if(AUTH_USER){location.href=PAGES.profile;return}
 if(document.getElementById("auth-modal"))return;
 var modal=document.createElement("div");
 modal.id="auth-modal";modal.className="auth-modal";modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-labelledby","auth-modal-title");
 modal.innerHTML=('<div class="auth-modal-backdrop" data-a="auth-close"></div><section class="auth-modal-panel"><button class="auth-modal-close" type="button" data-a="auth-close" aria-label="'+tr('Закрыть', 'Cerrar')+'">×</button><div class="auth-box"><div class="auth-heading"><span class="eyebrow">ANIWATCH ACCOUNT</span><h2 id="auth-modal-title">'+tr('Смотри на любом устройстве', 'Mira anime en cualquier dispositivo')+'</h2><p>'+tr('Войди или создай аккаунт, чтобы синхронизировать избранное, списки и историю просмотра.', 'Inicia sesión o crea una cuenta para sincronizar tus favoritos, listas e historial.')+'</p></div><div class="auth-tabs"><button type="button" class="on" data-a="auth-mode" data-v="login" data-auth-mode="login">'+tr('Вход', 'Iniciar sesión')+'</button><button type="button" data-a="auth-mode" data-v="signup" data-auth-mode="signup">'+tr('Регистрация', 'Registro')+'</button></div><form id="auth-form" class="auth-form" novalidate><input type="hidden" name="auth-mode" value="login"><label id="auth-username-wrap" hidden>'+tr('Ник', 'Usuario')+'<input id="auth-username" type="text" maxlength="20" autocomplete="nickname" placeholder="'+tr('Придумай уникальный ник', 'Elige un nombre de usuario')+'"></label><label id="auth-login-wrap">'+tr('Логин или электронная почта', 'Usuario o correo electrónico')+'<input id="auth-login" type="text" autocomplete="username" placeholder="'+tr('Ник или name@example.com', 'Usuario o nombre@ejemplo.com')+'" required></label><label id="auth-email-wrap" hidden>'+tr('Электронная почта', 'Correo electrónico')+'<input id="auth-email" type="email" autocomplete="email" placeholder="name@example.com"></label><label>'+tr('Пароль', 'Contraseña')+'<input id="auth-password" type="password" autocomplete="current-password" minlength="6" placeholder="'+tr('Минимум 6 символов', 'Al menos 6 caracteres')+'" required></label><button class="btn auth-submit" id="auth-submit" type="submit">'+tr('Войти', 'Entrar')+'</button><p id="auth-message" class="auth-message" role="status" aria-live="polite"></p></form></div></section>');
 document.body.appendChild(modal);
 openDialog(modal);
 var login=document.getElementById("auth-login");if(login)login.focus();
}
async function handleAuthSubmit(form){
 if(AUTH_BUSY)return;
 var mode=form.querySelector("[name=auth-mode]")?.value||"login";
 var login=String($("#auth-login")?.value||"").trim(),email=String($("#auth-email")?.value||"").trim(),password=$("#auth-password")?.value||"",username=String($("#auth-username")?.value||"").trim();
 var status=$("#auth-message"),button=$("#auth-submit");
 if((mode==="signup"?!email:!login)||!password){if(status)status.textContent=mode==="signup"?tr("Заполни почту и пароль.", "Completa el correo electrónico y la contraseña."):tr("Заполни логин и пароль.", "Completa el usuario y la contraseña.");return}
 if(mode==="signup"&&!username){if(status)status.textContent=tr("Придумай ник.", "Elige un nombre de usuario.");return}
 if(mode==="signup"&&password.length<6){if(status)status.textContent=tr("Пароль должен содержать минимум 6 символов.", "La contraseña debe tener al menos 6 caracteres.");return}
 AUTH_BUSY=true;if(button){button.disabled=true;button.textContent=tr("Подождите…", "Espera un momento…")}if(status)status.textContent="";
 try{
  var result=mode==="signup"?await signUpWithEmail(email,password,username):await signInWithEmail(login,password);
  // A user object may exist before email confirmation, but without a session
  // there is no authenticated JWT and RLS must reject library writes.
  AUTH_USER=result.session?.user||result.data?.session?.user||null;
  if(AUTH_USER){
   var signedInUserId=AUTH_USER.id;
   var initialName=mode==="signup"?username:AUTH_USER.user_metadata?.username;
   if(initialName&&(!S.name||S.name==="Гость"||S.name==="Аноним"))S.name=String(initialName).slice(0,20);
   saveLocalState(S,M);hd();
   var authModal=document.getElementById("auth-modal");if(authModal)closeDialog(authModal);
   toast(mode==="signup"?tr("Аккаунт создан", "Cuenta creada"):tr("Вход выполнен", "Sesión iniciada"));

   // Authentication is complete. Load cloud data after closing the modal so
   // slow library/profile hydration never blocks the sign-in interaction.
   (async()=>{
    try{
     var restored=await restoreCloudState(S,signedInUserId);
     if(!AUTH_USER||AUTH_USER.id!==signedInUserId)return;
     S=restored;saveLocalState(S,M);syncCurrentVoicePreference();flushWatchTimeQueue(signedInUserId);
     await xhyd();myListCloudAt=Date.now();
     var cloudFeedback=await loadRecommendationFeedback(signedInUserId);
     S.recommendationDismissed={...(S.recommendationDismissed||{}),...cloudFeedback};
     Object.keys(S.recommendationDismissed).forEach(id=>{
      if(!cloudFeedback[id])saveRecommendationFeedback(signedInUserId,id).catch(error=>console.warn("[AniWatch] Recommendation feedback sync failed:",error));
     });
     saveLocalState(S,M);hd();
     if(activePage()==="home"){H=D.filter(d=>!extra?.hidden(d.id)).slice(0,8);draw();extra?.feed.extra()}
     else if(activePage()==="profile")V.profile();else if(activePage()==="calendar")V.calendar();
     else if(activePage()==="mylist")V.mylist();
     else if(activePage()==="favorites")V.favorites();
     else if(activePage()==="together")loadTogetherView();
    }catch(error){
     console.error("[AniWatch] Background account sync failed:",error);
     if(AUTH_USER&&AUTH_USER.id===signedInUserId)toast(tr("Вход выполнен, но синхронизация данных не завершилась", "Sesión iniciada. No se pudo completar la sincronización."));
    }
   })();
  }else if(status){status.textContent=mode==="signup"?tr("Регистрация завершена. Теперь войди в аккаунт.", "Registro completado. Ya puedes iniciar sesión."):tr("Не удалось получить активную сессию. Попробуй войти ещё раз.", "No se pudo recuperar una sesión activa. Intenta iniciar sesión de nuevo.")}
 }catch(error){console.error("[AniWatch] Auth error:",error);if(status)status.textContent=authErrorText(error)}
 finally{AUTH_BUSY=false;if(button){button.disabled=false;button.textContent=mode==="signup"?tr("Создать аккаунт", "Crear cuenta"):tr("Войти", "Entrar")}}
}
function authErrorText(error){
 var m=String(error?.message||"");
 if(/Invalid login credentials|Неверный логин или пароль/i.test(m))return tr("Неверный логин или пароль.", "El usuario o la contraseña no son correctos.");
 if(/User already registered/i.test(m))return tr("Аккаунт с такой почтой уже существует.", "Ya existe una cuenta con ese correo electrónico.");
 if(/Password should be at least/i.test(m))return tr("Пароль слишком короткий.", "La contraseña es demasiado corta.");
 if(/Email not confirmed/i.test(m))return tr("Сначала подтверди почту по ссылке из письма.", "Confirma tu correo usando el enlace que te enviamos.");
 if(/rate limit/i.test(m))return tr("Слишком много попыток. Попробуй позже.", "Demasiados intentos. Inténtalo más tarde.");
 return m||tr("Не удалось выполнить запрос. Попробуй ещё раз.", "No se pudo completar la solicitud. Inténtalo de nuevo.");
}
async function handleAuthLogout(){
 try{
  await signOut();
  AUTH_USER=null;
  S.avatar="";
  saveLocalState(S,M);
  hd();
  toast(tr("Вы вышли из аккаунта", "Sesión cerrada"));
  if(socialChannelCleanup){socialChannelCleanup();socialChannelCleanup=null}
  if(activePage()==="together")loadTogetherView();else V.profile();
 }catch(error){console.error("[AniWatch] Sign out failed:",error);toast(tr("Не удалось выйти из аккаунта", "No se pudo cerrar la sesión"))}
}

var relatedPending={};
var relationNames={SEQUEL:tr("Продолжение", "Secuela"),PREQUEL:tr("Приквел", "Precuela"),SIDE_STORY:tr("Побочная история", "Historia secundaria"),PARENT_STORY:tr("Основная история", "Historia principal"),ALTERNATIVE:tr("Альтернативная версия", "Versión alternativa"),ALTERNATIVE_SETTING:tr("Альтернативный сюжет", "Trama alternativa"),SPIN_OFF:tr("Спин-офф", "Derivado"),SUMMARY:tr("Пересказ", "Resumen"),FULL_STORY:tr("Полная версия", "Versión completa"),CHARACTER:tr("Связанные персонажи", "Personajes relacionados"),OTHER:tr("Связанный тайтл", "Anime relacionado"),SOURCE:tr("Первоисточник", "Obra original"),COMPILATION:tr("Сборник", "Recopilación")};
function relatedCards(list){return list.map(x=>card(x)).join("")}
async function loadRelated(d){
 if(!$("#related-anime"))return;
 if(!d.shikiId){renderRelated(d,{});return}
 var cached=S.relatedAnime=S.relatedAnime||{},saved=cached[d.id];
 if(saved?.v===16&&Date.now()-saved.at<(saved.similarAnime?.length?7*864e5:30*60*1000)){
  renderRelated(d,saved);
  return;
 }
 if(relatedPending[d.id])return relatedPending[d.id];
 relatedPending[d.id]=(async()=>{
  var [direct,similar,credits]=await Promise.allSettled([
   fetchAnimeRelated(d.shikiId),fetchAnimeSimilar(d.shikiId),fetchAnimeCredits(d.shikiId)
  ]);
  if([direct,similar,credits].every(result=>result.status==="rejected")){
   var host=$("#related-anime");
   if(host&&isRoute("title",d.id))host.innerHTML=('<section class="shelf"><h2>'+tr('Связанные релизы', 'Anime relacionado')+'</h2><p class="related-state">'+tr('Не удалось загрузить связи. Попробуйте обновить страницу.', 'No se pudieron cargar las relaciones. Prueba a actualizar la página.')+'</p></section>');
   return;
  }
  var rawCredits=credits.value;
  var seen=new Set([Number(d.shikiId)]);
  var relations=(direct.value||[]).flatMap(item=>{
   var anime=item?.anime,id=Number(anime?.id);
   if(!id||seen.has(id))return [];
   seen.add(id);
   return [{type:String(item.relation||"OTHER").toUpperCase().replaceAll("-","_").replaceAll(" ","_"),anime:shikiToItem(anime)}];
  });
  var franchiseRelated=(rawCredits?.chronology||[]).filter(anime=>{
   var id=Number(anime.id);
   if(!id||seen.has(id)||anime.kind==="music")return false;
   seen.add(id);
   return true;
  }).slice(0,24).map(anime=>({anime:shikiToItem(anime),relation:"OTHER"}));
  var similarSeen=new Set([Number(d.shikiId)]);
  var similarAnime=(similar.value||[]).map(item=>item?.anime||item).filter(anime=>{
   var id=Number(anime?.id);
   if(!id||similarSeen.has(id))return false;
   similarSeen.add(id);
   return true;
  }).slice(0,12).map(shikiToItem);
  var roleEntries=(rawCredits?.personRoles||[]).filter(entry=>entry.person?.name);
  var author=roleEntries.find(entry=>entry.rolesEn?.some(role=>/original creator/i.test(role))||entry.rolesRu?.includes("Автор оригинала"));
  var staffPeople=roleEntries.slice(0,8).map(entry=>({
   name:entry.person.russian||entry.person.name,
   role:(entry.rolesRu?.length?entry.rolesRu:entry.rolesEn||[]).join(", "),
   image:shikiImageUrl(entry.person.poster?.mainUrl)
  }));
  var creatorWorks=[];
  if(author){
   try{
    creatorWorks=(await fetchPersonAnime(author.person.id)).filter(anime=>{
     var id=Number(anime.id);
     if(!id||seen.has(id)||anime.kind==="music")return false;
     seen.add(id);
     return true;
    }).slice(0,12).map(shikiToItem);
   }catch(error){console.warn("[AniWatch] Shikimori creator works unavailable:",error)}
  }
  var data={v:16,relations,franchiseRelated,similarAnime,
   creatorName:author?.person.russian||author?.person.name||"",
   creatorWorks,studioNames:(rawCredits?.studios||[]).map(studio=>studio.name).filter(Boolean),staffPeople,at:Date.now()};
  if([direct,similar,credits].every(result=>result.status==="fulfilled")){
   cached[d.id]=data;
   sv();
  }
  renderRelated(d,data);
 })().catch(error=>console.warn("[AniWatch] Shikimori relations unavailable:",error)).finally(()=>{delete relatedPending[d.id]});
 return relatedPending[d.id];
}
function renderRelated(d,data){
 var root=$("#related-anime");if(!root||!isRoute("title",d.id))return;
 var rel=(data.relations||[]).filter(x=>x&&x.anime),franchiseRelated=(data.franchiseRelated||[]).filter(x=>x&&x.anime),creatorWorks=(data.creatorWorks||[]).filter(Boolean),similarAnime=(data.similarAnime||[]).filter(Boolean);
 rel.forEach(x=>{M[x.anime.id]=x.anime});franchiseRelated.forEach(x=>{M[x.anime.id]=x.anime});creatorWorks.forEach(x=>{M[x.id]=x});similarAnime.forEach(x=>{M[x.id]=x});
 var groups={};
 rel.forEach(x=>(groups[x.type]=groups[x.type]||[]).push(x.anime));
 // Build only the directly evidenced story chain. Do not infer canon or missing franchise entries.
 var orderTypes=["PREQUEL","PARENT_STORY","SEQUEL"];
 var isMovie=a=>/movie/.test(String(a&&a.kind||"").toLowerCase()),isExtra=a=>/^(ova|ona|special|tv_special)$/.test(String(a&&a.kind||"").toLowerCase());
 var orderItems=[];
 orderTypes.forEach(type=>(groups[type]||[]).filter(anime=>!isMovie(anime)&&!isExtra(anime)).slice().sort((a,b)=>(Number(a.y)||9999)-(Number(b.y)||9999)).forEach(anime=>orderItems.push({type:type,anime:anime})));
 var orderHtml=orderItems.length?('<section class="franchise-order"><div class="franchise-order-head"><div><h2>'+tr('Порядок просмотра', 'Orden de visionado')+'</h2><p>'+tr('Показаны только прямые связи, найденные в источнике. Это не полный хронологический или канонический список франшизы.', 'Se muestran las relaciones directas que encontramos. Es una guía parcial de la franquicia.')+'</p></div><span>'+tr('По связям тайтлов', 'Relaciones entre títulos')+'</span></div><ol class="franchise-order-list">')+orderItems.filter(x=>x.type==="PREQUEL"||x.type==="PARENT_STORY").map(x=>('<li><span class="franchise-order-type">'+tr('Приквел', 'Precuela')+'</span>')+card(x.anime)+'</li>').join("")+('<li class="is-current"><span class="franchise-order-type">'+tr('Выбранное аниме', 'Anime seleccionado')+'</span>')+card(d)+'</li>'+orderItems.filter(x=>x.type==="SEQUEL").map(x=>'<li><span class="franchise-order-type">'+esc(relationNames[x.type]||tr("Продолжение", "Secuela"))+'</span>'+card(x.anime)+'</li>').join("")+'</ol></section>':'';
 var categorized={films:[],extras:[],spinoffs:[],other:[]},categorySeen=new Set();
 var candidates=rel.filter(x=>!orderTypes.includes(x.type)||isMovie(x.anime)||isExtra(x.anime)).map(x=>({anime:x.anime,relation:x.type,via:""})).concat(franchiseRelated.map(x=>({anime:x.anime,relation:x.relation,via:x.viaTitle})));
 candidates.forEach(item=>{var anime=item.anime,key=String(anime.id);if(categorySeen.has(key))return;categorySeen.add(key);if(isMovie(anime))categorized.films.push(item);else if(isExtra(anime))categorized.extras.push(item);else if(item.relation==="SPIN_OFF"||item.relation==="SIDE_STORY")categorized.spinoffs.push(item);else categorized.other.push(item)});
 var renderCategory=(title,description,items)=>items.length?'<section class="shelf related-shelf franchise-category"><div class="shelf-head"><div><h2>'+title+'</h2><p class="shelf-sub">'+description+'</p></div></div><div class="row">'+relatedCards(items.slice(0,18).map(item=>item.anime))+'</div></section>':'';
 var franchiseSections=renderCategory(tr("Фильмы франшизы", "Películas de la franquicia"),tr("Полнометражные релизы, связанные с этой историей", "Largometrajes relacionados con esta historia"),categorized.films)+renderCategory(tr("OVA и специальные выпуски", "OVA y episodios especiales"),tr("Дополнительные эпизоды и специальные релизы", "Episodios adicionales y lanzamientos especiales"),categorized.extras)+renderCategory(tr("Спин-оффы и побочные истории", "Derivados e historias secundarias"),tr("Ответвления франшизы и отдельные сюжетные линии", "Ramas de la franquicia y tramas independientes"),categorized.spinoffs)+renderCategory(tr("Другие релизы франшизы", "Otros títulos de la franquicia"),tr("Остальные связанные произведения, тип которых не удалось точнее определить", "Otras obras relacionadas de tipo desconocido"),categorized.other);
 var creatorHtml=creatorWorks.length?('<section class="shelf related-shelf"><div class="shelf-head"><div><h2>'+tr('Другие работы автора', 'Otras obras del autor')+'</h2><p class="shelf-sub">')+(data.creatorName?tr('Ещё аниме ', 'Más anime de ')+esc(data.creatorName):tr('Другие аниме того же автора', 'Otros animes del mismo autor'))+(tr('. Не связаны сюжетом — их объединяет автор.', '. Comparten autor y cuentan historias independientes.')+'</p></div></div><div class="row">')+relatedCards(creatorWorks)+'</div></section>':"";
 const extra=$("#anime-extra-meta");
 if(extra){
  const studios=(data.studioNames||[]).filter(Boolean),staff=(data.staffPeople||[]).filter(person=>person&&person.name);
  const staffHtml=staff.length?'<div class="anime-staff-list">'+staff.slice(0,8).map(person=>'<div class="anime-staff-person">'+(person.image?'<img src="'+esc(person.image)+'" alt="" loading="lazy">':'<span class="anime-staff-avatar">'+esc(person.name.slice(0,1))+'</span>')+'<span><b>'+esc(person.name)+'</b><small>'+esc(person.role)+'</small></span></div>').join("")+'</div>':'';
  extra.innerHTML=(studios.length?('<div class="anime-meta-line"><span>'+tr('Студия', 'Estudio')+'</span><b>')+studios.map(esc).join(", ")+'</b></div>':'')+(staffHtml?('<div class="anime-meta-staff"><span class="anime-meta-label">'+tr('Создатели и команда', 'Creadores y equipo')+'</span>')+staffHtml+'</div>':'');
  extra.hidden=!studios.length&&!staffHtml;
 }
 var similarHtml=similarAnime.length?('<section class="shelf related-shelf similar-anime-shelf"><div class="shelf-head"><div><h2>'+tr('Похожие аниме', 'Anime similar')+'</h2><p class="shelf-sub">'+tr('Другие произведения с похожей тематикой. Они не являются частью этой франшизы.', 'Obras con una temática parecida que pertenecen a otras franquicias.')+'</p></div></div><div class="row">')+relatedCards(similarAnime)+'</div></section>':'';
 root.innerHTML=orderHtml+franchiseSections+creatorHtml+similarHtml||('<section class="shelf related-shelf related-empty"><div class="shelf-head"><div><h2>'+tr('Связанные релизы', 'Anime relacionado')+'</h2><p class="shelf-sub">'+tr('Продолжения, фильмы, дополнительные выпуски и похожие аниме', 'Secuelas, películas, episodios adicionales y anime similar')+'</p></div></div><p class="related-state">'+tr('Для этого тайтла пока не удалось найти подтверждённые связанные произведения. Это не означает, что продолжений или фильмов не существует — источник может не содержать этих связей.', 'La fuente aún no ofrece relaciones confirmadas para este anime.')+'</p></section>');
 xshikiPosters(rel.map(x=>x.anime).concat(franchiseRelated.map(x=>x.anime),creatorWorks,similarAnime));
}
var homeCollections=null;
var legacyItems=new Map();

function loadLegacyItems(){
 try{
  var cached=JSON.parse(localStorage.getItem("awc")||"null");
  for(var item of (Array.isArray(cached?.a)?cached.a:[])){
   if(Number(item.id)>0&&Number(item.id)<1000000000)legacyItems.set(Number(item.id),item);
  }
 }catch(error){}
}
async function boot(){
 S=await initializeLocalState(S,value=>{S=value});
 loadLegacyItems();
 hydrateStash();
 initRouteFilters();
 // Cloud sign-in and library restoration run independently of the first render.
 const initialSession=initializeSupabaseAuth();
 (async()=>{try{var auth=await initialSession;AUTH_USER=auth.user;if(AUTH_USER){
  if(!isSpanish()){
   if(activePage()==='watch')P?.refreshSolo?.(true);
   if(activePage()==='title' && $('.awp-rewatch'))replayLinks(routeArgs()[0]);
  }
  S=await restoreCloudState(S,AUTH_USER.id);if(!new URLSearchParams(location.search).has("voice")&&!extra?.pair.session())syncCurrentVoicePreference();flushWatchTimeQueue(AUTH_USER.id);await xhyd();myListCloudAt=Date.now();var feedback=await loadRecommendationFeedback(AUTH_USER.id);S.recommendationDismissed={...(S.recommendationDismissed||{}),...feedback};saveLocalState(S,M);if(activePage()==="home"){if(D.length&&extra){H=D.filter(d=>!extra.hidden(d.id)).slice(0,8);draw()}refreshContinueShelf();loadHomeRecommendations();extra?.feed.extra();extra?.play.checkVoices().catch(()=>{})}else if(activePage()==="mylist")V.mylist();else if(activePage()==="favorites")V.favorites();else if(activePage()==="profile")V.profile();else if(activePage()==="calendar")V.calendar()}}catch(e){console.warn("[AniWatch] Supabase session restore failed:",e)}})();
 app.innerHTML=('<p class="empty">'+tr('Загрузка каталога…', 'Cargando catálogo…')+'</p>');
 await ensureRouteItem();
 // Only a requested replay needs the stored position before playback starts.
 if(!isSpanish() && activePage()==="watch" && (S.room||new URLSearchParams(location.search).has("replay"))){
  await Promise.race([initialSession.catch(()=>null),new Promise(resolve=>setTimeout(resolve,1500))]);
 }
 var hydration=xhyd();
 if(activePage()==="home"||activePage()==="together"){
  await loadHomeCollections();
  draw();
  hydration.then(()=>{if(activePage()==="home"){refreshContinueShelf();loadHomeRecommendations();extra?.feed.extra()}});
 }else{
  await hydration;
  draw();
 }
}

async function loadHomeCollections(){
 const keys=["popular","ongoing","recent"];
 const valid=data=>keys.some(key=>Array.isArray(data?.[key])&&data[key].some(item=>Number(item?.id)>0));
 const requireData=data=>{if(!valid(data))throw new Error("Empty home feed");return data};
 const curated=activePage()==="home";
 let fallback=null,source=null;
 for(const key of curated?["aw-home-anilibria-shiki-v4","aw-shiki-home"]:["aw-shiki-home"]){
  try{
   const cached=JSON.parse(localStorage.getItem(key));
   if(!valid(cached?.source))continue;
   fallback??=cached.source;
   if(Date.now()-cached.at<900000){source=cached.source;break}
  }catch{}
 }
 if(!source){
  // Title matching may take dozens of sequential calls. Never block first paint on it.
  const primary=curated?loadCuratedHomeCollections().then(requireData):null;
  const secondary=async()=>{if(primary)await Promise.race([primary.catch(()=>null),new Promise(r=>setTimeout(r,800))]);return requireData(await loadShikimoriHomeCollections())};
  const first=Promise.any([primary,secondary()].filter(Boolean)).catch(()=>null);
  source=await Promise.race([first,new Promise(r=>setTimeout(()=>r(null),fallback?300:8500))])||fallback;
  if(!source&&curated){
   first.then(late=>{if(late&&!D.length&&activePage()==="home"){installHome(late);draw()}});
  }
 }
 installHome(source);
}
function installHome(source){
 var seen=new Set();
 homeCollections={};
 for(var key of ["popular","ongoing","recent"]){
  var shelf=homeCollections[key]=[];
  for(var anime of (Array.isArray(source?.[key])?source[key]:[])){
   if(!(Number(anime?.id)>0))continue;
   var id=Number(anime.id);
   if(!id||seen.has(id))continue;
   seen.add(id);
   shelf.push(shikiToItem(anime));
   if(shelf.length===15)break;
  }
 }
 D=homeCollections.popular.concat(homeCollections.ongoing,homeCollections.recent);
 H=D.filter(d=>!extra?.hidden(d.id)).slice(0,8);
 D.forEach(anime=>{M[anime.id]=anime});
}

async function loadCuratedHomeCollections(){
 var cached;
 try{cached=JSON.parse(localStorage.getItem("aw-home-anilibria-shiki-v5")||"null")}catch(error){}
 if(cached?.source&&Date.now()-cached.at<15*60*1000)return cached.source;
 try{
  var source=await fetchAniLibriaHomeCollections();
  try{localStorage.setItem("aw-home-anilibria-shiki-v5",JSON.stringify({source,at:Date.now()}))}catch(error){}
  return source;
 }catch(error){
  console.warn("[AniWatch] AniLibria home collections unavailable:",error);
  return cached?.source||null;
 }
}

async function loadShikimoriHomeCollections(){
 var source,cached;
 try{cached=JSON.parse(localStorage.getItem("aw-shiki-home")||"null")}catch(error){}
 if(cached?.source&&Date.now()-cached.at<15*60*1000)source=cached.source;
 if(!source){
  try{
   source=await fetchHomeAnime();
   if(![source.popular,source.ongoing,source.recent].some(list=>list?.length))throw new Error(tr("Нет данных главной", "La página de inicio no tiene datos"));
   try{localStorage.setItem("aw-shiki-home",JSON.stringify({source,at:Date.now()}))}catch(error){}
  }catch(error){
   source=cached?.source;
   if(!source){
    var signal=AbortSignal.timeout(8000);
    var [popular,ongoing,recent]=await Promise.allSettled([
     fetchCatalogPage({limit:15,order:"popularity",signal}),
     fetchCatalogPage({limit:24,order:"popularity",status:"ongoing",signal}),
     fetchCatalogPage({limit:30,order:"aired_on",status:"released",signal})
    ]);
    source={popular:popular.value,ongoing:ongoing.value,recent:recent.value};
   }
  }
 }
 return source;
}
var xCF={g:"",y:"",season:"",st:"",f:"",o:"POPULARITY_DESC",q:"",minScore:"",p:1,more:true,busy:false,k:0},xSearchRequest=0,xIO=null,xGenrePromise=null,xGenreOptions=null;
var xSO=[["POPULARITY_DESC",tr("Популярные", "Populares")],["SCORE_DESC",tr("По рейтингу", "Mejor valorados")],["START_DATE_DESC",tr("Сначала новые", "Más recientes")],["TITLE_ROMAJI",tr("По названию", "Por título")]],
xST=[["RELEASING",tr("Онгоинг", "En emisión")],["FINISHED",tr("Завершён", "Finalizado")],["NOT_YET_RELEASED",tr("Скоро", "Próximamente")]],
xFM=[["TV",tr("Сериал", "Serie")],["MOVIE",tr("Фильм", "Película")],["OVA","OVA"],["ONA","ONA"],["SPECIAL",tr("Спешл", "Especial")]];
// избранное/история/списки, найденные через каталог, подгружаем по id после перезагрузки
async function xhyd(){
 var ids=new Set([].concat(S.fav||[],Object.keys(S.hist||{}),Object.keys(S.rate||{}),Object.keys(S.watchedEpisodes||{})).map(Number).filter(i=>Number.isSafeInteger(i)&&i>0)),w=S.watchlist;
 if(Array.isArray(w))w.forEach(item=>{var id=Number(item&&(item.id??item.anime_id??item.animeId));if(Number.isSafeInteger(id)&&id>0)ids.add(id)});
 else if(w&&typeof w==="object")Object.keys(w).forEach(k=>{var id=Number(k);if(Number.isSafeInteger(id)&&id>0)ids.add(id)});
 var saved=S.shikiAnime||{};
 ids.forEach(id=>{if(!M[id]&&saved[id])M[id]=saved[id]});
 var legacy=[...ids].filter(id=>id<1000000000);
 for(var id of legacy)await resolveLegacyItem(id);
 var shikiNeed=[...ids].filter(i=>i>=1000000000&&!M[i]).map(i=>i-1000000000);
 for(var offset=0;offset<shikiNeed.length;offset+=50){
  try{
   var records=await fetchAnimeByIds(shikiNeed.slice(offset,offset+50));
   records.forEach(item=>{var d=shikiToItem(item);M[d.id]=d;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[d.id]=d});
  }catch(e){console.warn("[AniWatch] Could not hydrate Shikimori items in the saved list:",e);break}
 }
}
async function xshikiPosters(L,{resolveMalIds=false}={}){
 await posters.hydrate(L||[],resolveMalIds);
 var current=M[routeArgs()[0]],player=$(".player");if(current&&player&&shikiImageUrl(current.img))player.style.background=bn(current);
 var hero=$("#hw .hero-editorial"),featuredItem=H[featuredIndex%H.length];
 if(hero&&featuredItem)hero.style.background=bn(featuredItem,true);
}

V.catalog=()=>{
 clearTimeout(xCF.h);xSearchRequest++;xCF.p=1;xCF.more=true;xCF.busy=false;xCF.k++;
 renderCatalogPage({
  app,filters:xCF,escapeHtml:esc,genreOptions:(xGenreOptions||[]).map(([id,label])=>[id,genreLabel(label)]),genreLabels:{},
  yearOptions:Array.from({length:new Date().getFullYear()-1970+1},(_,i)=>[String(new Date().getFullYear()-i),String(new Date().getFullYear()-i)]),
  seasonOptions:[["winter",tr("Зима", "Invierno")],["spring",tr("Весна", "Primavera")],["summer",tr("Лето", "Verano")],["fall",tr("Осень", "Otoño")]],
  statusOptions:[["RELEASING",tr("Онгоинг", "En emisión")],["FINISHED",tr("Завершён", "Finalizado")],["NOT_YET_RELEASED",tr("Скоро", "Próximamente")]],
  formatOptions:[["TV",tr("Сериал", "Serie")],["MOVIE",tr("Фильм", "Película")],["OVA","OVA"],["ONA","ONA"],["SPECIAL",tr("Спешл", "Especial")]],
  sortOptions:[["POPULARITY_DESC",tr("Популярные", "Populares")],["SCORE_DESC",tr("По рейтингу", "Mejor valorados")],["START_DATE_DESC",tr("Сначала новые", "Más recientes")],["TITLE_ROMAJI",tr("По названию", "Por título")]],
  ratingOptions:[["6","6.0+"],["7","7.0+"],["8","8.0+"],["9","9.0+"]]
 });
 xCF.q=F.q||xCF.q||"";xCF.g=F.g||xCF.g||"";F.q=xCF.q;F.g=xCF.g;
 var csInput=$("#cs"),genreSelect=$("#cf-g");if(csInput)csInput.value=xCF.q;
 var hqi=$("#q");if(hqi)hqi.value=xCF.q;if(genreSelect)genreSelect.value=xCF.g;
 if(!xGenrePromise)xGenrePromise=fetchShikimoriGenreList().then(list=>{var seenIds=new Set(),seenNames=new Set();xGenreOptions=list.filter(g=>g&&g.kind==="genre"&&String(g.entry_type||"").toLowerCase()==="anime").map(g=>({id:String(g.id||"").trim(),ru:String(g.russian||"").trim(),name:String(g.name||"").trim()})).filter(g=>{var id=g.id,keys=[g.ru,g.name].filter(Boolean).map(v=>v.normalize("NFKC").toLocaleLowerCase("ru").replace(/[ё]/g,"е").replace(/[\s\p{P}\p{S}]+/gu,""));if(!id||seenIds.has(id)||!keys.length||keys.some(k=>seenNames.has(k)))return false;seenIds.add(id);keys.forEach(k=>seenNames.add(k));return true}).map(g=>[g.id,g.ru||g.name]).sort((a,b)=>a[1].localeCompare(b[1],"ru"));return xGenreOptions}).catch(e=>{console.warn("[AniWatch] Genre list unavailable:",e);return null});
 var routeKey=xCF.k;
 extra?.feed.catalog();
 xGenrePromise.then(options=>{if(routeKey!==xCF.k||activePage()!=="catalog")return;if(options&&options.length){var select=$("#cf-g"),value=xCF.g;if(value&&!/^[0-9]+$/.test(value)){var legacy=options.find(g=>String(g[1]).toLowerCase()===String(value).toLowerCase());value=legacy?legacy[0]:"";xCF.g=value}select.innerHTML=("<option value=\"\">"+tr("Все жанры", "Todos los géneros")+"</option>")+options.map(g=>"<option value=\""+esc(g[0])+"\">"+esc(genreLabel(g[1]))+"</option>").join("");select.value=value}xcq(true)});
};
rc=()=>{var s=$("#cs");xCF.q=s?s.value.trim():(F.q||"");F.q=xCF.q;if(s&&s!==document.activeElement)s.value=xCF.q;clearTimeout(xCF.h);xCF.h=setTimeout(()=>xcq(true),450)};
async function xcq(reset){
 if(reset){xSearchRequest++;xCF.p=1;xCF.more=true;xCF.busy=false;var c0=$("#cr");if(c0)c0.innerHTML="";syncCatalogUrl()}
 if(!xCF.more||xCF.busy||!$("#cr"))return;
 var requestId=++xSearchRequest;xCF.busy=true;var k=++xCF.k,box=$("#more");if(box)box.textContent=tr("Загрузка…", "Cargando…");
 try{
  var q=xCF.q.trim(),sourcePage=xCF.p;
  var key="aw-shikimori-catalog-v4:"+(isSpanish()?"es:":"")+JSON.stringify([q,sourcePage,xCF.g,xCF.y,xCF.season,xCF.st,xCF.f,xCF.o,xCF.minScore]);
  var cached=null,raw=null;
  try{cached=JSON.parse(localStorage.getItem(key)||"null")}catch(e){}
  if(cached&&Date.now()-cached.at<10*60*1000)raw=cached.data;
  if(!raw){
   var order=xCF.o==="SCORE_DESC"?"ranked":xCF.o==="START_DATE_DESC"?"aired_on":xCF.o==="TITLE_ROMAJI"?"name":"popularity";
   raw=await searchCatalog({query:q,page:sourcePage,order,format:xCF.f,status:xCF.st,genre:xCF.g});
   try{localStorage.setItem(key,JSON.stringify({at:Date.now(),data:raw}))}catch(e){}
  }
  if(requestId!==xSearchRequest||k!==xCF.k||activePage()!=="catalog")return;
  var L=(Array.isArray(raw)?raw:[]).map(shikiToItem);

  if(xCF.y)L=L.filter(d=>String(d.y)===String(xCF.y));
  if(xCF.season){
   var months={winter:[12,1,2],spring:[3,4,5],summer:[6,7,8],fall:[9,10,11]}[xCF.season]||[];
   L=L.filter(d=>months.includes(d.mth));
  }
  if(xCF.minScore)L=L.filter(d=>Number(d.r||0)>=Number(xCF.minScore));
  L.forEach(d=>{M[d.id]=d;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[d.id]=d});
  var cr=$("#cr");if(!cr)return;
  cr.insertAdjacentHTML("beforeend",L.map(d=>card(d)).join(""));
  xshikiPosters(L);
  xCF.p=sourcePage+1;xCF.more=Array.isArray(raw)&&raw.length===50;xCF.busy=false;
  $("#cc").textContent=q?tr("Результаты поиска", "Resultados de búsqueda"):tr("Каталог", "Catálogo");
  if(box)box.textContent=xCF.more?tr("Загрузить ещё", "Cargar más"):tr("Это все результаты", "Fin de los resultados");
  if(!cr.children.length)$("#cc").textContent=q?tr("Ничего не найдено", "No se encontraron resultados"):tr("В каталоге пока нет результатов", "El catálogo aún no tiene resultados");
  sv();
 }catch(e){
  console.error("[AniWatch] Shikimori catalog:",e);
  if(requestId===xSearchRequest&&k===xCF.k){xCF.busy=false;if(box)box.textContent=tr("Ошибка загрузки. Нажмите, чтобы повторить", "Error de carga. Pulsa para reintentar");toast(tr("Не удалось загрузить каталог. Попробуй позже.", "No se pudo cargar el catálogo. Inténtalo más tarde."))}
 }
}
async function xrandom(){
 renderRandomLoading(app);
 try{
  var a=await fetchRandomAnime();
  for(let tries=0;tries<3&&extra?.hidden(1000000000+Number(a.id));tries++)a=await fetchRandomAnime();
  if(extra?.hidden(1000000000+Number(a.id)))throw new Error("Случайный тайтл скрыт");
  var id=1000000000+Number(a.id),kind=String(a.kind||"").toLowerCase(),status=a.status==="released"?"Завершён":a.status==="ongoing"?"Онгоинг":a.status==="anons"?"Скоро":"";
  var genres=Array.isArray(a.genres)?a.genres.map(g=>esc(g.russian||g.name||"")).filter(Boolean):[];
  var d={id:id,shikiId:Number(a.id),source:"shikimori",mal:Number(a.myanimelist_id)||null,n:esc(a.russian||a.name||"Без названия"),o:esc(a.russian&&a.name&&a.russian!==a.name?a.name:""),g:genres.length?genres:["Аниме"],y:Number(String(a.aired_on||"").slice(0,4))||0,r:Number(a.score)||0,e:Number(a.episodes)||0,s:status,d:cleanDesc(a.description||""),c:["#7c3aed","#0f0f1a"],img:"",ban:"",kind:kind};
  M[id]=d;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[id]=d;sv();
  xshikiPosters([d]);
  if(activePage()==="random"){stashItems([id]);location.replace(titleUrl(id))}
 }catch(e){
  console.error("[AniWatch] Random anime:",e);
  renderRandomError(app);
  toast(tr("Не удалось выбрать случайное аниме", "No se pudo elegir un anime al azar"));
 }
}
V.random=()=>{xrandom()};
listen(document,"scroll",()=>{if($("#more")&&xCF.more&&!xCF.busy&&window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-900)xcq()},{passive:true});
listen(document,"click",e=>{if(e.target.closest("[data-cf-reset]")){F.q="";F.g="";xCF.g="";xCF.y="";xCF.st="";xCF.f="";xCF.o="POPULARITY_DESC";xCF.q="";xCF.minScore="";V.catalog();return}if(e.target.closest("[data-xr]"))xcq();});
// Баннеры главной, страниц тайтлов и плеера вынесены в отдельный модуль.
var bannerManager=createBannerManager({
 getFeatured:()=>H,
 getFeaturedIndex:()=>featuredIndex,
 getPlayer:()=>P,
 isTitleRoute:id=>isRoute("title",id),
 background:bn,
 featuredBackground:anime=>bn(anime,true)
});
var xvt=V.title;V.title=p=>{xvt(p);bannerManager.load(M[+p[0]])};
var xvw=V.watch;V.watch=p=>{xvw(p);bannerManager.load(M[+p[0]])};

function activePage(){return getActivePage()}
function hd(){updateNavigation(S)}
// ---- страницы: данные между переходами, адреса, фильтры ----
function readAutoplay(){try{var v=sessionStorage.getItem("aw.ap")==="1";sessionStorage.removeItem("aw.ap");return v}catch(e){return false}}
// Каждая страница загружается заново, поэтому карточки, которые видел пользователь, передаём следующей странице через sessionStorage.
function stashItems(extra){
 try{
  var ids={};
  (extra||[]).forEach(i=>{ids[i]=1});
  var cur=routeArgs()[0];if(cur)ids[cur]=1;
  document.querySelectorAll("[data-anime-id]").forEach(c=>{ids[c.dataset.animeId]=1});
  document.querySelectorAll('a[href*="id="]').forEach(a=>{var m=/[?&]id=(\d+)/.exec(a.getAttribute("href")||"");if(m)ids[m[1]]=1});
  var out={},n=0;
  Object.keys(ids).forEach(i=>{if(n<500&&M[i]&&M[i].n){out[i]=M[i];n++}});
  sessionStorage.setItem("aw.items",JSON.stringify(out));
 }catch(e){try{sessionStorage.removeItem("aw.items")}catch(e2){}}
}
function hydrateStash(){
 try{var o=JSON.parse(sessionStorage.getItem("aw.items")||"{}");Object.keys(o).forEach(i=>{if(!M[i])M[i]=o[i]})}catch(e){}
}
function shikiToItem(a){
 var st=a.status==="released"?"Завершён":a.status==="ongoing"?"Онгоинг":a.status==="anons"?"Скоро":"";
 var genres=Array.isArray(a.genres)?a.genres.map(g=>esc(g.russian||g.name||"")).filter(Boolean):[];
 var path=posters.remember({id:1000000000+Number(a.id),shikiId:Number(a.id)},a);
 var airDate=String(a.aired_on||a.airedOn?.date||"");
 return {id:1000000000+Number(a.id),shikiId:Number(a.id),source:"shikimori",
  detailsLoaded:Array.isArray(a.genres)&&Object.hasOwn(a,"duration"),
  mal:Number(a.malId||a.myanimelist_id)||null,n:esc(a.russian||a.name||"Без названия"),
  o:esc(a.russian&&a.name&&a.russian!==a.name?a.name:""),g:genres.length?genres:["Аниме"],
  y:Number(airDate.slice(0,4))||0,mth:Number(airDate.slice(5,7))||0,r:Number(a.score)||0,
  e:Number(a.episodes)||0,ae:Number(a.episodes_aired??a.episodesAired)||0,s:st,d:cleanDesc(a.description||""),
  c:["#7c3aed","#0f0f1a"],img:shikiImageUrl(path),ban:"",kind:String(a.kind||"").toLowerCase()};
}
var legacyPending=new Map();
async function resolveLegacyItem(id){
 var saved=M[id]||S.shikiAnime?.[id]||legacyItems.get(id);
 if(saved?.source==="shikimori"&&saved.shikiId)return saved;
 if(legacyPending.has(id))return legacyPending.get(id);
 var linked=Object.values(S.shikiAnime||{}).find(item=>Number(item.aniId)===id&&item.source==="shikimori"&&item.shikiId);
 if(!saved&&!linked)return null;
 var pending=(async()=>{
  try{
   var shikiId=Number(linked?.shikiId),mal=Number(saved?.mal);
   if(!shikiId&&mal>0){
    try{
     var verified=await fetchAnimePostersByIds([mal]);
     shikiId=Number(verified.find(item=>Number(item.malId)===mal)?.id)||0;
    }catch(error){console.warn("[AniWatch] Shikimori cross-ID lookup unavailable:",error)}
   }
   if(!shikiId&&saved){
    var names=[saved.n,saved.o].filter(Boolean).map(un);
    var title=names.find(Boolean);
    if(title){
     var matches=await fetchCatalogPage({query:title,limit:20,signal:AbortSignal.timeout(6000)});
     var exact=matches.filter(item=>[item.name,item.russian].some(name=>name&&names.some(wanted=>normTitle(name)===normTitle(wanted)))&&(!saved.y||Number(String(item.aired_on).slice(0,4))===Number(saved.y)));
     if(exact.length===1)shikiId=Number(exact[0].id);
    }
   }
   if(shikiId){
    var anime=shikiToItem(await fetchAnimeById(shikiId));
    anime.id=id;anime.aniId=id;anime.mal=anime.mal||mal||null;
    M[id]=anime;
    S.shikiAnime=S.shikiAnime||{};S.shikiAnime[id]=anime;
    return anime;
   }
  }catch(error){console.warn("[AniWatch] Legacy title mapping unavailable:",error)}
  if(saved){
   M[id]={...saved,shikiId:0,ban:"",img:""};
   return M[id];
  }
  return null;
 })().finally(()=>legacyPending.delete(id));
 legacyPending.set(id,pending);
 return pending;
}
async function ensureRouteItem(){
 var page=activePage();if(page!=="title"&&page!=="watch")return;
 var id=routeArgs()[0];if(!id)return;
 if(id<1000000000){await resolveLegacyItem(id);return}
 var existing=M[id]||S.shikiAnime?.[id];
 if(existing?.source==="shikimori"&&existing.detailsLoaded){M[id]=existing;return}
 try{
  var anime=shikiToItem(await fetchAnimeById(id-1000000000));
  if(existing){anime.aniId=existing.aniId;anime.mal=anime.mal||existing.mal;anime.img=anime.img||existing.img}
  M[id]=anime;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[id]=anime;
  if(!anime.img||!anime.mal)await xshikiPosters([anime],{resolveMalIds:true});
 }catch(error){
  if(existing)M[id]=existing;
  console.warn("[AniWatch] Title lookup:",error);
 }
}
function renderMissing(){
 document.title=tr("Тайтл не найден — AniWatch", "Anime no encontrado — AniWatch");
 app.innerHTML=('<section class="offline-state"><div class="eyebrow">404</div><h1>'+tr('Тайтл не найден', 'Anime no encontrado')+'</h1><p>'+tr('Не удалось загрузить это аниме. Ссылка могла устареть или возникла ошибка соединения.', 'No se pudo cargar el anime. Es posible que el enlace haya caducado o que se haya producido un error de conexión.')+'</p><a class="btn" href="')+pageUrl("catalog")+('">'+tr('Открыть каталог', 'Abrir catálogo')+'</a> <button class="btn ghost" type="button" data-a="reload">'+tr('Повторить', 'Reintentar')+'</button></section>')
}
var URL_FILTERS={y:"y",season:"season",status:"st",format:"f",sort:"o",score:"minScore"};
function initRouteFilters(){
 if(activePage()!=="catalog")return;
 var p=new URLSearchParams(location.search);
 F.q=(p.get("q")||"").trim();F.g=p.get("g")||"";
 Object.keys(URL_FILTERS).forEach(k=>{var v=p.get(k);if(v)xCF[URL_FILTERS[k]]=v});
}
function syncCatalogUrl(){
 if(activePage()!=="catalog"||!window.history||!history.replaceState)return;
 var o={q:xCF.q,g:xCF.g,y:xCF.y,season:xCF.season,status:xCF.st,format:xCF.f,sort:xCF.o==="POPULARITY_DESC"?"":xCF.o,score:xCF.minScore};
 try{history.replaceState(null,"",pageUrl("catalog",o))}catch(e){}
}
function draw(){renderRoute(V,T,()=>{P=null;if(INLINE_STREAM_PLAYER){INLINE_STREAM_PLAYER.destroy();INLINE_STREAM_PLAYER=null}},S);var visible=[];document.querySelectorAll("[data-anime-id]").forEach(el=>{var d=M[Number(el.dataset.animeId)];if(d)visible.push(d)});if(activePage()==="title"||activePage()==="watch"){var current=M[routeArgs()[0]];if(current)visible.push(current)}if(visible.length)xshikiPosters([...new Map(visible.map(d=>[d.id,d])).values()])}
function msg(a,t){var m=$("#ms");if(!m)return;var d=document.createElement("div"),e=document.createElement("em");e.textContent=a;d.append(e,document.createTextNode(String(t||"")));m.append(d);m.scrollTop=1e5}

var heroTouch=null;listen(document,"touchstart",e=>{var h=e.target.closest("#hw .hero-editorial");if(!h||e.touches.length!==1)return;heroTouch={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});listen(document,"touchend",e=>{if(!heroTouch)return;var p=heroTouch;heroTouch=null;if(!e.changedTouches.length||H.length<2)return;var dx=e.changedTouches[0].clientX-p.x,dy=e.changedTouches[0].clientY-p.y;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.25){featuredIndex=(featuredIndex+(dx<0?1:-1)+H.length)%H.length;showFeatured()}},{passive:true});
listen(document,"click",e=>{var t=e.target.closest("[data-a]");if(!t)return;var a=t.dataset.a,i=+t.dataset.i,v=t.dataset.v;
 if(a==="theme-toggle"){e.preventDefault();const next=document.documentElement.dataset.theme==="light"?"dark":"light";applySiteTheme(next);try{localStorage.setItem("aw.theme",next)}catch(error){}const light=next==="light";t.innerHTML=light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z"></path></svg>';t.setAttribute("aria-label",light?tr("Переключить на тёмную тему", "Cambiar al tema oscuro"):tr("Переключить на светлую тему", "Cambiar al tema claro"));t.title=light?tr("Тёмная тема", "Tema oscuro"):tr("Светлая тема", "Tema claro")}
 else if(a==="theme-set"){e.preventDefault();const preference=applySiteTheme(v);try{localStorage.setItem("aw.theme",preference)}catch(error){}document.querySelectorAll("[data-a='theme-set']").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.v===preference)));toast(preference==="light"?tr("Светлая тема включена", "Tema claro activado"):preference==="system"?tr("Используется тема системы", "Se usa el tema del sistema"):tr("Тёмная тема включена", "Tema oscuro activado"))}
 else if(a==="data-saver"){e.preventDefault();var enabled=document.documentElement.dataset.dataSaver!=="true";document.documentElement.dataset.dataSaver=String(enabled);try{localStorage.setItem("aw.dataSaver",enabled?"1":"0")}catch(error){}t.setAttribute("aria-pressed",String(enabled));toast(enabled?tr("Экономия трафика включена", "Ahorro de datos activado"):tr("Экономия трафика выключена", "Ahorro de datos desactivado"));posters.refresh();document.querySelectorAll("[data-a='data-saver']").forEach(button=>button.setAttribute("aria-pressed",String(enabled)))}
 else if(a==="report-anime"){e.preventDefault();var anime=M[routeArgs()[0]];if(!anime)return;var kind=prompt(tr("Что не так? Напиши: постер, название, серии, описание или другое.", "Indica qué quieres reportar: póster, título, episodios, descripción u otro."),tr("Другое", "Otro"));if(kind===null)return;var details=prompt(tr("Коротко опиши проблему (необязательно).", "Describe brevemente el problema (opcional)."),"")||"";var report=[tr("AniWatch: ошибка в карточке аниме", "AniWatch: problema en la ficha de anime"),tr("Название: ", "Título: ")+displayTitle(anime),"ID: "+anime.id+(anime.mal?" (MAL "+anime.mal+")":"")+(anime.shikiId?" (Shikimori "+anime.shikiId+")":""),tr("Категория: ", "Categoría: ")+kind,tr("Описание: ", "Descripción: ")+details,tr("Страница: ", "Página: ")+location.href].join("\n");if(navigator.clipboard?.writeText)navigator.clipboard.writeText(report).then(()=>toast(tr("Отчёт скопирован — отправь его команде проекта", "Informe copiado. Envíalo al equipo de AniWatch.")),()=>prompt(tr("Скопируй текст отчёта:", "Copia el texto del informe:"),report));else prompt(tr("Скопируй текст отчёта:", "Copia el texto del informe:"),report)}
 else if(a==="tonight-pick"){e.preventDefault();var genreId=$("#tonight-genre")?.value||"",format=$("#tonight-format")?.value||"any",resultHost=$("#tonight-result");if(!resultHost)return;resultHost.innerHTML=('<p class="m">'+tr('Ищем в каталоге Shikimori…', 'Buscando en el catálogo de Shikimori…')+'</p>');(async()=>{try{var label=$("#tonight-genre")?.selectedOptions?.[0]?.textContent?.trim()||"",kind=format==="movie"?"MOVIE":"",fallbackNotice="";async function collect(genre){var out=new Map(),eligible=[];for(var page=1;page<=3;page++){var batch=await fetchCatalogPage({page:page,limit:50,order:"ranked",genre:genre,format:kind});batch.forEach(item=>{if(Number(item.id)>0)out.set(Number(item.id),item)});var mapped=[...out.values()].map(shikiToItem).filter(item=>item&&item.shikiId>0&&(format!=="short"||(item.e>0&&item.e<=13)));eligible=mapped.filter(item=>{var ids=[item.id,item.shikiId+1000000000,item.aniId,item.mal].filter(Boolean).map(String);return !extra?.hidden(item.id)&&!ids.some(id=>S.hist?.[id]||S.watchedEpisodes?.[id]?.length||S.fav?.map(String).includes(id)||["completed","dropped"].includes(String(S.watchlist?.[id]||"")))});if(eligible.length)break}return eligible}var pool=await collect(genreId);if(!pool.length&&genreId){fallbackNotice=tr('По жанру «', 'Para el género «')+label+tr('» Shikimori не вернул подходящих тайтлов; ниже общая подборка по рейтингу Shikimori.', '», Shikimori no encontró títulos adecuados. Debajo tienes una selección basada en sus valoraciones generales.');pool=await collect("")}if(!pool.length){resultHost.innerHTML=('<p class="m">'+tr('Не нашлось тайтлов, подходящих под эти фильтры и твой список просмотра.', 'No encontramos títulos que coincidan con los filtros y tu lista.')+'</p>');return}var ranked=pool.slice().sort((a,b)=>Number(b.r||0)-Number(a.r||0)),shortlist=ranked.slice(0,Math.max(1,Math.ceil(ranked.length*.65))),summary=shortlist[Math.floor(Math.random()*shortlist.length)],pick=shikiToItem(await fetchAnimeById(summary.shikiId));pick.aniId=pick.aniId||summary.aniId;pick.c=summary.c||pick.c;pick.ban=summary.ban||pick.ban;M[pick.id]=pick;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[pick.id]=pick;resultHost.innerHTML=(fallbackNotice?'<p class="tonight-fallback-note">'+esc(fallbackNotice)+'</p>':"")+'<div class="tonight-pick">'+card(pick)+('<p>'+tr('Рейтинг Shikimori: ★ ', 'Valoración de Shikimori: ★ '))+(Number(pick.r||0).toFixed(1))+' · '+esc((pick.g||[]).slice(0,3).map(genreLabel).join(" · ")||tr("жанры не указаны", "géneros no indicados"))+'</p></div>';xshikiPosters([pick]).catch(error=>console.warn("[AniWatch] Tonight picker poster lookup failed:",error))}catch(error){console.warn("[AniWatch] Tonight picker Shikimori query failed:",error);resultHost.innerHTML=('<p class="m">'+tr('Не удалось загрузить каталог Shikimori. Проверь соединение и попробуй ещё раз.', 'No se pudo cargar el catálogo de Shikimori. Comprueba tu conexión e inténtalo de nuevo.')+'</p>')}})()}
 else if(a==="profile-recap"){e.preventDefault();var canvas=document.createElement("canvas");canvas.width=1200;canvas.height=630;var ctx=canvas.getContext("2d"),gradient=ctx.createLinearGradient(0,0,1200,630);gradient.addColorStop(0,"#17142b");gradient.addColorStop(1,"#42256d");ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,630);ctx.fillStyle="#bda4ff";ctx.font="bold 28px sans-serif";ctx.fillText(tr("ANIWATCH · МОИ ИТОГИ", "ANIWATCH · MI RESUMEN"),72,90);ctx.fillStyle="#fff";ctx.font="bold 54px sans-serif";ctx.fillText(String(S.name||tr("Мой профиль", "Mi perfil")).slice(0,24),72,190);var list=S.watchlist||{},entries=Object.values(list),completed=entries.filter(x=>x==="completed").length,episodes=Object.values(S.watchedEpisodes||{}).reduce((n,a)=>n+(Array.isArray(a)?new Set(a).size:0),0),hours=Math.round((Number((profileWatchStatsCache||{}).totalSeconds)||0)/3600);ctx.font="bold 38px sans-serif";[[tr("Аниме в списках", "Animes en listas"),entries.length],[tr("Завершено", "Completados"),completed],[tr("Отмечено серий", "Episodios marcados"),episodes],[tr("Часов просмотра", "Horas de reproducción"),hours]].forEach((item,index)=>{var x=72+(index%2)*540,y=310+Math.floor(index/2)*145;ctx.fillStyle="#c4b5fd";ctx.fillText(String(item[1]),x,y);ctx.fillStyle="#fff";ctx.font="24px sans-serif";ctx.fillText(item[0],x,y+42);ctx.font="bold 38px sans-serif"});ctx.fillStyle="#cbd5e1";ctx.font="18px sans-serif";ctx.fillText(tr("Создано локально · AniWatch", "Creado en este dispositivo · AniWatch"),72,590);canvas.toBlob(blob=>{if(!blob){toast(tr("Не удалось создать карточку", "No se pudo crear la tarjeta"));return}var link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="aniwatch-itogi.png";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);toast(tr("Карточка итогов скачана", "Tarjeta de resumen descargada"))},"image/png")}
 else if(a==="profile-entry"){e.preventDefault();if(AUTH_USER)location.href=PAGES.profile;else openAuthModal()}
 else if(a==="auth-close"){var authModal=document.getElementById("auth-modal");if(authModal)closeDialog(authModal)}
 else if(a==="recommendation-genre"){e.preventDefault();e.stopPropagation();S.recommendationGenres=Array.isArray(S.recommendationGenres)?S.recommendationGenres.slice():[];var genreName=String(v||"");var genreIndex=S.recommendationGenres.indexOf(genreName);if(genreIndex>=0)S.recommendationGenres.splice(genreIndex,1);else if(S.recommendationGenres.length<3)S.recommendationGenres.push(genreName);else{toast(tr("Можно выбрать не больше трёх жанров", "Puedes elegir hasta tres géneros"));return}sv();renderRecommendationStarter($("#recommendation-cards"),S.recommendationGenres)}
 else if(a==="recommendation-start"){e.preventDefault();e.stopPropagation();if(!(S.recommendationGenres||[]).length){toast(tr("Выбери хотя бы один жанр", "Elige al menos un género"));return}loadHomeRecommendations()}
 else if(a==="recommendation-dismiss"){e.preventDefault();e.stopPropagation();S.recommendationDismissed=S.recommendationDismissed||{};S.recommendationDismissed[i]="not_interested";sv();if(AUTH_USER)saveRecommendationFeedback(AUTH_USER.id,i).catch(error=>console.warn("[AniWatch] Recommendation feedback sync failed:",error));var item=t.closest(".recommendation-item");if(item)item.remove();if(!$("#recommendation-cards")?.children.length)$("#recommendation-cards").innerHTML=('<p class="m">'+tr('На сегодня подборка закончилась. Новые варианты появятся после обновления каталога.', 'Ya viste las recomendaciones de hoy. Habrá más cuando se actualice el catálogo.')+'</p>');toast(tr("Убрали тайтл из рекомендаций", "Anime retirado de las recomendaciones"))}
 else if(a=="fav"){e.preventDefault();e.stopPropagation();var k=S.fav.indexOf(i),active=k<0;if(active)S.fav.push(i);else S.fav.splice(k,1);sv();document.querySelectorAll('[data-a="fav"][data-i="'+i+'"]').forEach(b=>{b.classList.toggle("active",active);b.classList.toggle("is-favorite",active);b.setAttribute("aria-pressed",String(active));b.setAttribute("aria-label",active?tr("Убрать из избранного", "Quitar de favoritos"):tr("Добавить в избранное", "Añadir a favoritos"));if(b.classList.contains("title-fav-btn"))b.innerHTML=active?tr("♥ В избранном", "♥ En favoritos"):tr("♡ В избранное", "♡ En favoritos");else b.textContent=active?"♥":"♡"});toast(active?tr("Добавлено в избранное", "Añadido a favoritos"):tr("Убрано из избранного", "Quitado de favoritos"))}
 else if(a==="episode-range"){e.preventDefault();e.stopPropagation();applyEpisodeRange(Number(t.dataset.from),Number(t.dataset.to))}
 else if(a==="episode-jump-go"){e.preventDefault();e.stopPropagation();jumpToEpisode($("#episode-jump")?.value,i)}
 else if(a==="episode-last-watched"){e.preventDefault();e.stopPropagation();var historyEntry=S.hist&&S.hist[i],lastList=watchedFor(i),lastEpisode=Number(historyEntry&&historyEntry.ep)||(lastList.length?Math.max(...lastList):0);if(lastEpisode>0)jumpToEpisode(lastEpisode,i);else toast(tr("Ты ещё не начинал смотреть это аниме", "Todavía no has empezado a ver este anime"))}
 else if(a==="episode-toggle"){e.preventDefault();e.stopPropagation();var watched=watchedFor(i),already=watched.includes(Number(v));setEpisodeWatched(i,v,!already);toast(!already?tr("Серия отмечена как просмотренная", "Episodio marcado como visto"):tr("Отметка о просмотре снята", "Episodio desmarcado"))}
 else if(a==="inline-watch"){e.preventDefault();e.stopPropagation();var inlineAnime=M[i];if(inlineAnime)startInlineWatch(inlineAnime,Number(v)||1)}
 else if(a==="anime-media-open"){
  e.preventDefault();e.stopPropagation();
  var src=safeAnimeMediaUrl(t.dataset.src),title=t.dataset.title||tr("Просмотр", "Reproducción");
  if(src){
   var overlay=document.createElement("div");overlay.className="anime-media-lightbox";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",title);
   overlay.innerHTML=('<div class="anime-media-lightbox-panel"><button type="button" class="anime-media-lightbox-close" aria-label="'+tr('Закрыть', 'Cerrar')+'">×</button>')+(t.dataset.kind==="video"?'<iframe src="'+esc(src)+'" title="'+esc(title)+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>':'<img src="'+esc(src)+'" alt="'+esc(title)+'">')+'<span>'+esc(title)+'</span></div>';
   overlay.addEventListener("click",event=>{if(event.target===overlay||event.target.closest(".anime-media-lightbox-close"))closeDialog(overlay)});
   document.body.appendChild(overlay);
   openDialog(overlay);
  }
 }
 else if(a=="desc"){var p=$("#td"),open=t.getAttribute("aria-expanded")==="true";if(p){p.classList.toggle("collapsed",open);t.setAttribute("aria-expanded",String(!open));t.textContent=open?tr("Читать полностью", "Leer más"):tr("Свернуть", "Mostrar menos")}}
 else if(a=="rate"){S.rate[i]=+v;if(extra)logRating(M[i],+v);sv();draw()}
 else if(a=="random"){if(activePage()==="random")xrandom();else location.href=pageUrl("random")}
 else if(a=="g"){location.href=pageUrl("catalog",{g:v})}
 else if(a=="list-filter"){F.listStatus=v;V.mylist()}
 else if(a==="mylist-reload"){myListCloudAt=0;V.mylist()}
 else if(a==="collections-reload"){loadCollectionsView(routeArgs())}
  else if(a==="calendar-reload"){loadCalendar(true)}
  else if(a==="calendar-filter"){calendarFilter=v==="mine"?"mine":"all";renderCalendarCurrent()}
  else if(a==="calendar-day"){calendarSelectedDate=String(v||"");renderCalendarCurrent()}
  else if(a==="calendar-follow"){
   var shikiFollowId=String(v||""),followEnabled=!calendarFollows[shikiFollowId];
   (async()=>{
    try{
     if(AUTH_USER)await saveCalendarFollow(AUTH_USER.id,shikiFollowId,followEnabled);
     else{S.calendarFollows=S.calendarFollows||{};if(followEnabled)S.calendarFollows[shikiFollowId]={notifyBefore:true,notifyRelease:true};else delete S.calendarFollows[shikiFollowId];sv()}
     if(followEnabled)calendarFollows[shikiFollowId]={notifyBefore:true,notifyRelease:true};else delete calendarFollows[shikiFollowId];
     renderCalendarCurrent();
     toast(followEnabled?tr("Аниме добавлено в отслеживание", "Ahora sigues este anime"):tr("Аниме убрано из отслеживания", "Ya no sigues este anime"));
    }catch(error){console.error("[AniWatch] Calendar follow update failed:",error);toast(error.message||tr("Не удалось изменить отслеживание", "No se pudo cambiar el seguimiento"))}
   })()
  }
  else if(a==="calendar-push-toggle"){
   (async()=>{
    if(!AUTH_USER){openAuthModal();toast(tr("Войди в аккаунт, чтобы включить push-уведомления", "Inicia sesión para activar las notificaciones"));return}
    try{
     if(calendarPushState.enabled)await disableCalendarPush(AUTH_USER.id);
     else await enableCalendarPush(AUTH_USER.id);
     calendarPushState=await getCalendarPushState();
     renderCalendarCurrent();
     toast(calendarPushState.enabled?tr("Push-уведомления включены", "Notificaciones activadas"):tr("Push-уведомления отключены", "Notificaciones desactivadas"));
    }catch(error){console.warn("[AniWatch] Calendar push setup failed:",error);toast(error.message||tr("Не удалось настроить push-уведомления", "No se pudieron configurar las notificaciones"))}
   })()
  }
 else if(a==="add-to-collection"){
  if(!AUTH_USER){toast(tr("Войди в аккаунт, чтобы создавать коллекции", "Inicia sesión para crear colecciones"));return}
  listCollections(AUTH_USER.id).then(rows=>{
   var own=rows.filter(row=>row.owner_id===AUTH_USER.id),host=$("#collection-picker");
   if(!host){host=document.createElement("div");host.id="collection-picker";host.className="collection-picker";var actions=$(".title-actions");if(actions)actions.insertAdjacentElement("afterend",host)}
   if(!host)return;
   host.innerHTML=own.length?('<label>'+tr('Добавить в мою коллекцию', 'Añadir a mi colección')+'<select id="collection-picker-select">')+own.map(row=>'<option value="'+row.id+'">'+esc(row.title)+'</option>').join("")+('</select></label><button class="btn" type="button" data-a="collection-add-current">'+tr('Добавить', 'Añadir')+'</button>'):('<span>'+tr('Сначала создай коллекцию.', 'Crea primero una colección.')+'</span> <a href="collections.html">'+tr('Открыть коллекции', 'Abrir colecciones')+'</a>');
  }).catch(error=>toast(error.message||tr("Не удалось загрузить коллекции", "No se pudieron cargar las colecciones")));
 }
 else if(a==="collection-add-current"){
  var targetId=$("#collection-picker-select")?.value,animeId=routeArgs()[0],anime=M[animeId];
  if(!targetId||!anime){toast(tr("Не удалось определить коллекцию или аниме", "No se pudo identificar la colección o el anime"));return}
  addCollectionAnime(targetId,anime).then(()=>toast(tr("Аниме добавлено в коллекцию", "Anime añadido a la colección"))).catch(error=>toast(error.message||tr("Не удалось добавить аниме", "No se pudo añadir el anime")));
 }
 else if(a==="collection-rate"){if(!AUTH_USER){toast(tr("Войди в аккаунт, чтобы оценить коллекцию", "Inicia sesión para valorar la colección"));return}var collectionId=new URLSearchParams(location.search).get("id");rateCollection(collectionId,AUTH_USER.id,+v).then(()=>loadCollectionsView([collectionId])).then(()=>toast(tr("Оценка сохранена", "Valoración guardada"))).catch(error=>toast(error.message||tr("Не удалось сохранить оценку", "No se pudo guardar la valoración")))}
 else if(a==="collection-add-search-item"){
  if(!AUTH_USER){toast(tr("Войди в аккаунт, чтобы управлять коллекциями", "Inicia sesión para gestionar tus colecciones"));return}
  var selectedAnime=M[Number(t.dataset.id)],selectedCollection=routeArgs()[0];
  if(!selectedAnime||!selectedCollection){toast(tr("Не удалось определить аниме или коллекцию", "No se pudo identificar el anime o la colección"));return}
  t.disabled=true;t.textContent=tr("Добавляем…", "Añadiendo…");
  addCollectionAnime(selectedCollection,selectedAnime).then(()=>{toast(tr("Аниме добавлено в коллекцию", "Anime añadido a la colección"));loadCollectionsView(routeArgs())}).catch(error=>{console.error("[AniWatch] Collection add failed:",error);toast(error.message||tr("Не удалось добавить аниме", "No se pudo añadir el anime"));t.disabled=false;t.textContent=tr("Добавить", "Añadir")});
 }
 else if(a==="collection-remove-item"){removeCollectionAnime(t.dataset.id).then(()=>loadCollectionsView(routeArgs())).then(()=>toast(tr("Аниме удалено из коллекции", "Anime quitado de la colección"))).catch(error=>toast(error.message||tr("Не удалось удалить", "No se pudo eliminar")))}
 else if(a==="collection-delete"){if(!confirm(tr("Удалить коллекцию вместе со всеми её аниме и оценками?", "¿Eliminar la colección con todos sus animes y valoraciones?")))return;var collectionId=new URLSearchParams(location.search).get("id");deleteCollection(collectionId).then(()=>{toast(tr("Коллекция удалена", "Colección eliminada"));location.href="collections.html"}).catch(error=>toast(error.message||tr("Не удалось удалить коллекцию", "No se pudo eliminar la colección")))}
 else if(a=="slide"&&H.length>1){featuredIndex=(featuredIndex+(+v)+H.length)%H.length;showFeatured()}
 else if(a=="slide-to"&&H.length>1){featuredIndex=(+v)%H.length;showFeatured()}
 else if(a=="pp"&&P){P.on=!P.on;tick(0);pauseSave();broadcastPlayback("playback")}
 else if(a=="sp"&&P){var s=[1,1.25,1.5,2];P.sp=s[(s.indexOf(P.sp)+1)%4];t.textContent=P.sp+"×";broadcastPlayback("playback")}
 else if(a=="seek"&&P){var r=t.getBoundingClientRect();P.t=Math.round((e.clientX-r.left)/r.width*DUR);tick(0);broadcastPlayback("playback")}
 else if(a=="room"){S.room=createRoomCode();S.roomHost=true;S.roomAnime=0;S.roomEpisode=0;sv();location.href=pageUrl("home")}
 else if(a==="room-invite-friends"){openRoomInvitePanel()}
  else if(a==="room-invite-close"){var invitePanel=$("#room-invite-panel");if(invitePanel)invitePanel.hidden=true}
  else if(a==="room-send-invite"){if(!AUTH_USER||!P||!S.room){toast(tr("Комната недоступна", "La sala no está disponible"));return}t.disabled=true;t.textContent=tr("Отправляем…", "Enviando…");sendWatchInvite(AUTH_USER.id,t.dataset.id,S.room,P.d.id,P.n).then(()=>{t.textContent=tr("Отправлено", "Enviada");t.disabled=true;toast(tr("Приглашение отправлено", "Invitación enviada"))}).catch(error=>{t.disabled=false;t.textContent=tr("Пригласить", "Invitar");toast(error.message||tr("Не удалось отправить приглашение", "No se pudo enviar la invitación"))})}
  else if(a==="friend-add"){if(!AUTH_USER){openAuthModal();return}t.disabled=true;sendFriendRequest(AUTH_USER.id,t.dataset.id).then(result=>{toast(result==="accepted"?tr("Вы теперь друзья", "Ya sois amigos"):tr("Заявка отправлена", "Solicitud enviada"));loadTogetherView()}).catch(error=>{t.disabled=false;toast(error.message||tr("Не удалось добавить друга", "No se pudo añadir al amigo"))})}
  else if(a==="friend-accept"||a==="friend-decline"){if(!AUTH_USER)return;respondFriendRequest(t.dataset.id,AUTH_USER.id,a==="friend-accept").then(()=>{toast(a==="friend-accept"?tr("Теперь вы друзья", "Ya sois amigos"):tr("Заявка отклонена", "Solicitud rechazada"));loadTogetherView()}).catch(error=>toast(error.message||tr("Не удалось обработать заявку", "No se pudo procesar la solicitud")))}
  else if(a==="friend-remove"){if(!confirm(tr("Удалить эту связь?", "¿Eliminar este vínculo?")))return;removeFriend(t.dataset.id).then(()=>{toast(tr("Готово", "Listo"));loadTogetherView()}).catch(error=>toast(error.message||tr("Не удалось удалить", "No se pudo eliminar")))}
  else if(a==="invite-accept"){if(!AUTH_USER)return;respondWatchInvite(t.dataset.id,AUTH_USER.id,true).then(invite=>{S.room=invite.room_code;S.roomHost=false;
   try{sessionStorage.setItem("aw.duo",JSON.stringify({code:S.room,owner:AUTH_USER.id,guest:true}))}catch{};S.roomAnime=Number(invite.anime_id);S.roomEpisode=Number(invite.episode)||1;sv();location.href=watchUrl(invite.anime_id,invite.episode)+"&room="+encodeURIComponent(invite.room_code)+"&guest=1"}).catch(error=>toast(error.message||tr("Приглашение уже недействительно", "La invitación ya no es válida")))}
  else if(a==="invite-decline"){if(!AUTH_USER)return;respondWatchInvite(t.dataset.id,AUTH_USER.id,false).then(()=>{toast(tr("Приглашение отклонено", "Invitación rechazada"));loadTogetherView()}).catch(error=>toast(error.message||tr("Не удалось отклонить приглашение", "No se pudo rechazar la invitación")))}
  else if(a==="social-reload"){loadTogetherView()}
  else if(a=="room-copy"&&S.room){var invite=new URL(location.href);invite.searchParams.set("room",S.room);invite.searchParams.set("guest","1");var inviteText=invite.toString();if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(inviteText).then(()=>toast(tr("Ссылка-приглашение скопирована", "Enlace de invitación copiado"))).catch(()=>prompt(tr("Скопируй ссылку на комнату:", "Copia el enlace de la sala:"),inviteText));else prompt(tr("Скопируй ссылку на комнату:", "Copia el enlace de la sala:"),inviteText)}
 else if(a=="room-leave"){disconnectRoom();ROOM_CONNECTED=false;S.room="";S.roomHost=false;S.roomAnime=0;S.roomEpisode=0;sv();toast(tr("Вы вышли из комнаты", "Has salido de la sala"));location.href=watchUrl(P.d.id,P.n)}
 else if(a==="auth-mode"){var mode=v==="signup"?"signup":"login";document.querySelectorAll("[data-auth-mode]").forEach(b=>b.classList.toggle("on",b.dataset.authMode===mode));var modeInput=document.querySelector("#auth-form [name=auth-mode]");if(modeInput)modeInput.value=mode;var pass=$("#auth-password");if(pass)pass.autocomplete=mode==="signup"?"new-password":"current-password";var n=$("#auth-username-wrap");if(n)n.hidden=mode!=="signup";var ew=$("#auth-email-wrap");if(ew)ew.hidden=mode!=="signup";var emailInput=$("#auth-email");if(emailInput)emailInput.required=mode==="signup";var lw=$("#auth-login-wrap");if(lw)lw.hidden=mode==="signup";var loginInput=$("#auth-login");if(loginInput)loginInput.required=mode!=="signup";var submit=$("#auth-submit");if(submit)submit.textContent=mode==="signup"?tr("Создать аккаунт", "Crear cuenta"):tr("Войти", "Entrar");var status=$("#auth-message");if(status)status.textContent=""}
 else if(a==="profile-avatar"){var avatarInput=$("#profile-avatar-file");if(avatarInput)avatarInput.click()}else if(a==="profile-banner"){var bannerInput=$("#profile-banner-file");if(bannerInput)bannerInput.click()}else if(a==="profile-share"){var shareUrl=location.origin+location.pathname+"?user="+encodeURIComponent(AUTH_USER?.id||"");if(navigator.clipboard?.writeText){navigator.clipboard.writeText(shareUrl).then(()=>toast(tr("Ссылка скопирована", "Enlace copiado"))).catch(()=>toast(shareUrl))}else toast(shareUrl)}else if(a==="auth-logout"){handleAuthLogout()}
 else if(a=="acc"){S.acc=v;sv();hd()}
 else if(a=="export"){exportBackup()}else if(a=="import"){var fileInput=$("#backup-file");if(fileInput)fileInput.click()}else if(a=="reset"){S={};df();sv();toast(tr("Данные сброшены", "Datos restablecidos"));draw()}else if(a=="reload"){location.reload()}});
listen(document,"submit",async e=>{e.preventDefault();var f=e.target.id;
 if(f=="site-search"){var sq=($("#q").value||"").trim();if(activePage()==="catalog"){F.q=sq;rc()}else location.href=pageUrl("catalog",{q:sq});return}
  if(f==="friend-search-form"){if(!AUTH_USER){openAuthModal();return}var query=($("#friend-search")?.value||"").trim(),host=$("#friend-search-results");if(!host)return;host.innerHTML=('<p class="social-empty">'+tr('Ищем пользователей…', 'Buscando usuarios…')+'</p>');try{var found=await searchProfiles(query,AUTH_USER.id);host.innerHTML=found.length?found.map(person=>{var avatar=person.avatar_url&&/^https:\/\//i.test(person.avatar_url)?'<img src="'+esc(person.avatar_url)+'" alt="">':'<span>'+esc(String(person.username||"?").slice(0,1).toUpperCase())+'</span>';return '<article class="social-person"><div class="social-avatar">'+avatar+'</div><div class="social-person-info"><b><a href="profile.html?user='+encodeURIComponent(person.id)+'">'+esc(person.username||tr("Пользователь", "Usuario"))+'</a></b><small>AniWatch</small></div><button class="btn" type="button" data-a="friend-add" data-id="'+esc(person.id)+('">'+tr('Добавить', 'Añadir')+'</button></article>')}).join(""):('<p class="social-empty">'+tr('Никого не нашли. Проверь написание ника.', 'No encontramos a nadie. Comprueba el nombre de usuario.')+'</p>')}catch(error){host.innerHTML='<p class="social-error">'+esc(error.message||tr("Ошибка поиска", "Error de búsqueda"))+'</p>'}return;}
 if(f==="playback-settings-form"){var playbackData=new FormData(e.target);S.autoNextEpisode=playbackData.has("auto_next_episode");sv();toast(tr("Настройки просмотра сохранены", "Ajustes de reproducción guardados"));V.profile();return}
 if(f==="library-import-form"){
  if(e.target.dataset.busy==="1")return;
  var importForm=e.target,importData=new FormData(importForm),importSource=String(importData.get("source")||""),importName=String(importData.get("username")||""),importUpdate=importData.has("update_existing");
  var importStatus=$("#library-import-status"),importButton=importForm.querySelector('button[type="submit"]');
  importForm.dataset.busy="1";if(importButton){importButton.disabled=true;importButton.textContent=tr("Загружаем…", "Cargando…")}
  if(importStatus)importStatus.textContent=tr("Загружаем публичный список…", "Cargando lista pública…");
  try{
   var imported=await fetchLibrary(importSource,importName);
   if(!imported.length)throw new Error(tr("В публичном списке нет тайтлов.", "La lista pública no contiene animes."));
   imported.forEach(function(entry){
    var item=entry.source==="shikimori"?shikiToItem(entry.anime):(entry.media?mp(entry.media):null);
    if(item&&Number(item.id)){M[item.id]=item;S.shikiAnime=S.shikiAnime||{};S.shikiAnime[item.id]=item}
   });
   var merged=mergeImportedLibrary(S,imported,{updateExisting:importUpdate});
   S=merged.state;sv();
   if(AUTH_USER){
    var importProgress=imported.filter(entry=>Array.isArray(entry.watched)&&entry.watched.length).map(entry=>({animeId:entry.id,episodes:entry.watched}));
    if(importProgress.length)saveEpisodeProgressBatch(importProgress,AUTH_USER.id).catch(error=>console.warn("[AniWatch] Imported episode progress sync failed; marks stay local:",error));
   }
   var summary=tr("Добавлено: ", "Añadidos: ")+merged.added+tr(", обновлено: ", ", actualizados: ")+merged.updated+tr(", пропущено: ", ", omitidos: ")+merged.skipped+tr(". Отмечено серий: ", ". Episodios marcados: ")+merged.watchedMarked+".";
   if(importStatus)importStatus.textContent=tr("Импорт завершён. ", "Importación completada. ")+summary+tr(" Статистика обновится после перезагрузки страницы.", " Las estadísticas se actualizarán al recargar la página.");
   toast(tr("Библиотека импортирована: добавлено ", "Biblioteca importada. Añadidos: ")+merged.added);
  }catch(error){
   console.warn("[AniWatch] Library import failed:",error);
   if(importStatus)importStatus.textContent=error.message||tr("Не удалось импортировать список.", "No se pudo importar la lista.");
   toast(error.message||tr("Не удалось импортировать список", "No se pudo importar la lista"));
  }finally{
   delete importForm.dataset.busy;
   if(importButton){importButton.disabled=false;importButton.textContent=tr("Импортировать", "Importar")}
  }
  return;
 }
 if(f==="profile-form"){var bio=String(new FormData(e.target).get("bio")||"").trim();if(bio.length>280){toast(tr("Описание слишком длинное.", "La descripción es demasiado larga."));return}try{if(AUTH_USER)await saveProfileDetails({bio},AUTH_USER.id);S.bio=bio;sv();toast(tr("Описание сохранено", "Descripción guardada"));V.profile()}catch(error){console.error("[AniWatch] Profile save failed:",error);toast(error.message||tr("Не удалось сохранить профиль", "No se pudo guardar el perfil"))}return}
 if(f==="profile-privacy-form"){if(!AUTH_USER){toast(tr("Войди в аккаунт, чтобы менять приватность.", "Inicia sesión para cambiar la privacidad."));return}var form=e.target,fd=new FormData(form);try{var saved=await saveProfilePrivacy({profile_visibility:fd.get("profile_visibility"),show_stats:fd.has("show_stats"),show_favorites:fd.has("show_favorites")},AUTH_USER.id);S.profileVisibility=saved.profile_visibility;S.showStats=saved.show_stats;S.showFavorites=saved.show_favorites;sv();toast(tr("Настройки приватности сохранены", "Ajustes de privacidad guardados"));V.profile()}catch(error){console.error("[AniWatch] Privacy save failed:",error);toast(error.message||tr("Не удалось сохранить приватность", "No se pudieron guardar los ajustes de privacidad"))}return}
 if(f==="collection-create-form"||f==="collection-edit-form"){
  if(!AUTH_USER){toast(tr("Войди в аккаунт, чтобы управлять коллекциями", "Inicia sesión para gestionar las colecciones"));return}
  var fd=new FormData(e.target),collectionId=new URLSearchParams(location.search).get("id");
  try{
   if(f==="collection-create-form"){var created=await createCollection(AUTH_USER.id,{title:fd.get("title"),description:fd.get("description"),cover_url:fd.get("cover_url"),is_public:fd.has("is_public")});toast(tr("Коллекция создана", "Colección creada"));location.href="collections.html?id="+encodeURIComponent(created.id);}
   else if(f==="collection-edit-form"){await updateCollection(collectionId,{title:fd.get("title"),description:fd.get("description"),cover_url:fd.get("cover_url"),is_public:fd.has("is_public")});toast(tr("Изменения сохранены", "Cambios guardados"));await loadCollectionsView([collectionId]);}
   else{var anime=M[Number(fd.get("anime_id"))];if(!anime)throw new Error(tr("Сначала выбери аниме", "Elige primero un anime"));await addCollectionAnime(collectionId,anime);toast(tr("Аниме добавлено", "Anime añadido"));await loadCollectionsView([collectionId]);}
  }catch(error){console.error("[AniWatch] Collection action failed:",error);toast(error.message||tr("Не удалось выполнить действие", "No se pudo completar la acción"))}
  return;
 }
 if(f==="auth-form"){handleAuthSubmit(e.target);return}
 if(f=="cf"){var v=$("#ci").value.trim();if(!v)return;if(!ROOM_CONNECTED){toast(tr("Нет соединения с комнатой", "No hay conexión con la sala"));return}msg(S.name||tr("Вы", "Tú"),v);sendRoomEvent("chat",{name:S.name||tr("Гость", "Invitado"),text:v.slice(0,500)}).catch(()=>toast(tr("Не удалось отправить сообщение", "No se pudo enviar el mensaje")));$("#ci").value=""}
 if(f==="jf"){var code=$("#jc").value.trim().toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12);if(!code)return;var joinSettled=false,joinTimer=null;toast(tr("Ищем ведущего комнаты…", "Buscando al anfitrión…"));connectRoom(code,{name:S.name||tr("Гость", "Invitado"),host:false,onEvent:payload=>{if(joinSettled||payload.type!=="state"||!payload.host||!Number(payload.animeId))return;var animeId=Number(payload.animeId),episode=Math.max(1,Number(payload.episode)||1);joinSettled=true;if(joinTimer)clearTimeout(joinTimer);S.room=code;S.roomHost=false;S.roomAnime=animeId;S.roomEpisode=episode;sv();location.href=routeWatchUrl(animeId,episode)+"&room="+encodeURIComponent(code)+"&guest=1"}}).then(()=>{joinTimer=setTimeout(()=>{if(joinSettled)return;joinSettled=true;disconnectRoom();toast(tr("Ведущий не ответил. Проверь код и попробуй снова.", "El anfitrión no respondió. Comprueba el código e inténtalo de nuevo."))},8000);return sendRoomEvent("request-state",{name:S.name||tr("Гость", "Invitado")})}).catch(error=>{if(joinSettled)return;joinSettled=true;if(joinTimer)clearTimeout(joinTimer);disconnectRoom();toast(error.message||tr("Не удалось подключиться к комнате", "No se pudo conectar a la sala"))});return}});
listen(document,"input",e=>{if(e.target.id==="collection-anime-search"){clearTimeout(collectionSearchTimer);var value=e.target.value;collectionSearchTimer=setTimeout(()=>searchCollectionAnime(value),350)}});
listen(document,"input",e=>{var i=e.target.id;
 if(i==="episode-jump"){var value=e.target.value;if(value&&Number(value)>0&&$("#episode-range-list")){var from=Math.floor((Number(value)-1)/100)*100+1;applyEpisodeRange(from,from+99)}return}
 if(i=="q"&&activePage()==="catalog"){F.q=e.target.value.trim();rc()}
 if(i=="nm"){S.name=e.target.value.trim()||"Гость";sv();hd()}});
listen(document,"keydown",e=>{if(e.target.id==="episode-jump"&&e.key==="Enter"){e.preventDefault();jumpToEpisode(e.target.value,e.target.dataset.i||routeArgs()[0])}});
listen(document,"change",async e=>{if(e.target.id==="profile-avatar-file"){var file=e.target.files&&e.target.files[0];e.target.value="";if(!file)return;try{if(AUTH_USER){S.avatar=await uploadProfileAvatar(file,AUTH_USER.id)}else{if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>1024*1024)throw new Error(tr("Выбери JPG, PNG или WebP до 1 МБ.", "Elige una imagen JPG, PNG o WebP de hasta 1 MB."));S.avatar=await new Promise((resolve,reject)=>{var reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file)})}sv();hd();toast(tr("Фото профиля обновлено", "Foto de perfil actualizada"));V.profile()}catch(error){toast(error.message||tr("Не удалось загрузить фото", "No se pudo subir la foto"))};return}if(e.target.id==="profile-banner-file"){var bannerFile=e.target.files&&e.target.files[0];e.target.value="";if(!bannerFile)return;try{if(AUTH_USER){S.banner=await uploadProfileBanner(bannerFile,AUTH_USER.id)}else{if(!["image/jpeg","image/png","image/webp"].includes(bannerFile.type)||bannerFile.size>1024*1024)throw new Error(tr("Выбери JPG, PNG или WebP до 1 МБ.", "Elige una imagen JPG, PNG o WebP de hasta 1 MB."));S.banner=await new Promise((resolve,reject)=>{var reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(bannerFile)})}sv();toast(tr("Обложка профиля обновлена", "Portada de perfil actualizada"));V.profile()}catch(error){toast(error.message||tr("Не удалось загрузить обложку", "No se pudo subir la portada"))}return}if(e.target.id==="backup-file"){var selected=e.target.files&&e.target.files[0];importBackup(selected);e.target.value="";return}if(e.target.id=="so"){F.s=e.target.value;rc()}if(e.target.id=="status-filter"){F.status=e.target.value;rc()}if(e.target.id=="anime-list-status"){var id=+e.target.dataset.id,value=e.target.value;if(value)S.watchlist[id]=value;else{extra?.remember(id,S.watchlist[id]);delete S.watchlist[id]}sv();toast(value?tr("Статус сохранён", "Estado guardado"):tr("Удалено из списка", "Quitado de la lista"))}});
listen(window,"keydown",e=>{if(e.key==="Escape"){var authModal=document.getElementById("auth-modal");if(authModal){closeDialog(authModal);return}var lightbox=document.querySelector(".anime-media-lightbox");if(lightbox){closeDialog(lightbox);return}}if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;var video=$("#stream-player video");if(!video)return;
 if(e.code==="Space"){e.preventDefault();if(video.paused)video.play().catch(()=>{});else video.pause()}else if(e.code==="ArrowRight"){video.currentTime=Math.min(video.duration||video.currentTime+10,video.currentTime+10)}else if(e.code==="ArrowLeft"){video.currentTime=Math.max(0,video.currentTime-10)}});
listen(document,"input",e=>{if(e.target.id!=="cs")return;xCF.q=e.target.value;F.q=xCF.q;var hq=$("#q");if(hq)hq.value=xCF.q;clearTimeout(xCF.h);xCF.h=setTimeout(()=>xcq(true),450)});
 listen(document,"change",e=>{var map={"cf-g":"g","cf-y":"y","cf-season":"season","cf-st":"st","cf-f":"f","cf-r":"minScore","cf-o":"o"};if(map[e.target.id]){xCF[map[e.target.id]]=e.target.value;xcq(true)}});
 listen(document,"click",e=>{if(e.target.closest("[data-xr]")){xcq(false);return}if(e.target.closest("[data-cf-reset]")){xCF.g="";xCF.y="";xCF.season="";xCF.st="";xCF.f="";xCF.o="POPULARITY_DESC";xCF.minScore="";xCF.q="";F.q="";F.g="";["cs","cf-g","cf-y","cf-season","cf-st","cf-f","cf-r","cf-o"].forEach(id=>{var el=$("#"+id);if(el)el.value=id==="cf-o"?"POPULARITY_DESC":""});var hq=$("#q");if(hq)hq.value="";xcq(true)}});
 addEventListener("pagehide",()=>{stashItems();disconnectRoom();if(socialChannelCleanup){socialChannelCleanup();socialChannelCleanup=null}});
const extra=isSpanish()?null:extend({
 app, state:()=>S, user:()=>AUTH_USER, media:()=>M, save:sv, toast, escape:esc, card, row,
 title:d=>d?un(displayTitle(d)):"", convert:shikiToItem, detail:fetchAnimeById, load:fetchCatalogPage,
 lists:LISTS, catalog:()=>D, redraw:draw, player:()=>STREAM_PLAYER
});
boot().catch(error=>{
 console.error("[AniWatch] Startup failed",error);
 if(!app.querySelector(".home-layout,.watch-layout,.title-page"))app.innerHTML='<section class="offline-state"><h1>'+tr("Не удалось открыть страницу","No se pudo abrir la página")+'</h1><a class="btn" href="catalog.html">'+tr("Каталог","Catálogo")+'</a> <button type="button" class="btn ghost" data-a="reload">'+tr("Повторить","Reintentar")+'</button></section>';
});
})();
