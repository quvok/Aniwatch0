import {isSpanish} from "./i18n.js";

function labelMap(entries){
 return new Map(entries.flatMap(([label,...aliases])=>aliases.map(alias=>[alias.toLowerCase(),label])));
}

const genres=labelMap([
 ["Acción","Экшен","Боевик","Action"],
 ["Aventura","Приключения","Adventure"],
 ["Artes marciales","Боевые искусства","Martial Arts"],
 ["Anime","Аниме"],
 ["Ciencia ficción","Фантастика","Научная фантастика","Sci-Fi","Science Fiction"],
 ["Coches","Машины","Cars"],
 ["Comedia","Комедия","Comedy"],
 ["Demonios","Демоны","Demons"],
 ["Deportes","Спорт","Sports"],
 ["Drama","Драма"],
 ["Escolar","Школа","School"],
 ["Espacio","Космос","Space"],
 ["Fantasía","Фэнтези","Fantasy"],
 ["Gastronomía","Гурман","Gourmet"],
 ["Harén","Гарем","Harem"],
 ["Histórico","Исторический","Historical"],
 ["Infantil","Детское","Kids"],
 ["Juegos","Игры","Game"],
 ["Laboral","Работа","Work Life"],
 ["Locura","Безумие","Dementia"],
 ["Magia","Магия","Magic"],
 ["Militar","Военное","Military"],
 ["Misterio","Детектив","Mystery"],
 ["Música","Музыка","Music"],
 ["Parodia","Пародия","Parody"],
 ["Policíaco","Полиция","Police"],
 ["Psicológico","Психологическое","Psychological"],
 ["Recuentos de la vida","Повседневность","Slice of Life"],
 ["Romance","Романтика"],
 ["Samuráis","Самураи","Samurai"],
 ["Sobrenatural","Сверхъестественное","Supernatural"],
 ["Superpoderes","Супер сила","Суперсила","Super Power"],
 ["Suspenso","Триллер","Thriller"],
 ["Terror","Ужасы","Horror"],
 ["Vampiros","Вампиры","Vampire"],
 ["Ecchi","Этти"],
 ["Erótico","Эротика","Erotica"],
 ["Hentai","Хентай"],
 ["Josei","Дзёсей"],
 ["Mecha","Меха"],
 ["Seinen","Сэйнэн"],
 ["Shōnen","Сёнен","Shounen","Shonen"],
 ["Shōnen-ai","Сёнен-ай","Shounen Ai"],
 ["Shōjo","Сёдзё","Shoujo","Shojo"],
 ["Shōjo-ai","Сёдзё-ай","Shoujo Ai"],
 ["Yaoi","Яой"],
 ["Yuri","Юри"]
]);
const statuses=labelMap([
 ["Anime","Аниме"],
 ["En emisión","Онгоинг","ongoing","releasing"],
 ["Finalizado","Завершён","Завершен","released","finished"],
 ["Próximamente","Скоро","anons","not_yet_released"],
 ["Cancelado","Отменён","Отменен","cancelled","canceled"],
 ["En pausa","Приостановлен","hiatus"]
]);
const formats=labelMap([
 ["Anime","Аниме"],
 ["Serie","Сериал","ТВ","tv","tv_short"],
 ["Película","Фильм","movie"],
 ["Especial","Спешл","special","tv_special"],
 ["Vídeo musical","Клип","music"]
]);

function localizedLabel(value,values){
 if(!isSpanish()||typeof value!=="string")return value;
 return values.get(value.trim().toLowerCase())??value;
}

export const genreLabel=value=>localizedLabel(value,genres);
export const statusLabel=value=>localizedLabel(value,statuses);
export const formatLabel=value=>localizedLabel(value,formats);
