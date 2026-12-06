import {titleUrl} from "../core/router.js";
import {tr} from "../core/i18n.js";
import {displayTitle} from "../core/anime-language.js";
import {genreLabel,statusLabel} from "../core/anime-labels.js";

const escapeHtml=value=>String(value??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

// Shared anime-card renderer. Dependencies are injected to keep it independent from app state.
export function renderAnimeCard(d,options={}){
 const state=options.state||{};
 const score=Number(d.r||0),status=escapeHtml(statusLabel(d.s||"Аниме")),fav=(state.fav||[]).includes(d.id);
 const background=options.background(d),poster=options.imageUrl?options.imageUrl(d.img):d.img;
 const href=options.href||titleUrl(d.id),progress=options.progress,badge=escapeHtml(options.badge);
 const title=displayTitle(d),name=escapeHtml(title),genres=(d.g||[]).slice(0,3).map(genreLabel).map(escapeHtml);
 const favoriteLabel=fav?tr("Убрать из избранного","Quitar de favoritos"):tr("Добавить в избранное","Añadir a favoritos");
 return `<a class="card" data-anime-id="${d.id}" href="${href}">
  <div class="poster" style="background:${background}">
   ${poster?`<img class="poster-image" src="${escapeHtml(poster)}" alt="" loading="lazy" fetchpriority="low" decoding="async">`:`<i>${escapeHtml([...title][0]||"A")}</i>`}
   <span class="rating">★ ${score?score.toFixed(1):"—"}</span><em class="poster-status">${status}</em>
   ${badge?`<span class="poster-new-episode">${badge}</span>`:""}
   <button type="button" class="poster-fav${fav?" active":""}" data-a="fav" data-i="${d.id}" aria-label="${favoriteLabel}" aria-pressed="${fav}">${fav?"♥":"♡"}</button>
   ${progress!=null?`<u style="width:${progress}%"></u>`:""}
   <div class="card-preview"><strong>${name}</strong><span>${genres.join(" · ")}</span><small>${d.y||""} · ${status}</small><i>${tr("Подробнее об аниме","Más información")} <b>→</b></i></div>
  </div>
  <b>${name}</b><small>${genres.slice(0,2).join(" · ")} · ${d.y}</small>
 </a>`;
}
