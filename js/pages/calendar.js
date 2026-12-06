import {titleUrl} from "../core/router.js";
import {getLanguage,tr} from "../core/i18n.js";
import {displayTitle} from "../core/anime-language.js";
import {formatLabel} from "../core/anime-labels.js";

const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const DAY_NAMES=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
const FULL_DAYS=["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
const localDate=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d:null};
const dateLabel=date=>new Intl.DateTimeFormat(getLanguage(),{day:"numeric",month:"long"}).format(date);
const timeLabel=value=>{const date=localDate(value);return date?new Intl.DateTimeFormat(getLanguage(),{hour:"2-digit",minute:"2-digit"}).format(date):""};
const shortWeekday=date=>new Intl.DateTimeFormat("es",{weekday:"short"}).format(date);
const fullWeekday=date=>new Intl.DateTimeFormat("es",{weekday:"long"}).format(date);
const releaseCount=count=>tr(count+" релизов",count+(count===1?" estreno":" estrenos"));

function releaseCard(item,{followed=false,inLibrary=false}={}){
 const id=item.shikimoriId?1000000000+item.shikimoriId:0;
 const name=esc(displayTitle(item));
 const title=id?'<a class="calendar-title" href="'+titleUrl(id)+'">'+name+'</a>':'<b class="calendar-title">'+name+'</b>';
 const time=timeLabel(item.airingAt);
 const episode='<span class="calendar-new-episode">'+tr("Серия","Episodio")+' '+esc(item.nextEpisode??"—")+(time?' · '+esc(time):"")+'</span>';
 const poster=item.poster?'<img src="'+esc(item.poster)+'" alt="" loading="lazy" onerror="this.parentNode.textContent=&#39;AW&#39;">':'<span class="calendar-poster-placeholder">AW</span>';
 const followLabel=followed?tr("Отслеживается","Siguiendo"):tr("Следить","Seguir");
 const followButton=item.shikimoriId?'<button class="calendar-follow'+(followed?' is-following':'')+'" type="button" data-a="calendar-follow" data-v="'+item.shikimoriId+'" aria-pressed="'+followed+'">'+followLabel+'</button>':"";
 const libraryTag=inLibrary?'<span class="calendar-library-tag">'+tr("В моей библиотеке","En mi biblioteca")+'</span>':"";
 return '<article class="calendar-release">'+(id?'<a class="calendar-poster" href="'+titleUrl(id)+'">'+poster+'</a>':'<div class="calendar-poster">'+poster+'</div>')+'<div class="calendar-release-info">'+title+'<div class="calendar-release-meta">'+(item.year?item.year+" · ":"")+esc(formatLabel(item.type||"Аниме"))+'</div><div class="calendar-episode-state">'+episode+'</div><div class="calendar-release-tags">'+libraryTag+'</div>'+followButton+'</div></article>';
}

