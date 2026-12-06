import {pageUrl} from "../core/router.js";
import {tr} from "../core/i18n.js";

export function renderRandomLoading(app){
 app.innerHTML=`<section class="random-page">
  <div class="eyebrow">${tr("НЕ ЗНАЕШЬ, ЧТО ПОСМОТРЕТЬ?","¿NO SABES QUÉ VER?")}</div>
  <h1>${tr("Случайное аниме","Anime al azar")}</h1>
  <p>${tr("Подберём для тебя случайное аниме.","Elegiremos un anime al azar para ti.")}</p>
  <div class="random-loader"><span class="live-dot"></span> ${tr("Ищем аниме…","Buscando anime…")}</div>
 </section>`;
}

export function renderRandomError(app){
 const box=app.querySelector(".random-page");
 if(box)box.innerHTML=`<div class="eyebrow">${tr("НЕ ЗНАЕШЬ, ЧТО ПОСМОТРЕТЬ?","¿NO SABES QUÉ VER?")}</div>
  <h1>${tr("Случайное аниме","Anime al azar")}</h1>
  <p>${tr("Не удалось подобрать аниме. Попробуй ещё раз.","No pudimos elegir un anime. Inténtalo de nuevo.")}</p>
  <button class="btn" type="button" data-a="random">${tr("Попробовать ещё раз","Volver a intentar")}</button>
  <a class="btn ghost" href="${pageUrl("catalog")}">${tr("Открыть каталог","Abrir catálogo")}</a>`;
}
