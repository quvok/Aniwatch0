export function renderContinueShelf(cards){
 const content=cards.length
  ? '<div class="home-resume-grid">'+cards.join("")+'</div>'
  : '<p class="home-empty-history">Здесь появится серия, на которой ты остановился. <a href="catalog.html">Открыть каталог</a></p>';
 return '<section id="continue-shelf" aria-labelledby="home-continue-title"><h2 id="home-continue-title">Продолжить просмотр</h2>'+content+'</section>';
}
export function renderHomePage({app,featured,continueCards,popularCards=[],ongoingCards=[],recentCards,row}){
 const popularShelf=popularCards.length?row("Популярное",popularCards,"Популярные тайтлы"): "";
 const ongoingShelf='<section class="home-airing" aria-labelledby="home-airing-title">'+
  '<div class="home-section-head"><h2 id="home-airing-title">Сейчас выходит</h2><a href="calendar.html">Календарь</a></div>'+
  '<ul id="home-airing-list">'+(ongoingCards.join("")||'<li class="home-empty-history">Проверь даты ближайших серий в календаре.</li>')+'</ul></section>';
 const recentShelf=recentCards.length?row("Свежие релизы",recentCards,"Недавно вышедшие тайтлы"): "";
 const recommendationShelf='<section class="shelf recommendation-shelf" id="recommendation-shelf"><div class="shelf-head"><div><h2>Может понравиться</h2><p class="shelf-sub">На основе оценок и истории просмотра</p></div></div><div class="recommendation-list row" id="recommendation-cards"><p class="m">Загружаем подборку…</p></div></section>';
 const tonight='<section class="shelf tonight-picker"><div class="shelf-head"><div><h2>Что посмотреть сегодня?</h2><p class="shelf-sub">Подборка из каталога Shikimori.</p></div></div><div class="tonight-controls"><label>Жанр <select id="tonight-genre"><option value="">Любой</option></select></label><label>Формат <select id="tonight-format"><option value="any">Любой</option><option value="movie">Фильм</option><option value="short">Короткий сериал · до 13 серий</option></select></label><button class="btn" type="button" data-a="tonight-pick">Подобрать</button></div><div id="tonight-result" aria-live="polite"></div></section>';
 app.innerHTML='<div class="home-layout"><div class="home-primary"><div id="hw">'+featured+'</div>'+
  '<div class="home-program">'+renderContinueShelf(continueCards)+ongoingShelf+'</div>'+
  popularShelf+recentShelf+tonight+recommendationShelf+'</div></div>';
}
