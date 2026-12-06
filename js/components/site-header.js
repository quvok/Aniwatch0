// Shared navigation: desktop sidebar and compact mobile bottom bar.
import {PAGES} from "../core/router.js";
import { trackPageView } from "../core/analytics.js";
import { applyDocumentLanguage, changeLanguage, getLanguage, tr } from "../core/i18n.js";

const NAV=[
 ["home",["Главная","Inicio"],"⌂"],
 ["catalog",["Каталог","Catálogo"],"▦"],
 ["calendar",["Календарь","Calendario"],"▣"],
 ["mylist",["Мои списки","Mis listas"],"♡"],
 ["collections",["Коллекции","Colecciones"],"▤"],
 ["together",["Друзья","Amigos"],"♧"],
];

function navLinks(){
 return NAV.map(([page,label,mark])=>{
  let icon=mark;
  if(page==="calendar"){
   const day=new Date().getDate();
   icon='<span class="nav-mark nav-mark-calendar"><span class="nav-date">'+day+'</span></span>';
  }else if(page==="together"){
   icon='<span class="nav-mark nav-mark-friends"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="7.5" r="3.2" fill="currentColor"></circle><path d="M5 20c.45-4 2.8-6.2 7-6.2s6.55 2.2 7 6.2" fill="currentColor"></path></svg></span>';
  }else{
   icon='<span class="nav-mark" aria-hidden="true">'+mark+'</span>';
  }
  return '<a href="'+PAGES[page]+'" data-page="'+page+'">'+icon+'<span>'+tr(...label)+'</span></a>';
 }).join("");
}

export function renderSiteHeader(){
 applyDocumentLanguage();
 trackPageView();
 const host=document.getElementById("site-header");
 if(!host)return;
 const links=navLinks();
 const light=document.documentElement.dataset.theme==="light";
 const language=getLanguage();
 const navLabel=tr("Основная навигация","Navegación principal");
 const languageLabel=tr("Язык сайта","Idioma del sitio");
 const langPicker='<select class="site-language" aria-label="'+languageLabel+'" title="'+languageLabel+'">'+
  '<option value="ru" lang="ru" aria-label="Русский"'+(language==="ru"?' selected':'')+'>RU</option>'+
  '<option value="es" lang="es" aria-label="Español"'+(language==="es"?' selected':'')+'>ES</option></select>';
 const themeToggle='<button class="theme-toggle" type="button" data-a="theme-toggle" aria-label="'+(light?tr("Переключить на тёмную тему","Activar tema oscuro"):tr("Переключить на светлую тему","Activar tema claro"))+'" title="'+(light?tr("Тёмная тема","Tema oscuro"):tr("Светлая тема","Tema claro"))+'">'+(light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z"></path></svg>')+'</button>';
 const saver='<button class="theme-toggle data-saver-toggle" type="button" data-a="data-saver" aria-pressed="'+(document.documentElement.dataset.dataSaver==="true")+'" aria-label="'+tr('Экономия трафика','Ahorro de datos')+'" title="'+tr('Экономия трафика','Ahorro de datos')+'">⇣</button>';
 const profile='<a class="av profile-link" href="'+PAGES.profile+'" aria-label="'+tr('Профиль','Perfil')+'" title="'+tr('Профиль','Perfil')+'"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.6-3.4 3.1-5.2 7-5.2s6.4 1.8 7 5.2"></path></svg></a>';
 host.innerHTML='<aside class="desktop-sidebar"><a class="sidebar-logo logo" href="'+PAGES.home+'" data-page="home">AniWatch</a><nav class="desktop-sidebar-nav" aria-label="'+navLabel+'">'+links+'</nav></aside><div class="header-top"><a class="logo mobile-logo" href="'+PAGES.home+'" data-page="home">AniWatch</a><div class="header-tools">'+langPicker+themeToggle+saver+profile+'</div></div>';
 host.querySelector(".site-language").addEventListener("change",event=>changeLanguage(event.target.value));
 const old=document.getElementById("mobile-bottom-nav");
 if(old)old.remove();
 const bottom=document.createElement("nav");
 bottom.id="mobile-bottom-nav";
 bottom.className="bottom-nav";
 bottom.setAttribute("aria-label",navLabel);
 bottom.innerHTML=links;
 host.insertAdjacentElement("afterend",bottom);
}
