import {tr} from "../core/i18n.js";
import {genreLabel} from "../core/anime-labels.js";

// Catalog page shell. Data fetching, filters and pagination remain in the app controller.
function selectHtml(id,label,current,options,all){
 return '<label>'+label+'<select id="'+id+'">'+(all?'<option value="">'+all+'</option>':"")+options.map(option=>'<option value="'+option[0]+'"'+(current==option[0]?" selected":"")+'>'+option[1]+'</option>').join("")+'</select></label>';
}

export function renderCatalogPage({app,filters,escapeHtml,genreOptions,genreLabels,yearOptions,seasonOptions,statusOptions,formatOptions,sortOptions,ratingOptions}){
 const genres=genreOptions.map(([value,label])=>[value,genreLabel(genreLabels[value]||label)]);
 app.innerHTML=`<div class="catalog-heading"><div>
  <div class="eyebrow">${tr("ВСЁ АНИМЕ В ОДНОМ МЕСТЕ","TODO EL ANIME EN UN SOLO LUGAR")}</div>
  <h1>${tr("Каталог аниме","Catálogo de anime")}</h1>
  <p>${tr("Ищи аниме по названию, жанру, году и другим параметрам.","Busca anime por título, género, año y otros filtros.")}</p>
 </div></div>
 <div class="catalog-tools">
  <label>${tr("Поиск по названию","Buscar por título")}<input id="cs" type="search" value="${escapeHtml(filters.q||"")}" placeholder="${tr("Например, Наруто или Frieren…","Por ejemplo, Naruto o Frieren…")}" autocomplete="off"></label>
  <div class="catalog-selects">
   ${selectHtml("cf-g",tr("Жанр","Género"),filters.g,genres,tr("Все жанры","Todos los géneros"))}
   ${selectHtml("cf-y",tr("Год","Año"),filters.y,yearOptions,tr("Любой год","Cualquier año"))}
   ${selectHtml("cf-season",tr("Сезон","Temporada"),filters.season,seasonOptions,tr("Любой сезон","Cualquier temporada"))}
   ${selectHtml("cf-st",tr("Статус","Estado"),filters.st,statusOptions,tr("Любой статус","Cualquier estado"))}
   ${selectHtml("cf-f",tr("Формат","Formato"),filters.f,formatOptions,tr("Любой формат","Cualquier formato"))}
   ${selectHtml("cf-r",tr("Рейтинг от","Nota mínima"),filters.minScore,ratingOptions,tr("Любой рейтинг","Cualquier nota"))}
   ${selectHtml("cf-o",tr("Сортировка","Ordenar por"),filters.o,sortOptions)}
  </div>
 </div>
 <div class="results-line"><b id="cc">${tr("Загрузка каталога…","Cargando el catálogo…")}</b><button class="text-link" type="button" data-cf-reset>${tr("Сбросить фильтры","Restablecer filtros")}</button></div>
 <div class="row" id="cr"></div><button id="more" class="btn ghost" type="button" data-xr="1">${tr("Загрузить каталог","Cargar catálogo")}</button>`;
}
