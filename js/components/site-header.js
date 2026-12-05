// Shared navigation: desktop sidebar and compact mobile bottom bar.
import {PAGES} from "../core/router.js";
import { trackPageView } from "../core/analytics.js";

const NAV=[
 ["home","Главная","⌂"],
 ["catalog","Каталог","▦"],
 ["calendar","Календарь","▣"],
 ["mylist","Мои списки","♡"],
 ["collections","Коллекции","▤"],
 ["together","Друзья","♧"],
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
  return '<a href="'+PAGES[page]+'" data-page="'+page+'">'+icon+'<span>'+label+'</span></a>';
 }).join("");
}

export function renderSiteHeader(){
 trackPageView();
 const host=document.getElementById("site-header");
 if(!host)return;
 const links=navLinks();
 const light=document.documentElement.dataset.theme==="light";
 const themeToggle='<button class="theme-toggle" type="button" data-a="theme-toggle" aria-label="'+(light?'Переключить на тёмную тему':'Переключить на светлую тему')+'" title="'+(light?'Тёмная тема':'Светлая тема')+'">'+(light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z"></path></svg>')+'</button>';
 const saver='<button class="theme-toggle data-saver-toggle" type="button" data-a="data-saver" aria-pressed="'+(document.documentElement.dataset.dataSaver==="true")+'" aria-label="Экономия трафика" title="Экономия трафика">⇣</button>';
 const profile='<a class="av profile-link" href="'+PAGES.profile+'" aria-label="Профиль" title="Профиль"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.6-3.4 3.1-5.2 7-5.2s6.4 1.8 7 5.2"></path></svg></a>';
 const home=document.body.dataset.page==="home";
 const logo='<a class="logo mobile-logo" href="'+PAGES.home+'" data-page="home">AniWatch</a>';
 const search='<form id="site-search" class="home-search" action="'+PAGES.catalog+'" role="search"><input id="q" type="search" name="q" aria-label="Найти аниме" placeholder="Найти аниме"><button type="submit" aria-label="Искать"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg></button></form>';
 const desktop=home
  ? '<nav class="home-nav" aria-label="Основная навигация">'+links+'</nav>'+search
  : '';
 const sidebar=home?"":'<aside class="desktop-sidebar"><a class="sidebar-logo logo" href="'+PAGES.home+'" data-page="home">AniWatch</a><nav class="desktop-sidebar-nav" aria-label="Основная навигация">'+links+'</nav></aside>';
 host.innerHTML=sidebar+'<div class="header-top">'+logo+desktop+'<div class="header-tools">'+themeToggle+saver+profile+'</div></div>';
 const old=document.getElementById("mobile-bottom-nav");
 if(old)old.remove();
 const bottom=document.createElement("nav");
 bottom.id="mobile-bottom-nav";
 bottom.className="bottom-nav";
 bottom.setAttribute("aria-label","Основная навигация");
 bottom.innerHTML=links;
 host.insertAdjacentElement("afterend",bottom);
}
