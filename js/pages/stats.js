import { tr, getLanguage } from "../core/i18n.js";
import { displayTitle } from "../core/anime-language.js";
import { fetchAnimeByIds } from "../api/shikimori.js";
import { getSupabaseClient } from "../core/supabase.js";
import { renderSiteHeader } from "../components/site-header.js";
renderSiteHeader();
const root=document.getElementById("analytics-app");
const number=value=>(Number(value)||0).toLocaleString(getLanguage());
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function shell(message,action=""){
 root.innerHTML=('<section class="stats-message"><span class="eyebrow">' + tr("ANALYTICS · ANIWATCH", "ESTADÍSTICAS · ANIWATCH") + '</span><h1>' + tr("Статистика сайта", "Estadísticas del sitio") + '</h1><p>')+esc(message)+'</p>'+action+'</section>';
}
function bars(items,labelKey,valueKey,emptyText,linkKey){
 if(!items?.length)return '<p class="stats-empty">'+emptyText+'</p>';
 const max=Math.max(1,...items.map(item=>Number(item[valueKey])||0));
 return '<div class="stats-bars">'+items.map(item=>{const value=Number(item[valueKey])||0;return '<div class="stats-bar-row"><div class="stats-bar-meta"><span>'+(linkKey&&item[linkKey]?'<a class="stats-page-link" href="'+esc(item[linkKey])+'">'+esc(item[labelKey])+'</a>':esc(item[labelKey]))+'</span><b>'+number(value)+'</b></div><i><b style="width:'+Math.round(value/max*100)+'%"></b></i></div>'}).join("")+'</div>';
}
function render(stats){
 const daily=Array.isArray(stats.daily)?stats.daily:[];
 const maxDaily=Math.max(1,...daily.map(item=>Number(item.views)||0));
 const chart=daily.map(item=>{
  const height=Math.max(3,Math.round((Number(item.views)||0)/maxDaily*100));
  const date=new Date(item.day+"T12:00:00"),label=new Intl.DateTimeFormat(getLanguage(),{day:"numeric",month:"short"}).format(date);
  return '<div class="stats-day" title="'+esc(label+": "+number(item.views)+(" " + tr("просмотров", "visualizaciones")))+'"><span>'+number(item.views)+'</span><i style="height:'+height+'%"></i><small>'+esc(label)+'</small></div>';
 }).join("");
 root.innerHTML='<div class="site-stats-page">'+
 ('<div class="stats-heading"><div><span class="eyebrow">' + tr("ANIWATCH · OWNER PANEL", "ANIWATCH · PANEL DE ADMINISTRACIÓN") + '</span><h1>' + tr("Статистика сайта", "Estadísticas del sitio") + '</h1><p>' + tr("Посещения, аудитория и источники трафика", "Visitas, audiencia y fuentes de tráfico") + '</p></div><button class="btn stats-refresh" id="stats-refresh" type="button">' + tr("↻ Обновить", "↻ Actualizar") + '</button></div>')+
 ('<div class="stats-live"><i></i><span>' + tr("Посетители за последние 5 минут", "Visitantes en los últimos 5 minutos") + '</span><b>')+number(stats.active_5m)+'</b></div>'+
 '<section class="stats-kpis">'+
 ('<article class="stats-kpi"><small>' + tr("Подтверждённые просмотры", "Visualizaciones confirmadas") + '</small><b>')+number(stats.total_views)+('</b><span>' + tr("После проверки вовлечённости", "Tras verificar la actividad") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Уникальные браузеры", "Navegadores únicos") + '</small><b>')+number(stats.total_visitors)+('</b><span>' + tr("Приблизительная аудитория за всё время", "Audiencia total estimada") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Подтверждённые просмотры · 24 часа", "Visualizaciones confirmadas · 24 horas") + '</small><b>')+number(stats.views_24h)+('</b><span>' + tr("За последние сутки", "Últimas 24 horas") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Посетители · 24 часа", "Visitantes · 24 horas") + '</small><b>')+number(stats.visitors_24h)+('</b><span>' + tr("Уникальные браузеры за сутки", "Navegadores únicos en las últimas 24 horas") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Подтверждённые просмотры · 7 дней", "Visualizaciones confirmadas · 7 días") + '</small><b>')+number(stats.views_7d)+('</b><span>' + tr("За последнюю неделю", "Última semana") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Посетители · 7 дней", "Visitantes · 7 días") + '</small><b>')+number(stats.visitors_7d)+('</b><span>' + tr("Уникальные браузеры за неделю", "Navegadores únicos en la última semana") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Подтверждённые просмотры · 30 дней", "Visualizaciones confirmadas · 30 días") + '</small><b>')+number(stats.views_30d)+('</b><span>' + tr("За последний месяц", "Último mes") + '</span></article>')+
 ('<article class="stats-kpi"><small>' + tr("Посетители · 30 дней", "Visitantes · 30 días") + '</small><b>')+number(stats.visitors_30d)+('</b><span>' + tr("Уникальные браузеры за месяц", "Navegadores únicos en el último mes") + '</span></article></section>')+
 ('<section class="stats-panel"><div class="stats-panel-heading"><div><h2>' + tr("Посещаемость за 30 дней", "Tráfico de los últimos 30 días") + '</h2><p>' + tr("Количество просмотров страниц по дням", "Visualizaciones de páginas por día") + '</p></div></div><div class="stats-chart">')+(daily.length?chart:('<p class="stats-empty">' + tr("Пока нет данных. График начнёт заполняться после первых посещений.", "El gráfico empezará a mostrar datos después de las primeras visitas.") + '</p>'))+'</div></section>'+
 '<div class="stats-two-col">'+
 ('<section class="stats-panel"><div class="stats-panel-heading"><div><h2>' + tr("Популярные аниме", "Animes populares") + '</h2><p>' + tr("За последние 30 дней", "Últimos 30 días") + '</p></div></div>')+bars(stats.top_pages||[],"label","views",tr("Пока нет данных о просмотрах аниме", "Aún no hay datos de visualizaciones de anime"),"href")+'</section>'+
 ('<section class="stats-panel"><div class="stats-panel-heading"><div><h2>' + tr("Устройства", "Dispositivos") + '</h2><p>' + tr("С каких устройств заходят", "Dispositivos de los visitantes") + '</p></div></div>')+bars((stats.devices||[]).map(x=>({...x,device:({mobile:tr("Телефоны", "Móviles"),tablet:tr("Планшеты", "Tabletas"),desktop:tr("Компьютеры", "Ordenadores"),unknown:tr("Не определено", "Desconocido")})[x.device]||x.device})),"device","views",tr("Пока нет данных", "Aún no hay datos"))+'</section>'+
 ('<section class="stats-panel"><div class="stats-panel-heading"><div><h2>' + tr("Источники переходов", "Fuentes de tráfico") + '</h2><p>' + tr("Внешние сайты и прямые заходы", "Sitios externos y visitas directas") + '</p></div></div>')+bars(stats.referrers||[],"host","views",tr("Источники появятся после переходов с других сайтов", "Las fuentes aparecerán cuando lleguen visitas desde otros sitios"))+'</section>'+
 ('<section class="stats-panel stats-note"><div class="stats-panel-heading"><div><h2>' + tr("Как считаются данные", "Cómo se calculan los datos") + '</h2></div></div><p>' + tr("Просмотр засчитывается только после 10 секунд, пока вкладка открыта и видима. Если вкладку свернуть раньше, просмотр не попадёт в статистику.", "Una visualización cuenta cuando la pestaña permanece abierta y visible durante al menos 10 segundos.") + '</p><p>' + tr("Повторные открытия той же страницы одним браузером в течение 30 минут объединяются в одно посещение. Поэтому обычное обновление страницы и очистка только HTTP-кэша не должны увеличивать счётчик.", "Las aperturas de una misma página en el mismo navegador durante 30 minutos se agrupan en una sola visita. Recargar la página o borrar solo la caché HTTP conserva el recuento.") + '</p><p>' + tr("«Уникальный посетитель» — браузер, а не подтверждённый человек. Если очистить именно данные сайта (localStorage/sessionStorage), браузер потеряет свой ID. Мы не используем IP-адреса или скрытый цифровой отпечаток, чтобы восстанавливать его.", "Cada visitante único corresponde a un navegador. Al borrar los datos del sitio (localStorage o sessionStorage), el navegador pierde su identificador. No usamos direcciones IP ni huellas digitales para recuperarlo.") + '</p><p>' + tr("Старые записи до исправления сохранены, но исключены из новых показателей. Учитываются только посещения, прошедшие новый фильтр.", "Conservamos los registros anteriores. Las nuevas estadísticas solo incluyen las visitas que cumplen el filtro actual.") + '</p></section>')+
 ('</div><p class="stats-updated">' + tr("Обновлено:", "Actualizado:") + ' ')+esc(new Date(stats.updated_at||Date.now()).toLocaleString(getLanguage()))+'</p></div>';
 document.getElementById("stats-refresh")?.addEventListener("click",loadStats);
}
async function loadStats(){
 const button=document.getElementById("stats-refresh");
 if(button){button.disabled=true;button.textContent=tr("Загружаем…", "Cargando…")}
 try{
  const client=await getSupabaseClient(),{data:sessionData,error:sessionError}=await client.auth.getSession();
  if(sessionError)throw sessionError;
  if(!sessionData.session){shell(tr("Чтобы открыть панель, войди в свой аккаунт AniWatch.", "Inicia sesión en AniWatch para abrir el panel."),('<a class="btn" href="profile.html">' + tr("Перейти к профилю", "Ir al perfil") + '</a>'));return}
  if(String(sessionData.session.user?.email||"").trim().toLowerCase()!=="demid.prim@gmail.com"){shell(tr("Доступ к панели есть только у владельца сайта.", "Solo el propietario del sitio puede acceder a este panel."));return}
  const {data,error}=await client.functions.invoke("site-analytics",{body:{action:"stats"}});
  if(error){const status=error.context?.status;if(status===403){shell(tr("У этого аккаунта нет доступа к статистике сайта.", "Esta cuenta no tiene acceso a las estadísticas del sitio."));return}if(status===401){shell(tr("Сессия закончилась. Войди в аккаунт ещё раз.", "Tu sesión ha caducado. Vuelve a iniciar sesión."),('<a class="btn" href="profile.html">' + tr("Открыть профиль", "Abrir perfil") + '</a>'));return}throw error}
  if(!data?.ok||!data.stats)throw new Error(tr("Сервер не вернул статистику.", "El servidor no devolvió las estadísticas."));
  const stats=data.stats;
  const popular=Array.isArray(stats.top_pages)?stats.top_pages:[];
  // AniWatch Shikimori-backed IDs use a 1,000,000,000 offset.
  // Keep only anime detail/watch routes, merge both route types into one anime total.
  const animeViews=new Map();
  for(const item of popular){
    const match=String(item.path||"").match(/^\/(anime|watch)\.html\/(\d+)$/i);
    if(!match)continue;
    const internalId=Number(match[2]);
    const shikiId=internalId>=1000000000?internalId-1000000000:0;
    if(!shikiId)continue;
    const current=animeViews.get(internalId)||{id:internalId,shikiId,views:0};
    current.views+=Number(item.views)||0;
    animeViews.set(internalId,current);
  }
  const animeItems=[...animeViews.values()];
  const shikiIds=[...new Set(animeItems.map(item=>item.shikiId))];
  let animeNames=new Map();
  if(shikiIds.length){
    try{
      const animeItemsFromShiki=await fetchAnimeByIds(shikiIds);
      animeNames=new Map(animeItemsFromShiki.map(item=>[Number(item.id),displayTitle({shikiId:item.id,n:item.russian||item.name,o:item.name,english:item.english,mal:item.myanimelist_id})]));
    }catch(error){console.warn("[AniWatch] Could not resolve popular anime titles:",error)}
  }
  stats.top_pages=animeItems
    .map(item=>({...item,label:animeNames.get(item.shikiId)||"",href:"anime.html?id="+item.id}))
    .filter(item=>item.label)
    .sort((a,b)=>b.views-a.views)
    .slice(0,20);
  render(stats);
 }catch(error){console.error("[AniWatch] Stats dashboard failed:",error);shell(tr("Не удалось загрузить статистику. Проверь соединение и попробуй обновить страницу.", "No se pudieron cargar las estadísticas. Comprueba tu conexión e inténtalo de nuevo."),('<button class="btn" type="button" id="stats-retry">' + tr("Повторить", "Reintentar") + '</button>'));document.getElementById("stats-retry")?.addEventListener("click",loadStats)}
}
shell(tr("Проверяем доступ и загружаем данные…", "Verificando el acceso y cargando los datos…"));
loadStats();
