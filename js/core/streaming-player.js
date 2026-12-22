import { getLanguage, isSpanish, tr } from "./i18n.js";
import {voiceBadge} from "../plus/playback.js";
import { displayTitle } from "./anime-language.js";
import { mountAnimeAV1 } from "./animeav1-player.js";
import {searchKodikAnime,getKodikEpisodeLink} from "../api/kodik.js";
import {resolveKodikDomain} from "../api/kodik-replacer.js";
const LIBERTY_BASES=["https://api.anilibria.app/api/v1","https://aniliberty.top/api/v1"];
let hlsLoader=null,hlsInstance=null;
const textOf=v=>typeof v==="string"?v:v&&typeof v==="object"?(v.main||v.english||v.russian||""):"";
const releaseName=r=>textOf(r?.name)||r?.title||r?.name_english||r?.alias||tr("Без названия","Sin título");
const clean=s=>String(s||"").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[^a-zа-я0-9]+/gi," ").trim();
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function requestJson(url,timeout=9000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const response=await fetch(url,{headers:{Accept:"application/json"},signal:controller.signal});if(!response.ok)throw new Error("HTTP "+response.status);return await response.json()}finally{clearTimeout(timer)}}
async function libertyRequest(path){const tasks=LIBERTY_BASES.map(base=>requestJson(base+path,6500));let last;for(const task of tasks){try{return await task}catch(error){last=error}}throw last||new Error(tr("Резервный плеер недоступен","El reproductor alternativo no está disponible"))}
function loadHls(){if(window.Hls)return Promise.resolve(window.Hls);if(hlsLoader)return hlsLoader;hlsLoader=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js";script.async=true;script.onload=()=>window.Hls?resolve(window.Hls):reject(new Error(tr("HLS.js не загрузился","No se pudo cargar HLS.js")));script.onerror=()=>{script.remove();reject(new Error(tr("Не удалось загрузить HLS-плеер","No se pudo cargar el reproductor HLS")))};document.head.appendChild(script)});return hlsLoader.catch(error=>{hlsLoader=null;throw error})}
const releaseNames=r=>{const n=r?.name||{};return [...new Set([n.main,n.english,n.alternative,n.russian,r?.title,r?.name_english,r?.name_ru,r?.alias,...(Array.isArray(r?.names)?r.names:[])].map(textOf).map(x=>String(x||"").trim()).filter(Boolean))]};
const animeNames=anime=>[anime?.n,anime?.o,anime?.title,anime?.originalTitle].map(x=>String(x||"").trim()).filter(Boolean);
const scoreRelease=(r,anime)=>{const candidates=releaseNames(r).map(clean).filter(Boolean),wanted=animeNames(anime).map(clean).filter(Boolean);if(!candidates.length||!wanted.length)return 99;let best=99;for(const a of candidates)for(const b of wanted){if(a===b)best=0}return best};
async function searchLibertyReleases(anime){const names=[...new Set(animeNames(anime))];let all=[];for(const query of names){try{const result=await libertyRequest("/app/search/releases?query="+encodeURIComponent(query));const list=Array.isArray(result)?result:Array.isArray(result?.data)?result.data:Array.isArray(result?.list)?result.list:[];all.push(...list)}catch(error){console.warn("[AniWatch] AniLiberty search failed:",error)}}const unique=[...new Map(all.filter(x=>x&&x.id).map(x=>[String(x.id),x])).values()];return unique.map(release=>({release,score:scoreRelease(release,anime)})).filter(x=>x.score===0).sort((a,b)=>a.score-b.score).map(x=>x.release)}
async function getLibertyRelease(id){return libertyRequest("/anime/releases/"+encodeURIComponent(id))}
async function getLibertyEpisode(id){return libertyRequest("/anime/releases/episodes/"+encodeURIComponent(id))}
function getLibertyEpisodeNumber(ep){return Number(ep?.ordinal??ep?.sort_order??0)}
function getLibertyStreams(ep){
 const h=ep?.hls||{};
 const urls=[ep?.hls_1080,h.hls_1080,ep?.hls_720,h.hls_720,ep?.hls_480,h.hls_480];
 return [...new Set(urls.filter(v=>typeof v==="string"&&v.indexOf("http")===0))];
}

const ANIMELIB_EPISODE_APIS=["https://api.cdnlibs.org/api/episodes","https://api.lib.social/api/episodes"];
async function requestAnimeLibEpisodes(shikiId){
 const errors=[];
 for(const base of ANIMELIB_EPISODE_APIS){
  for(let attempt=0;attempt<3;attempt++){
   try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),11000);
    let response;
    try{
     response=await fetch(base+"?shiki_id="+encodeURIComponent(shikiId),{
      headers:{Accept:"application/json","Site-Id":"5"},
      referrer:"https://v5.animelib.org/",
      referrerPolicy:"strict-origin-when-cross-origin",
      signal:controller.signal
     });
    }finally{clearTimeout(timer)}
    if(!response.ok){
     const error=new Error("HTTP "+response.status+" ("+new URL(base).host+")");
     if(response.status>=500&&attempt<2){await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));continue}
     throw error;
    }
    const payload=await response.json();
    if(!payload||(!Array.isArray(payload.data)&&!Array.isArray(payload)))throw new Error(tr("Список серий вернул неожиданный формат ответа","La lista de episodios devolvió un formato inesperado"));
    return payload;
   }catch(error){
    errors.push(error?.message||tr("ошибка запроса","error en la solicitud"));
    const retryable=/HTTP 5\d\d|Failed to fetch|NetworkError|AbortError/i.test((error?.message||"")+" "+(error?.name||""));
    if(attempt<2&&retryable){await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));continue}
    break;
   }
  }
 }
 throw new Error(tr("Список серий недоступен: ","No se pudo cargar la lista de episodios: ")+[...new Set(errors)].join("; "));
}
export function mountStreamPlayer({root,anime,episode,onPlayback=()=>{},onEpisodeEnded=()=>{},onEpisodeChange=()=>{},onTranslationChange=()=>{},onWatchTime=()=>{},onReady=()=>{},resumeAt=0,resumeSpeed=1,preferredVoice=null,inRoom=false}){
 if(!root)return {destroy(){},getPlaybackState(){return null},syncPlayback(){}};
 if(hlsInstance){try{hlsInstance.destroy()}catch{}hlsInstance=null}
 root.innerHTML=`
 <div class="aw-player-shell" lang="${getLanguage()}">
  <div class="aw-player-heading"><div class="aw-player-brand"><span class="aw-player-logo">N</span><div><b>AniWatch <i>${tr("PLAYER","REPRODUCTOR")}</i></b><small>${esc(displayTitle(anime)||tr("Просмотр аниме","Ver anime"))} <span>·</span> ${tr("серия","episodio")} ${episode}</small></div></div><span class="aw-player-chip"><i></i> ${tr("ОСНОВНОЙ ПЛЕЕР","REPRODUCTOR")}</span></div>
  <div class="aw-player-controls"><div class="stream-provider-tabs">
   ${isSpanish()?'<button type="button" data-provider="animeav1">Español <em>AnimeAV1</em></button>':""}
   <button type="button" class="on" data-provider="kodik">${tr("Основной","Kodik")} <em>${tr("Рекомендуем","Ruso")}</em></button>
   <button type="button" data-provider="liberty">${tr("Резервный 1","AniLiberty <em>Ruso</em>")}</button>
   <button type="button" data-provider="animevost">${tr("Резервный 2","AnimeVost")} <em>${tr("RU","Ruso")}</em></button>
   <button type="button" data-provider="animelib">${tr("Дополнительный","AnimeLib <em>Ruso</em>")}</button></div><div class="stream-options" id="stream-options"></div></div>
  <div class="stream-stage" id="stream-stage"><div class="stream-placeholder"><span class="stream-placeholder-mark">AW</span><b>${tr("Выберите плеер","Elige un reproductor")}</b><small>${tr("Плеер загружается только после выбора источника","El reproductor carga al elegir una fuente")}</small></div></div>
  <div class="aw-player-footer"><span class="stream-status" id="stream-status" role="status">${tr("Основной плеер","Reproductor")}</span><button type="button" class="aw-player-reload" id="player-reload" aria-label="${tr("Перезагрузить источник","Recargar fuente")}" title="${tr("Перезагрузить","Recargar")}">↻</button></div>
 </div>`;
 const stage=root.querySelector("#stream-stage"),options=root.querySelector("#stream-options"),status=root.querySelector("#stream-status"),reload=root.querySelector("#player-reload");
 let activeProvider="",providerVersion=0,spanishPlayer=null;
 let releases=[],selectedRelease=null,releaseData=null,lastEmit=0,remoteApplying=false,emitTimer=null,remoteApplyTimer=null,lastSentState="",lastKodikCorrectionAt=0,kodikLoadSequence=0,kodikFrame=null,kodikTranslationSync=null,libertyReleaseSync=null,userSelectedProvider=false,lastWatchSample=null,kodikTranslation={id:null,title:""},kodikMedia={time:0,duration:0,playing:false,speed:1};
 const setStatus=s=>{if(status)status.textContent=s};
 const sourceError=(message,fallback)=>message&&(!isSpanish()||!/[а-яё]/i.test(message))?message:fallback;
 const destroyHls=()=>{if(hlsInstance){try{hlsInstance.destroy()}catch{}hlsInstance=null}};
 const video=()=>stage.querySelector("video");
 const savedTime=Math.max(0,Number(resumeAt)||0),savedSpeed=Number(resumeSpeed)>0?Number(resumeSpeed):1;
 const kodikVoiceStorageKey="aw-kodik-voice-"+String(anime?.id||anime?.shikiId||"unknown");
 const readSavedKodikVoice=()=>{try{return localStorage.getItem(kodikVoiceStorageKey)||""}catch{return ""}};
 const saveKodikVoice=id=>{if(id===null||id===undefined||String(id)==="")return;try{localStorage.setItem(kodikVoiceStorageKey,String(id))}catch(error){console.warn("[AniWatch] Could not save Kodik voice preference:",error)}};
 const libertyVoiceStorageKey="aw-liberty-voice-"+String(anime?.id||anime?.shikiId||"unknown");
 const readSavedLibertyVoice=()=>{try{return localStorage.getItem(libertyVoiceStorageKey)||""}catch{return ""}};
 const saveLibertyVoice=id=>{if(id===null||id===undefined||String(id)==="")return;try{localStorage.setItem(libertyVoiceStorageKey,String(id))}catch(error){console.warn("[AniWatch] Could not save AniLiberty release preference:",error)}};
 const rememberLibertyVoice=()=>{if(!selectedRelease?.id)return;saveLibertyVoice(selectedRelease.id);try{onTranslationChange({provider:"liberty",voiceId:String(selectedRelease.id),title:releaseName(selectedRelease)})}catch(error){console.warn("[AniWatch] AniLiberty preference callback failed:",error)}};
 let savedProgressApplied=false;
 const restoreSavedProgress=el=>{
  if(savedProgressApplied||!el||savedTime<5)return;
  savedProgressApplied=true;
  const target=Number.isFinite(el.duration)&&el.duration>0?Math.min(savedTime,Math.max(0,el.duration-3)):savedTime;
  try{el.currentTime=target;el.playbackRate=savedSpeed;setStatus(tr("Продолжение с ","Continuando desde ")+Math.floor(target/60)+":"+String(Math.floor(target%60)).padStart(2,"0"))}catch(error){console.warn("[AniWatch] Resume position could not be restored:",error)}
 };
 const kodikCommand=value=>{if(!kodikFrame?.contentWindow)return false;try{kodikFrame.contentWindow.postMessage({key:"kodik_player_api",value},"*");return true}catch(error){console.warn("[AniWatch] Kodik command failed:",error);return false}};
 const onKodikMessage=event=>{
  if(!kodikFrame||event.source!==kodikFrame.contentWindow)return;
  let message=event.data;
  if(typeof message==="string"){try{message=JSON.parse(message)}catch{return}}
  if(!message||typeof message!=="object"||typeof message.key!=="string"||!message.key.startsWith("kodik_player_"))return;
  const value=message.value;
  switch(message.key){
   case "kodik_player_play":case "kodik_player_video_started":kodikMedia.playing=true;sampleWatchTime(getPlaybackState(),"reset");break;
   case "kodik_player_pause":kodikMedia.playing=false;sampleWatchTime(getPlaybackState(),"pause");break;
   case "kodik_player_seek":if(value&&Number.isFinite(Number(value.time)))kodikMedia.time=Number(value.time);sampleWatchTime(getPlaybackState(),"reset");break;
   case "kodik_player_time":case "kodik_player_time_update":{
    const time=typeof value==="number"?value:Number(value?.time);
    if(Number.isFinite(time))kodikMedia.time=Math.max(0,time);
    sampleWatchTime(getPlaybackState(),"timeupdate");
    break;
   }
   case "kodik_player_duration_update":{
    const duration=typeof value==="number"?value:Number(value?.duration);
    if(Number.isFinite(duration))kodikMedia.duration=Math.max(0,duration);
    break;
   }
   case "kodik_player_video_ended":kodikMedia.playing=false;sampleWatchTime(getPlaybackState(),"stop");try{onEpisodeEnded()}catch(error){console.warn("[AniWatch] Kodik episode-end callback failed:",error)}break;
   case "kodik_player_speed_change":if(value&&Number(value.speed)>0)kodikMedia.speed=Number(value.speed);sampleWatchTime(getPlaybackState(),"reset");break;
   case "kodik_player_current_episode":if(value&&typeof value==="object"){if(Number(value.episode)>0)kodikMedia.episode=Number(value.episode);if(value.translation){kodikTranslation={id:value.translation.id??null,title:String(value.translation.title||"")};}if(Number(value.episode)>0&&Number(value.episode)!==Number(episode)){try{onEpisodeChange({episode:Number(value.episode),season:Number(value.season)||null})}catch(error){console.warn("[AniWatch] Kodik episode-change callback failed:",error)}}}break;
  }
  if(remoteApplying)return;
  if(["kodik_player_play","kodik_player_video_started","kodik_player_pause","kodik_player_seek","kodik_player_speed_change","kodik_player_current_episode","kodik_player_video_ended"].includes(message.key))emit(true);
  else if(message.key==="kodik_player_time_update"||message.key==="kodik_player_time")emit(false);
 };
 window.addEventListener("message",onKodikMessage);
 const getPlaybackState=()=>{const v=video();if(v)return {time:Number(v.currentTime)||0,duration:Number.isFinite(v.duration)?Math.max(0,v.duration):0,playing:!v.paused&&!v.ended,speed:Number(v.playbackRate)||1};return kodikFrame?{time:kodikMedia.time,duration:kodikMedia.duration,playing:kodikMedia.playing,speed:kodikMedia.speed,translationId:kodikTranslation.id,translationTitle:kodikTranslation.title}:null};
 const sampleWatchTime=(state,reason="reset")=>{const now=Date.now();if(!state){lastWatchSample=null;return}const previous=lastWatchSample;let sent=false;if(previous&&previous.playing&&(["timeupdate","pause","stop"].includes(reason))){const delta=Math.max(0,(Number(state.time)||0)-previous.time),elapsed=Math.max(0,now-previous.at)/1000,speed=Math.max(.25,previous.speed),maxExpected=elapsed*speed+1.25,watchedSeconds=Math.min(elapsed,delta/speed);if(delta>=.15&&delta<=Math.min(30,maxExpected)&&watchedSeconds>=.15){try{onWatchTime(watchedSeconds,{flush:reason==="pause"||reason==="stop"});sent=true}catch(error){console.warn("[AniWatch] Watch-time callback failed:",error)}}}if(!sent&&(reason==="pause"||reason==="stop"))try{onWatchTime(0,{flush:true})}catch(error){console.warn("[AniWatch] Watch-time flush callback failed:",error)}lastWatchSample={time:Math.max(0,Number(state.time)||0),playing:!!state.playing,at:now,speed:Number(state.speed)>0?Number(state.speed):1}};
 const emit=force=>{if(activeProvider==="animeav1"&&inRoom)return;const state=getPlaybackState();if(!state||remoteApplying)return;const now=Date.now();if(!force&&now-lastEmit<2500)return;if(force){clearTimeout(emitTimer);emitTimer=setTimeout(()=>{if(remoteApplying)return;const latest=getPlaybackState();if(!latest)return;const key=[latest.time.toFixed(1),latest.playing,latest.speed].join("|");if(key===lastSentState)return;lastSentState=key;lastEmit=Date.now();onPlayback(latest)},100);return}const key=[state.time.toFixed(1),state.playing,state.speed].join("|");if(key===lastSentState)return;lastSentState=key;lastEmit=now;onPlayback(state)};
 const bindVideo=el=>{
  el.playbackRate=savedSpeed;
  el.addEventListener("loadedmetadata",()=>{if(el===video())restoreSavedProgress(el)},{once:true});
  ["play","pause","seeked","ratechange"].forEach(event=>el.addEventListener(event,()=>{if(el!==video())return;const state=getPlaybackState();sampleWatchTime(state,event==="pause"?"pause":"reset");emit(true)}));
  el.addEventListener("timeupdate",()=>{if(el!==video())return;sampleWatchTime(getPlaybackState(),"timeupdate");emit(false)});
  el.addEventListener("ended",()=>{if(el!==video())return;sampleWatchTime(getPlaybackState(),"stop");try{onEpisodeEnded()}catch(error){console.warn("[AniWatch] Episode completion callback failed:",error)}});
  el.addEventListener("waiting",()=>{if(el===video())setStatus(tr("Буферизация видео…","Cargando video…"))});
  el.addEventListener("stalled",()=>{if(el===video())setStatus(tr("Поток задерживается. Ждём данные…","La transmisión se ha retrasado. Esperando datos…"))});
  el.addEventListener("playing",()=>{if(el===video())setStatus(tr("Воспроизведение","Reproduciendo"))});
  el.addEventListener("error",()=>{if(el===video())setStatus(tr("Ошибка видеопотока. Попробуй другой источник или релиз.","Error de reproducción. Prueba otra fuente o versión."))});
 };
 const handlePlayerKeys=event=>{
  const v=video();if(!v||event.altKey||event.ctrlKey||event.metaKey)return;
  if(/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(event.target?.tagName||""))return;
  const key=event.key.toLowerCase();let handled=true;
  if(key===" "||key==="k"){if(v.paused)v.play().catch(()=>{});else v.pause()}
  else if(key==="arrowleft"||key==="j")v.currentTime=Math.max(0,v.currentTime-10);
  else if(key==="arrowright"||key==="l")v.currentTime=Math.min(Number.isFinite(v.duration)?v.duration:Infinity,v.currentTime+10);
  else if(key==="arrowup")v.volume=Math.min(1,v.volume+0.05);
  else if(key==="arrowdown")v.volume=Math.max(0,v.volume-0.05);
  else if(key==="m")v.muted=!v.muted;
  else if(key==="f"){if(!document.fullscreenElement)stage.requestFullscreen?.().catch?.(()=>{});else document.exitFullscreen?.()}
  else handled=false;
  if(handled){event.preventDefault();emit(true)}
 };
 root.addEventListener("keydown",handlePlayerKeys);
 const syncPlayback=async state=>{
  if(!state||(activeProvider==="animeav1"&&inRoom))return false;
  if(kodikFrame){
   remoteApplying=true;clearTimeout(remoteApplyTimer);remoteApplyTimer=setTimeout(()=>{remoteApplying=false},1800);
   const duration=Number(kodikMedia.duration)||Number(state.duration)||0;
   const rawTarget=Math.max(0,Number(state.time)||0);
   const target=duration>0?Math.min(rawTarget,Math.max(0,duration-0.5)):rawTarget;
   const drift=target-(Number(kodikMedia.time)||0),absDrift=Math.abs(drift);
   const baseSpeed=Math.max(0.25,Math.min(2,Number(state.speed)>0?Number(state.speed):1));
   const now=Date.now();
   if(!state.playing){
    if(absDrift>0.35)kodikCommand({method:"seek",seconds:target});
    if(Math.abs((Number(kodikMedia.speed)||1)-baseSpeed)>0.02)kodikCommand({method:"speed",speed:baseSpeed});
    if(kodikMedia.playing)kodikCommand({method:"pause"});
   }else{
    if(absDrift>1.15)kodikCommand({method:"seek",seconds:target});
    else if(absDrift>0.25&&now-lastKodikCorrectionAt>2200){
     const correction=Math.max(0.25,Math.min(2,baseSpeed*(drift>0?1.05:0.95)));
     if(Math.abs((Number(kodikMedia.speed)||1)-correction)>0.025){kodikCommand({method:"speed",speed:correction});lastKodikCorrectionAt=now}
    }else if(absDrift<=0.25&&Math.abs((Number(kodikMedia.speed)||1)-baseSpeed)>0.025&&now-lastKodikCorrectionAt>2200){
     kodikCommand({method:"speed",speed:baseSpeed});lastKodikCorrectionAt=now;
    }
    if(!kodikMedia.playing){
     kodikCommand({method:"play"});
     setStatus(tr("Если видео не запустилось, нажми ▶ в плеере — браузер требует действие пользователя","Si el video no se inicia, pulsa ▶ en el reproductor"));
    }
   }
   return true;
  }const v=video();if(!v)return false;remoteApplying=true;clearTimeout(remoteApplyTimer);remoteApplyTimer=setTimeout(()=>{remoteApplying=false},900);const target=Math.max(0,Number(state.time)||0),baseSpeed=Number(state.speed)>0?Number(state.speed):1,drift=target-(Number(v.currentTime)||0),absDrift=Math.abs(drift);try{if(!state.playing){if(absDrift>0.25&&!v.seeking&&v.readyState>=1){try{v.currentTime=target}catch{}}if(Math.abs(v.playbackRate-baseSpeed)>0.01)v.playbackRate=baseSpeed;if(!v.paused)v.pause()}else{if(absDrift>0.65&&!v.seeking&&v.readyState>=1){try{v.currentTime=target}catch{}}const correctedSpeed=absDrift>0.12&&absDrift<=0.65?baseSpeed*(drift>0?1.06:0.94):baseSpeed;if(Math.abs(v.playbackRate-correctedSpeed)>0.01)v.playbackRate=correctedSpeed;if(v.paused&&!v.ended)await v.play().catch(()=>{})}}catch(error){console.warn("[AniWatch] Playback sync failed:",error)}return true};
 const addHlsControls=v=>{const quality=options.querySelector("#liberty-quality"),speed=options.querySelector("#liberty-speed");if(speed)speed.addEventListener("change",()=>{v.playbackRate=Number(speed.value)||1;emit(true)});if(quality)quality.addEventListener("change",()=>{if(hlsInstance)hlsInstance.currentLevel=quality.value==="auto"?-1:Number(quality.value)})};
 const playLiberty=async()=>{
  const version=providerVersion;
  const eps=Array.isArray(releaseData?.episodes)?releaseData.episodes:[];
  const wanted=eps.find(e=>getLibertyEpisodeNumber(e)===Number(episode));
  if(!wanted)throw new Error(tr("В релизе нет серии ","Esta versión no tiene el episodio ")+episode);
  setStatus(tr("Получаем видеопоток…","Cargando la transmisión…"));
  let detail=wanted,streams=getLibertyStreams(detail);
  if(!streams.length&&wanted.id){detail=await getLibertyEpisode(wanted.id);streams=getLibertyStreams(detail)}
  if(version!==providerVersion)return;
  if(!streams.length)throw new Error(tr("Не удалось получить видеопоток для этой серии","No se pudo cargar la transmisión de este episodio"));
  options.querySelector(".liberty-extra")?.remove();
  const extra=document.createElement("div");
  extra.className="liberty-extra";
  extra.innerHTML='<label>'+tr("Качество","Calidad")+'<select id="liberty-quality"><option value="auto">'+tr("Авто","Automática")+'</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option></select></label><label>'+tr("Скорость","Velocidad")+'<select id="liberty-speed"><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="0.75">0.75×</option></select></label>';
  options.appendChild(extra);
  stage.innerHTML='<video class="stream-video" controls playsinline preload="metadata"></video>';
  const v=video();bindVideo(v);v.addEventListener("loadedmetadata",()=>{if(version!==providerVersion)return;try{onReady()}catch(error){console.warn("[AniWatch] Player-ready callback failed:",error)}},{once:true});
  const labels=["1080p","720p","480p"],qualities=[detail?.hls_1080||detail?.hls?.hls_1080,detail?.hls_720||detail?.hls?.hls_720,detail?.hls_480||detail?.hls?.hls_480];
  const candidates=streams.map(url=>({url,label:labels[qualities.indexOf(url)]||tr("резерв","alternativa")}));
  let attempt=0,settled=false;
  const quality=options.querySelector("#liberty-quality");
  const speed=options.querySelector("#liberty-speed");
  if(speed)speed.addEventListener("change",()=>{v.playbackRate=Number(speed.value)||1;emit(true)});
  const fail=reason=>{
   if(version!==providerVersion)return;
   if(attempt+1<candidates.length){attempt++;setStatus(tr("Не загрузилось ","No se pudo cargar ")+candidates[attempt-1].label+tr(". Переключаемся на ",". Cambiando a ")+candidates[attempt].label+"…");startCandidate();return}
   settled=true;setStatus(tr("Ошибка видеопотока: ","Error de reproducción: ")+reason+tr(". Попробуй другой релиз.",". Prueba otra versión."));
  };
  const startCandidate=async()=>{
   const current=candidates[attempt];if(!current||version!==providerVersion)return;
   destroyHls();v.pause();v.removeAttribute("src");v.load();
   const nativeHls=/^(?!.*(?:Chrome|Chromium|CriOS|Edg|OPR)).*Safari/i.test(navigator.userAgent)&&v.canPlayType("application/vnd.apple.mpegurl")!=="";
   if(nativeHls){v.src=current.url;setStatus(tr("Резервный плеер · Safari HLS · проверяем ","Reproductor alternativo · Safari HLS · comprobando ")+current.label+"…");return}
   try{
    const Hls=await loadHls();
    if(version!==providerVersion)return;
    if(!Hls.isSupported()){fail(tr("браузер не поддерживает Media Source Extensions (MSE), а нативный HLS недоступен","el navegador no admite MSE ni HLS nativo"));return}
    const instance=new Hls({enableWorker:true,lowLatencyMode:false,capLevelToPlayerSize:true,backBufferLength:45,maxBufferLength:30});
    hlsInstance=instance;instance.loadSource(current.url);instance.attachMedia(v);
    instance.on(Hls.Events.MANIFEST_PARSED,()=>{
     if(hlsInstance!==instance)return;settled=true;setStatus(tr("Резервный плеер · ","Reproductor alternativo · ")+current.label+tr(" · поток готов"," · listo para reproducir"));
     const q=options.querySelector("#liberty-quality");
     if(q&&instance.levels?.length){q.innerHTML='<option value="auto">'+tr("Авто","Automática")+'</option>'+instance.levels.map((l,i)=>'<option value="'+i+'">'+(l.height?l.height+"p":Math.round(l.bitrate/1000)+" kbps")+'</option>').join("");q.onchange=()=>{if(hlsInstance===instance)instance.currentLevel=q.value==="auto"?-1:Number(q.value)}}
    });
    instance.on(Hls.Events.ERROR,(_,data)=>{
     if(hlsInstance!==instance||!data?.fatal)return;
     if(data.type===Hls.ErrorTypes.MEDIA_ERROR){try{instance.recoverMediaError();setStatus(tr("Восстанавливаем видеопоток…","Recuperando la transmisión…"));return}catch{}}
     fail(data.details||data.type||tr("ошибка HLS","error de HLS"));
    });
   }catch(error){fail(sourceError(error.message,tr("не удалось запустить HLS.js","no se pudo iniciar HLS.js")))}
  };
  v.addEventListener("error",()=>fail(tr("ошибка видео, код ","error de video, código ")+(v.error?.code||tr("неизвестно","desconocido"))));
  if(quality)quality.addEventListener("change",()=>{if(quality.value==="auto")return;const i=qualities.findIndex((url,n)=>url&&labels[n]===quality.value+"p");if(i>=0){attempt=Math.max(0,candidates.findIndex(x=>x.url===qualities[i]));startCandidate()}});
  startCandidate();
 };
 const renderLibertyOptions=()=>{const version=providerVersion,id=selectedRelease?.id;options.innerHTML=(releases.length>1?'<label>'+tr("Релиз","Versión")+'<select id="liberty-release">'+releases.map(r=>'<option value="'+esc(r.id)+'" '+(String(r.id)===String(id)?"selected":"")+'>'+esc(releaseName(r))+'</option>').join("")+'</select></label>':"")+'<span class="stream-note">'+esc(releaseName(selectedRelease))+'</span><button type="button" class="stream-load" id="liberty-load">'+tr("Загрузить серию ","Cargar episodio ")+episode+' <span>→</span></button>';const select=options.querySelector("#liberty-release");if(select)select.addEventListener("change",async()=>{selectedRelease=releases.find(r=>String(r.id)===select.value);releaseData=null;rememberLibertyVoice();try{const detail=await getLibertyRelease(selectedRelease.id);if(version!==providerVersion)return;releaseData=detail;renderLibertyOptions();await playLiberty()}catch(e){if(version===providerVersion)setStatus(sourceError(e.message,tr("Не удалось загрузить релиз","No se pudo cargar esta versión")))}});options.querySelector("#liberty-load").addEventListener("click",()=>playLiberty().catch(e=>{if(version===providerVersion)setStatus(sourceError(e.message,tr("Ошибка плеера","Error del reproductor")))}))};
 const showLiberty=async()=>{const version=providerVersion;if(releaseData){renderLibertyOptions();await playLiberty();return}options.innerHTML='<span class="stream-note">'+tr("Поиск релиза…","Buscando la versión…")+'</span>';stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+tr("Резервный источник. Поиск запускается только по запросу.","Fuente alternativa.")+'</small></div>';setStatus(tr("Ищем релизы…","Buscando versiones…"));try{const found=await searchLibertyReleases(anime);if(version!==providerVersion)return;releases=found;if(!releases.length)throw new Error(tr("Релизы не найдены","No se encontraron versiones"));const cloudId=preferredVoice?.provider==="liberty"?String(preferredVoice.id??""):"",localId=readSavedLibertyVoice();selectedRelease=releases.find(r=>cloudId&&String(r.id)===cloudId)||releases.find(r=>localId&&String(r.id)===localId)||releases[0];const matchedCloudVoice=!!cloudId&&String(selectedRelease.id)===cloudId;const matchedLocalVoice=!cloudId&&!!localId&&String(selectedRelease.id)===localId;libertyReleaseSync=(id,state={})=>new Promise(resolve=>{const match=releases.find(r=>String(r.id)===String(id??""));if(!match){setStatus(tr("Сохранённый релиз AniLiberty недоступен","La versión guardada de AniLiberty no está disponible"));resolve(false);return}if(String(selectedRelease?.id)===String(id)&&releaseData){resolve(true);return}selectedRelease=match;releaseData=null;rememberLibertyVoice();getLibertyRelease(selectedRelease.id).then(async data=>{if(version!==providerVersion){resolve(false);return}releaseData=data;renderLibertyOptions();await playLiberty();resolve(true)}).catch(error=>{if(version===providerVersion)setStatus(sourceError(error.message,tr("Не удалось восстановить релиз AniLiberty","No se pudo recuperar la versión de AniLiberty")));resolve(false)})});if(matchedCloudVoice||matchedLocalVoice)rememberLibertyVoice();const detail=await getLibertyRelease(selectedRelease.id);if(version!==providerVersion)return;releaseData=detail;renderLibertyOptions();await playLiberty()}catch(error){if(version!==providerVersion)return;releaseData=null;options.innerHTML='<button type="button" class="stream-load" id="liberty-retry">'+tr("Повторить ","Reintentar ")+'<span>↻</span></button>';options.querySelector("#liberty-retry").addEventListener("click",showLiberty);stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';setStatus(tr("Резервный плеер: ","Reproductor alternativo: ")+(sourceError(error.message,tr("ошибка поиска","error de búsqueda"))))}};

 const showKodik=async()=>{
  const version=providerVersion;
  kodikTranslationSync=null;kodikTranslation={id:null,title:""};
  destroyHls();
  options.innerHTML='<span class="stream-note">'+tr("Ищем озвучки и серии…","Buscando doblajes y episodios…")+'</span>';
  stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Основной плеер","Reproductor principal")+'</b><small>'+tr("Загружаем доступные варианты озвучки…","Cargando doblajes disponibles…")+'</small></div>';
  setStatus(tr("Основной плеер · поиск озвучек…","Reproductor principal · buscando doblajes…"));
  try{
   const releases=await searchKodikAnime(anime);
   if(version!==providerVersion)return;
   if(!releases.length)throw new Error(tr("Не найдены подходящие релизы для этого аниме","No se encontraron versiones de este anime"));
   const available=releases.filter(item=>item?.link&&item?.translation);
   if(!available.length)throw new Error(tr("Не найдены доступные варианты озвучки","No se encontraron doblajes disponibles"));
   const savedTranslationId=readSavedKodikVoice();
   const cloudTranslationId=preferredVoice?.provider==="kodik"?String(preferredVoice.id??""):"";
   let selected=available.find(item=>cloudTranslationId&&String(item.translation?.id??"")===cloudTranslationId)||available.find(item=>savedTranslationId&&String(item.translation?.id??"")===savedTranslationId)||available[0];
   const matchedCloudVoice=!!cloudTranslationId&&String(selected.translation?.id??"")===cloudTranslationId;
   const matchedLocalVoice=!cloudTranslationId&&!!savedTranslationId&&String(selected.translation?.id??"")===savedTranslationId;
   if((cloudTranslationId||savedTranslationId)&&!matchedCloudVoice&&!matchedLocalVoice)setStatus(tr("Сохранённая озвучка недоступна для этой серии — выбрана доступная","El doblaje guardado no está disponible para este episodio. Seleccionamos uno disponible."));
   const episodesOf=item=>{
    const all=[];
    for(const [seasonKey,season] of Object.entries(item?.seasons||{})){
     for(const [number,data] of Object.entries(season?.episodes||{})){
      const episodeNumber=Number(data?.episode??data?.number??number);
      if(Number.isFinite(episodeNumber))all.push({number:episodeNumber,season:Number(seasonKey)||1});
     }
    }
    return [...new Map(all.map(x=>[x.number,x])).values()].sort((a,b)=>a.number-b.number);
   };
   const playSelected=async(restoreState=null,onLoaded=null)=>{
    const current=selected,requestId=++kodikLoadSequence;
    setStatus(tr("Проверяем актуальный домен Kodik…","Comprobando el servidor de Kodik…"));
    const link=await resolveKodikDomain(getKodikEpisodeLink(current,episode));
    if(requestId!==kodikLoadSequence||!root.querySelector('[data-provider="kodik"]')?.classList.contains("on")){if(typeof onLoaded==="function")onLoaded(false);return;}
    if(!link){setStatus(tr("У этой озвучки нет серии ","Este doblaje no tiene el episodio ")+episode+tr(". Выбери другую озвучку.",". Elige otro doblaje."));return}
    destroyHls();
    kodikFrame=null;kodikTranslation={id:current.translation?.id??null,title:String(current.translation?.title||"")};kodikMedia={time:0,duration:0,playing:false,speed:1};
    // Kodik supports hide_selectors=true on its embed URL. This hides the
    // in-player translation/episode selectors; AniWatch keeps its own controls.
    let lockedPlayerLink=link;
    try{const playerUrl=new URL(link);playerUrl.searchParams.set("hide_selectors","true");lockedPlayerLink=playerUrl.toString()}
    catch{lockedPlayerLink=link+(link.includes("?")?"&":"?")+"hide_selectors=true"}
    stage.innerHTML='<iframe class="stream-video" src="'+esc(lockedPlayerLink)+'" title="'+tr("Видеоплеер","Reproductor de video")+'" allow="autoplay *; fullscreen *; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    kodikFrame=stage.querySelector("iframe");
    const frame=kodikFrame;
    if(frame)frame.addEventListener("load",()=>{
     if(frame===kodikFrame && version===providerVersion){
      kodikCommand({method:"get_time"});
      if(restoreState){
       const target=Math.max(0,Number(restoreState.time)||0),speed=Math.max(0.25,Math.min(2,Number(restoreState.speed)||1));
       if(target>0)kodikCommand({method:"seek",seconds:target});
       kodikCommand({method:"speed",speed});
       if(typeof restoreState.playing==="boolean"){if(restoreState.playing)kodikCommand({method:"play"});else kodikCommand({method:"pause"});}
       kodikMedia.time=target;kodikMedia.speed=speed;if(typeof restoreState.playing==="boolean")kodikMedia.playing=restoreState.playing;
      }
      try{onReady()}catch(error){console.warn("[AniWatch] Player-ready callback failed:",error)}
      if(typeof onLoaded==="function")onLoaded(true);
     }
    },{once:true});
    setStatus(tr("Основной плеер · ","Reproductor principal · ")+esc(current.translation?.title||tr("озвучка","doblaje"))+tr(" · серия "," · episodio ")+episode);
   };
   const render=()=>{
    const eps=episodesOf(selected);
    const voiceButtons=available.map((item,index)=>{const badge=inRoom||isSpanish()?"":voiceBadge(item,episodesOf(item),episode);return '<button type="button" class="kodik-voice'+(item===selected?' on':'')+'" data-kodik-voice="'+index+'" aria-pressed="'+(item===selected?'true':'false')+'"><span>'+esc(item.translation?.title||tr("Озвучка ","Doblaje ")+(index+1))+'</span>'+(badge?'<small class="awp-count">'+esc(badge)+'</small>':'')+'</button>'}).join("");
    const episodeInfo=eps.length?'<span class="kodik-episode-info">'+tr("Доступно серий: ","Episodios disponibles: ")+eps.length+'</span>':'<span class="kodik-episode-info">'+tr("Серия ","Episodio ")+episode+'</span>';
    options.innerHTML='<div class="kodik-picker"><div class="kodik-picker-head"><div><b>'+tr("Озвучка","Doblaje")+'</b><small>'+tr("Выбери студию — видео загрузится автоматически","Elige un doblaje para cargar el video")+'</small></div>'+episodeInfo+'</div><div class="kodik-voices">'+voiceButtons+'</div><div class="kodik-picker-bottom"><span class="kodik-current">'+tr("Выбрана: ","Seleccionado: ")+esc(selected.translation?.title||tr("Основной плеер","Reproductor principal"))+'</span><button type="button" class="stream-load" id="kodik-play">'+tr("Обновить плеер ","Recargar reproductor ")+'<span>↻</span></button></div></div>';
    options.querySelectorAll("[data-kodik-voice]").forEach(button=>button.addEventListener("click",()=>{
     const previous=getPlaybackState()||{time:0,playing:false,speed:1};
     selected=available[Number(button.dataset.kodikVoice)]||available[0];
     saveKodikVoice(selected.translation?.id);
     render();
     playSelected(previous);
     try{onTranslationChange({translationId:selected.translation?.id??null,title:String(selected.translation?.title||""),time:previous.time,duration:previous.duration,playing:previous.playing,speed:previous.speed})}catch(error){console.warn("[AniWatch] Kodik translation callback failed:",error)}
    }));
    options.querySelector("#kodik-play").addEventListener("click",playSelected);
   };
   render();
   kodikTranslationSync=(translationId,state={})=>new Promise(resolve=>{
    const match=available.find(item=>String(item.translation?.id??"")===String(translationId??""));
    if(!match){setStatus("Сохранённая озвучка недоступна для этой серии");resolve(false);return}
    if(String(selected.translation?.id??"")===String(translationId??"")){resolve(true);return}
    selected=match;saveKodikVoice(selected.translation?.id);render();try{onTranslationChange({translationId:selected.translation?.id??null,title:String(selected.translation?.title||""),time:Number(state.time)||0,duration:Number(state.duration)||0,playing:!!state.playing,speed:Number(state.speed)||1})}catch(error){console.warn("[AniWatch] Kodik translation callback failed:",error)}playSelected(state,resolve);
   });
   playSelected({time:savedTime,speed:savedSpeed});
   if(matchedCloudVoice||matchedLocalVoice)try{onTranslationChange({translationId:selected.translation?.id??null,title:String(selected.translation?.title||""),time:savedTime,duration:0,playing:false,speed:savedSpeed})}catch(error){console.warn("[AniWatch] Kodik initial translation callback failed:",error)}
  }catch(error){
   if(version!==providerVersion)return;
   options.innerHTML='<button type="button" class="stream-load" id="kodik-retry">'+tr("Повторить поиск ","Volver a buscar ")+'<span>↻</span></button>';
   options.querySelector("#kodik-retry").addEventListener("click",showKodik);
   stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Основной плеер","Reproductor principal")+'</b><small>'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';
   setStatus(tr("Основной плеер: ","Reproductor principal: ")+(sourceError(error.message,tr("ошибка поиска","error de búsqueda"))));
  }
 };
 const animeVostRequest=async payload=>{
  const response=await fetch("https://oikuyhdgcobuuesbuygl.supabase.co/functions/v1/animevost-stream",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_Ker59ui359qC1e9dsGsmsg_VW6azZfK","Authorization":"Bearer sb_publishable_Ker59ui359qC1e9dsGsmsg_VW6azZfK"},
   body:JSON.stringify(payload)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.error)throw new Error(data.error||("HTTP "+response.status));
  return data;
 };
 const playAnimeVostStream=async streams=>{
  const version=providerVersion;
  if(!Array.isArray(streams)||!streams.length)throw new Error(tr("Не удалось получить видеопоток для этой серии","No se pudo cargar la transmisión de este episodio"));
  const preferred=[...streams].sort((a,b)=>Number((b.quality||"").match(/\d+/)?.[0]||0)-Number((a.quality||"").match(/\d+/)?.[0]||0));
  options.innerHTML='<label>'+tr("Качество","Calidad")+'<select id="animevost-quality">'+preferred.map((x,i)=>'<option value="'+i+'">'+esc(x.quality||(tr("Источник ","Fuente ")+(i+1)))+'</option>').join("")+'</select></label><label>'+tr("Скорость","Velocidad")+'<select id="animevost-speed"><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="1.75">1.75×</option><option value="2">2×</option><option value="0.75">0.75×</option></select></label><span class="stream-note">'+tr("Резервный плеер · русская озвучка","Reproductor alternativo · doblaje en ruso")+'</span>';
  let resume={time:savedTime,playing:false,speed:savedSpeed};
  const start=async index=>{
   if(version!==providerVersion)return;
   const previous=video();
   if(previous)resume={time:Number(previous.currentTime)||0,playing:!previous.paused&&!previous.ended,speed:Number(previous.playbackRate)||1};
   const source=preferred[index];if(!source?.url)throw new Error(tr("Ссылка на видео отсутствует","No se encontró el enlace del video"));
   destroyHls();stage.innerHTML='<video class="stream-video" controls playsinline preload="metadata"></video>';
   const v=video();bindVideo(v);v.playbackRate=resume.speed;
   let restored=false;
   const restore=()=>{if(restored)return;restored=true;if(resume.time>0&&Number.isFinite(resume.time))try{v.currentTime=resume.time}catch{}if(resume.playing)v.play().catch(()=>{})};
   const nativeHls=v.canPlayType("application/vnd.apple.mpegurl")!=="";
   if(/\.m3u8(?:$|\?)/i.test(source.url)&&!nativeHls){
    const Hls=await loadHls();
    if(version!==providerVersion)return;
    if(!Hls.isSupported())throw new Error(tr("Браузер не поддерживает HLS","El navegador no admite HLS"));
    const instance=new Hls({enableWorker:true,lowLatencyMode:false,capLevelToPlayerSize:true,backBufferLength:45,maxBufferLength:30});
    hlsInstance=instance;instance.loadSource(source.url);instance.attachMedia(v);
    v.addEventListener("loadedmetadata",restore,{once:true});
    instance.on(Hls.Events.MANIFEST_PARSED,()=>{if(hlsInstance===instance)setStatus(tr("Резервный плеер · ","Reproductor alternativo · ")+(source.quality||"HLS")+tr(" · поток готов"," · listo para reproducir"))});
    instance.on(Hls.Events.ERROR,(_,data)=>{if(hlsInstance===instance&&data?.fatal)setStatus(tr("Ошибка видеопотока: ","Error de reproducción: ")+(data.details||data.type))});
   }else{
    v.src=source.url;setStatus(tr("Резервный плеер · ","Reproductor alternativo · ")+(source.quality||tr("видео","video"))+tr(" · загружаем поток…"," · cargando la transmisión…"));
    v.addEventListener("loadedmetadata",()=>{if(version!==providerVersion)return;restore();setStatus(tr("Резервный плеер · ","Reproductor alternativo · ")+(source.quality||tr("видео","video"))+tr(" · поток готов"," · listo para reproducir"))},{once:true});
   }
  };
  options.querySelector("#animevost-quality").addEventListener("change",()=>start(Number(options.querySelector("#animevost-quality").value)).catch(e=>{if(version===providerVersion)setStatus(sourceError(e.message,tr("Ошибка плеера","Error del reproductor")))}));
  options.querySelector("#animevost-speed").addEventListener("change",()=>{const v=video();if(v)v.playbackRate=Number(options.querySelector("#animevost-speed").value)||1;emit(true)});
  await start(0);
 };
 const loadAnimeVost=async animeUrl=>{
  const version=providerVersion;
  options.innerHTML='<span class="stream-note">'+tr("Получаем видеопотоки…","Cargando fuentes de video…")+'</span>';
  stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+tr("Загружаем серию ","Cargando episodio ")+episode+'…</small></div>';
  setStatus(tr("Получаем видеопоток…","Cargando la transmisión…"));
  const data=await animeVostRequest({action:"streams",animeUrl,episode:Number(episode)});
  if(version!==providerVersion)return;
  if(!data.streams?.length)throw new Error(tr("Не найдена серия ","No se encontró el episodio ")+episode);
  await playAnimeVostStream(data.streams);
  if(version!==providerVersion)return;
  setStatus(tr("Резервный плеер · ","Reproductor alternativo · ")+(data.episode||(tr("серия ","episodio ")+episode))+tr(" · поток готов"," · listo para reproducir"));
 };
 const showAnimeVost=async()=>{
  const version=providerVersion;
  destroyHls();
  options.innerHTML='<span class="stream-note">'+tr("Ищем доступные релизы…","Buscando versiones disponibles…")+'</span>';
  stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+tr("Поиск по названию","Búsqueda por título")+'</small></div>';
  setStatus(tr("Ищем аниме…","Buscando el anime…"));
  try{
   const names=[...new Set([anime?.n,anime?.o].map(x=>String(x||"").trim()).filter(x=>x.length>=2))];
   let results=[];
   for(const name of names){const found=await animeVostRequest({action:"search",title:name});if(version!==providerVersion)return;results.push(...(found.results||[]));if(results.length)break}
   results=[...new Map(results.map(x=>[x.url,x])).values()];
   if(!results.length)throw new Error(tr("Аниме не найдено","No se encontró el anime"));
   const selected=results[0];
   options.innerHTML=(results.length>1?'<label>'+tr("Аниме","Anime")+'<select id="animevost-title">'+results.map((x,i)=>'<option value="'+i+'">'+esc(x.title)+'</option>').join("")+'</select></label>':'<span class="stream-note">'+esc(selected.title)+'</span>')+'<button type="button" class="stream-load" id="animevost-open">'+tr("Загрузить серию ","Cargar episodio ")+episode+' <span>→</span></button>';
   const open=()=>loadAnimeVost(results[Number(options.querySelector("#animevost-title")?.value||0)].url).catch(error=>{
    stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';setStatus(tr("Резервный плеер: ","Reproductor alternativo: ")+(sourceError(error.message,tr("ошибка","error"))));
   });
   options.querySelector("#animevost-open").addEventListener("click",open);
   await open();
  }catch(error){
   if(version!==providerVersion)return;
   options.innerHTML='<button type="button" class="stream-load" id="animevost-retry">'+tr("Повторить поиск ","Volver a buscar ")+'<span>↻</span></button>';
   options.querySelector("#animevost-retry").addEventListener("click",showAnimeVost);
   stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Резервный плеер","Reproductor alternativo")+'</b><small>'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';
   setStatus(tr("Резервный плеер: ","Reproductor alternativo: ")+(sourceError(error.message,tr("ошибка поиска","error de búsqueda"))));
  }
 };

 const showAnimeLib=async()=>{
  const version=providerVersion;
  destroyHls();
  const title=String(anime?.n||anime?.o||anime?.name||"").trim();
  const openAnimeLibPage=async(reason)=>{
   if(!title)throw new Error(reason||tr("Не удалось определить название аниме","No se pudo identificar el título del anime"));
   const search=await requestJson("https://api.cdnlibs.org/api/anime?q="+encodeURIComponent(title),12000);
   if(version!==providerVersion)return;
   const results=Array.isArray(search?.data)?search.data:[];
   const normalized=clean(title);
   const match=results.find(item=>clean(item?.rus_name||item?.name)===normalized)
    ||results.find(item=>{const candidate=clean(item?.rus_name||item?.name||"");return candidate&&(candidate.includes(normalized)||normalized.includes(candidate))})
    ||results[0];
   if(!match?.slug_url)throw new Error(tr("Не найдена страница для «","No se encontró la página de «")+title+"»");
   const pageUrl="https://v5.animelib.org/ru/anime/"+encodeURIComponent(match.slug_url);
   options.innerHTML='<span class="stream-note">'+tr("Список серий через API недоступен (","No se pudo cargar la lista de episodios (")+esc(sourceError(reason,tr("ошибка сервера","error del servidor")))+tr("). Открыта страница дополнительный плеер — выбери серию на странице.","). Elige el episodio en la página de la fuente.")+'</span><a class="stream-load" href="'+pageUrl+'" target="_blank" rel="noopener noreferrer">'+tr("Открыть страницу отдельно ","Abrir página en otra pestaña ")+'<span>↗</span></a>';
   stage.innerHTML='<iframe class="stream-video" src="'+esc(pageUrl)+'" title="'+tr("Дополнительный плеер","Reproductor adicional")+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="width:100%;height:100%;min-height:300px;border:0;aspect-ratio:16/9"></iframe>';
   setStatus(tr("Дополнительный плеер · выбери серию на странице","Reproductor adicional · elige el episodio en la página"));
  };
  const shikiId=Number(anime?.shikiId||(anime?.source==="shikimori"&&Number(anime?.id)>1000000000?Number(anime.id)-1000000000:0));
  options.innerHTML='<span class="stream-note">'+tr("Загружаем список серий…","Cargando la lista de episodios…")+'</span>';
  stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Дополнительный плеер","Reproductor adicional")+'</b><small>'+tr("Ищем серию ","Buscando episodio ")+episode+'…</small></div>';
  setStatus(tr("Дополнительный плеер · получаем список серий…","Reproductor adicional · cargando la lista de episodios…"));
  if(!Number.isInteger(shikiId)||shikiId<=0){
   try{await openAnimeLibPage(tr("не найден внутренний идентификатор тайтла","no se encontró el identificador del anime"))}
   catch(error){
    if(version!==providerVersion)return;
    options.innerHTML='<button type="button" class="stream-load" id="animelib-retry">'+tr("Повторить ","Reintentar ")+'<span>↻</span></button><span class="stream-note">'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</span>';
    options.querySelector("#animelib-retry").addEventListener("click",showAnimeLib);
    stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Дополнительный плеер","Reproductor adicional")+'</b><small>'+esc(sourceError(error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';
    setStatus(tr("Дополнительный плеер: ","Reproductor adicional: ")+(sourceError(error.message,tr("ошибка загрузки","error de carga"))));
   }
   return;
  }
  try{
   const payload=await requestAnimeLibEpisodes(shikiId);
   if(version!==providerVersion)return;
   const list=Array.isArray(payload?.data)?payload.data:Array.isArray(payload)?payload:[];
   const matches=list.filter(item=>Number(item?.number)===Number(episode)&&item?.id);
   if(!matches.length)throw new Error(tr("Не найдена серия ","No se encontró el episodio ")+episode);
   const selected=matches[0],animeId=Number(selected.anime_id||selected.animeId);
   if(!animeId)throw new Error(tr("Не найден идентификатор тайтла для серии","No se encontró el identificador del anime para este episodio"));
   const watchUrl="https://v5.animelib.org/ru/anime/"+animeId+"/watch?episode="+encodeURIComponent(selected.id);
   options.innerHTML='<span class="stream-note">'+tr("Дополнительный плеер · серия ","Reproductor adicional · episodio ")+episode+' · '+esc(selected.name||"")+'</span><a class="stream-load" href="'+watchUrl+'" target="_blank" rel="noopener noreferrer">'+tr("Открыть страницу ","Abrir página ")+'<span>↗</span></a>';
   stage.innerHTML='<iframe class="stream-video" src="'+esc(watchUrl)+'" title="'+tr("Видеоплеер","Reproductor de video")+'" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="width:100%;height:100%;min-height:300px;border:0;aspect-ratio:16/9"></iframe>';
   setStatus(tr("Дополнительный плеер · синхронизация недоступна","Reproductor adicional · sincronización no disponible"));
  }catch(error){
   if(version!==providerVersion)return;
   try{await openAnimeLibPage(sourceError(error.message,tr("API списка серий недоступен","No se pudo consultar la lista de episodios")))}
   catch(fallbackError){
    if(version!==providerVersion)return;
    options.innerHTML='<button type="button" class="stream-load" id="animelib-retry">'+tr("Повторить ","Reintentar ")+'<span>↻</span></button><span class="stream-note">'+tr("Список серий и поиск сейчас недоступны: ","La lista y la búsqueda de episodios no están disponibles: ")+esc(sourceError(fallbackError.message||error.message,tr("ошибка сервера","error del servidor")))+'</span>';
    options.querySelector("#animelib-retry").addEventListener("click",showAnimeLib);
    stage.innerHTML='<div class="stream-placeholder"><b>'+tr("Дополнительный плеер","Reproductor adicional")+'</b><small>'+esc(sourceError(fallbackError.message||error.message,tr("Источник недоступен","Fuente no disponible")))+'</small></div>';
    setStatus(tr("Дополнительный плеер: ","Reproductor adicional: ")+(sourceError(fallbackError.message||error.message,tr("ошибка загрузки","error de carga"))));
   }
  }
 };
 const providers={
  kodik:showKodik, liberty:showLiberty, animevost:showAnimeVost, animelib:showAnimeLib,
  animeav1:()=>{
   spanishPlayer=mountAnimeAV1({options,stage,anime,episode,setStatus,loadHls,bindVideo,onReady,inRoom});
  }
 };
 const openProvider=async provider=>{
  if(!Object.hasOwn(providers,provider))return;
  sampleWatchTime(getPlaybackState(),"stop");
  providerVersion++;
  kodikLoadSequence++;
  kodikFrame=null;
  kodikTranslationSync=null;
  libertyReleaseSync=null;
  clearTimeout(emitTimer);
  clearTimeout(remoteApplyTimer);
  remoteApplying=false;
  lastSentState="";
  lastWatchSample=null;
  if(activeProvider!=="liberty")releaseData=null;
  activeProvider=provider;
  spanishPlayer?.destroy();
  spanishPlayer=null;
  destroyHls();
  root.querySelectorAll("[data-provider]").forEach(button=>{
   const selected=button.dataset.provider===provider;
   button.classList.toggle("on",selected);
   button.setAttribute("aria-pressed",String(selected));
  });
  await providers[provider]();
 };
 root.querySelectorAll("[data-provider]").forEach(button=>button.addEventListener("click",()=>{
  userSelectedProvider=true;
  void openProvider(button.dataset.provider);
 }));
 reload.addEventListener("click",()=>{
  if(activeProvider==="liberty")releaseData=null;
  void openProvider(activeProvider);
 });
 const defaultProvider=preferredVoice?.provider==="kodik"?"kodik":
  preferredVoice?.provider==="liberty"||readSavedLibertyVoice()?"liberty":"kodik";
 void openProvider(isSpanish()&&!inRoom?"animeav1":defaultProvider);
 return {
  getPlaybackState,
  syncPlayback,
  supportsRoomSync:()=>activeProvider!=="animeav1",
  async syncTranslation(voiceId,state,provider="kodik"){
   if(provider!=="kodik"&&provider!=="liberty")return false;
   if(activeProvider!==provider){
    if(userSelectedProvider||activeProvider==="animeav1")return false;
    await openProvider(provider);
   }
   if(activeProvider!==provider)return false;
   const sync=provider==="liberty"?libertyReleaseSync:kodikTranslationSync;
   return sync?sync(voiceId,state):false;
  },
  destroy(){
   sampleWatchTime(getPlaybackState(),"stop");
   providerVersion++;
   kodikLoadSequence++;
   destroyHls();
   spanishPlayer?.destroy();
   spanishPlayer=null;
   kodikTranslationSync=null;
   libertyReleaseSync=null;
   kodikFrame=null;
   window.removeEventListener("message",onKodikMessage);
   clearTimeout(emitTimer);
   clearTimeout(remoteApplyTimer);
   root.removeEventListener("keydown",handlePlayerKeys);
   root.replaceChildren();
  }
 };
}