export function renderCalendarPage({app,items=[],loading=false,error="",filter="all",selectedDate="",libraryShikiIds=[],libraryMalIds=[],follows={},loggedIn=false,pushState={}}){
 const now=new Date(),todayKey=dateKey(now);
 const days=Array.from({length:7},(_,offset)=>{const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset);return {date,key:dateKey(date),weekdayIndex:(date.getDay()+6)%7}});
 const inLibrary=item=>libraryShikiIds.includes(Number(item.shikimoriId))||(Number(item.malId)>0&&libraryMalIds.includes(Number(item.malId)));
 const visible=filter==="mine"?items.filter(inLibrary):items;
 const count=new Set(visible.map(item=>item.day)).size;
 const availableDates=new Set(visible.map(item=>{const date=localDate(item.airingAt);return date?dateKey(date):""}));
 const activeDate=selectedDate&&days.some(day=>day.key===selectedDate)?selectedDate:(availableDates.has(todayKey)?todayKey:(days.find(day=>availableDates.has(day.key))?.key||todayKey));
 const activeDay=days.find(day=>day.key===activeDate)||days[0];
 const activeItems=visible.filter(item=>{const date=localDate(item.airingAt);return date&&dateKey(date)===activeDate}).sort((a,b)=>new Date(a.airingAt)-new Date(b.airingAt));
 const head=`<section class="calendar-page-head"><div>
  <span class="eyebrow">${tr("РАСПИСАНИЕ РЕЛИЗОВ","HORARIO DE ESTRENOS")}</span><h1>${tr("Календарь релизов","Calendario de estrenos")}</h1>
  <p>${tr("Расписание Shikimori. Время автоматически показано по твоему часовому поясу.","Horario de Shikimori en tu zona horaria.")}</p>
 </div><div class="calendar-summary"><b>${visible.length}</b><span>${tr("тайтлов",visible.length===1?"título":"títulos")}</span><b>${count}</b><span>${tr("дней с релизами",count===1?"día con estrenos":"días con estrenos")}</span></div></section>`;
 if(loading){app.innerHTML=head+`<p class="empty">${tr("Загружаем расписание…","Cargando el calendario…")}</p>`;return}
 if(error&&!items.length){
  app.innerHTML=head+`<section class="offline-state"><h2>${tr("Не удалось загрузить календарь","No se pudo cargar el calendario")}</h2><p>${esc(error)}</p><button class="btn" type="button" data-a="calendar-reload">${tr("Повторить","Reintentar")}</button></section>`;
  return;
 }
 const pushLabel=pushState.enabled?tr("Push включены","Notificaciones activadas"):pushState.supported?tr("Включить уведомления","Activar notificaciones"):tr("Push недоступен","Notificaciones no disponibles");
 const filters=`<div class="calendar-controls">
  <div class="calendar-filter" role="group" aria-label="${tr("Фильтр календаря","Filtro del calendario")}">
   <button type="button" data-a="calendar-filter" data-v="all" class="${filter==="all"?"is-active":""}">${tr("Все аниме","Todos los animes")}</button>
   <button type="button" data-a="calendar-filter" data-v="mine" class="${filter==="mine"?"is-active":""}">${tr("Только мои","Solo los míos")}</button>
  </div>
  <button type="button" class="calendar-push-toggle${pushState.enabled?" is-enabled":""}" data-a="calendar-push-toggle" ${pushState.supported?"":"disabled"}>${pushLabel}</button>
 </div>`;
 const week='<div class="calendar-week-strip">'+days.map(day=>{
  const dayItems=visible.filter(item=>{const date=localDate(item.airingAt);return date&&dateKey(date)===day.key});
  return `<button type="button" class="calendar-week-day${day.key===activeDate?" is-selected":""}${day.key===todayKey?" is-today":""}" data-a="calendar-day" data-v="${day.key}"><span>${tr(DAY_NAMES[day.weekdayIndex],shortWeekday(day.date))}</span><b>${day.date.getDate()}</b><small>${dayItems.length} ${tr("рел.","estr.")}</small></button>`;
 }).join("")+'</div>';
 const dayName=activeDate===todayKey?tr("СЕГОДНЯ","HOY"):tr(FULL_DAYS[activeDay.weekdayIndex],fullWeekday(activeDay.date)).toUpperCase();
 const emptyDay=filter==="mine"?tr("В этот день нет релизов из твоей библиотеки.","Ese día no hay estrenos de tu biblioteca."):tr("На этот день релизов нет.","Ese día no hay estrenos.");
 const active=`<section class="calendar-selected-day">
  <div class="calendar-day-heading"><div><span class="eyebrow">${dayName}</span><h2>${dateLabel(activeDay.date)}</h2></div><span>${releaseCount(activeItems.length)}</span></div>
  <div class="calendar-release-list">${activeItems.length?activeItems.map(item=>releaseCard(item,{followed:!!follows[item.shikimoriId],inLibrary:inLibrary(item)})).join(""):`<p class="calendar-empty-day">${emptyDay}</p>`}</div>
 </section>`;
 const pushNote=loggedIn
  ? pushState.supported
   ? tr("Уведомления приходят, даже когда AniWatch закрыт. Следи за отдельными тайтлами кнопкой «Следить».","Recibe avisos incluso con AniWatch cerrado. Usa «Seguir» en los títulos que te interesen.")
   : tr("Этот браузер не поддерживает Web Push.","Este navegador no admite notificaciones web.")
  : tr("Для push-уведомлений войди в аккаунт. Отслеживание тайтлов в этом браузере доступно и без входа.","Inicia sesión para recibir notificaciones. Puedes seguir títulos en este navegador sin iniciar sesión.");
 app.innerHTML=head+filters+week+active+`<p class="calendar-push-note">${esc(pushNote)}</p><div class="calendar-toolbar"><span>${tr("Источник расписания: Shikimori","Fuente del calendario: Shikimori")}</span><button type="button" class="text-link" data-a="calendar-reload">${tr("Обновить расписание ↻","Actualizar calendario ↻")}</button></div>`;
}
