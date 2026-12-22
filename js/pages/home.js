import {tr} from "../core/i18n.js";

// Home composition: clear editorial shelves without promotional filler.
export function renderHomePage({app,featured,continueCards,popularCards=[],ongoingCards=[],recentCards=[],row}){
 const emptyProgress=tr("Начни смотреть аниме — здесь появится твой прогресс.","Empieza a ver un anime y aparecerá aquí tu progreso.");
 const continueShelf=row(tr("Продолжить просмотр","Seguir viendo"),continueCards.length?continueCards:[`<p class="m">${emptyProgress}</p>`],tr("Вернись к серии, на которой остановился","Retoma el episodio donde lo dejaste"),"continue-shelf");
 const popularShelf=popularCards.length?row(tr("Популярное","Populares"),popularCards,tr("Популярные тайтлы","Los títulos más populares"),"ax-popular"):"";
 const ongoingShelf=ongoingCards.length?row(tr("Сейчас выходит","En emisión"),ongoingCards,tr("Аниме с продолжающимся выходом серий","Animes con nuevos episodios en emisión"),"ax-ongoing"):"";
 const recentShelf=recentCards.length?row(tr("Свежие релизы","Estrenos recientes"),recentCards,tr("Недавно вышедшие тайтлы","Títulos estrenados hace poco"),"ax-recent"):"";
 const recommendationShelf=`<section class="shelf recommendation-shelf" id="recommendation-shelf">
  <div class="shelf-head"><div><h2>${tr("Может понравиться","Quizá te guste")}</h2><p class="shelf-sub">${tr("На основе оценок и истории просмотра","Según tus valoraciones e historial")}</p></div></div>
  <div class="recommendation-list row" id="recommendation-cards"><p class="m">${tr("Загружаем подборку…","Cargando recomendaciones…")}</p></div>
 </section>`;
 const any=tr("Любой","Cualquiera");
 const tonight=`<section class="shelf tonight-picker">
  <div class="shelf-head"><div><h2>${tr("Что посмотреть сегодня?","¿Qué vemos hoy?")}</h2><p class="shelf-sub">${tr("Подборка из каталога Shikimori.","Una selección del catálogo de Shikimori.")}</p></div></div>
  <div class="tonight-controls">
   <label>${tr("Жанр","Género")} <select id="tonight-genre"><option value="">${any}</option></select></label>
   <label>${tr("Формат","Formato")} <select id="tonight-format"><option value="any">${any}</option><option value="movie">${tr("Фильм","Película")}</option><option value="short">${tr("Короткий сериал · до 13 серий","Serie corta · hasta 13 episodios")}</option></select></label>
   <button class="btn" type="button" data-a="tonight-pick">${tr("Подобрать","Buscar sugerencia")}</button>
  </div>
  <div id="tonight-result" aria-live="polite"></div>
 </section>`;
 app.innerHTML='<div class="home-layout"><div class="home-primary"><div id="hw">'+featured+'</div>'+tonight+continueShelf+popularShelf+ongoingShelf+recentShelf+recommendationShelf+'</div></div>';
}
