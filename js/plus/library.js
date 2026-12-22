import { readPlus as read, writePlus as write } from "./storage.js";
import { titleUrl, watchUrl } from "../core/router.js";
import { pairs } from "./pairs.js";
import { studioFeed } from "./shelves.js";
import { controls } from "./controls.js";
import { mountAwards } from "./awards.js";

export function extend(ctx){
 const {state,media,user,save,toast,escape,card,convert,load,lists,redraw,app}=ctx;
 const name=id=>ctx.title(media()[id])||read("names",{})[id]||"Тайтл №"+Number(id);
 const hidden=id=>!!read("hidden",{})[id];
 const fail=e=>{console.warn("[AniWatch]",e);toast("Не удалось выполнить действие. Проверь подключение.")};
 function button(label,a,v=""){return `<button type="button" data-ax="${a}" data-val="${escape(v)}">${escape(label)}</button>`}
 function modal(title,content){
  document.querySelector("dialog.ax[open]")?.close();
  const box=document.createElement("dialog");
  box.className="ax";box.setAttribute("aria-label",title);
  box.innerHTML=`<header><h2>${escape(title)}</h2><button type="button" aria-label="Закрыть">×</button></header>${content}`;
  document.body.append(box);box.querySelector("header button").onclick=()=>box.close();
  box.onclose=()=>box.remove();box.showModal();
  return box;
 }
 function actions(el,run){
  let pending=false;
  el.addEventListener("click",async e=>{
   const t=e.target.closest("[data-ax]");
   if(!t||pending)return;
   pending=true;t.disabled=true;
   try{const result=run(t.dataset.ax,t.dataset.val,t);if(result?.then)await result}catch(err){fail(err)}
   finally{pending=false;t.disabled=false}
  });
 }
 function remember(id,status){
  if(status)write("removed",[{id:+id,status,name:name(id)},...read("removed",[]).filter(x=>x.id!==+id)].slice(0,100));
 }
 function bulk(){
  const s=state(),removed=read("removed",[]);
  const box=modal("Мои списки",`<div class="ax-row"><select aria-label="Новый статус">${lists.map(([k,v])=>`<option value="${k}">${escape(v)}</option>`).join("")}<option value="">Убрать из списка</option></select>${button("Применить","apply")}${button("Экспорт JSON","export")}</div>
   <div class="ax-scroll">${Object.keys(s.watchlist).map(i=>`<label><input type="checkbox" value="${+i}"> ${escape(name(i))} · ${escape(lists.find(x=>x[0]===s.watchlist[i])?.[1]||"")}</label>`).join("")||"Пока пусто"}</div>
   <h3>Недавно удалённые</h3>${removed.map((x,i)=>s.watchlist[x.id]?"":`<p>${escape(x.name)} ${button("Вернуть","restore",i)}</p>`).join("")}
   <h3>Скрытые</h3>${Object.entries(read("hidden",{})).map(([i,n])=>button("Показать · "+n,"show",i)).join("")}`);
  actions(box,(action,v)=>{
   if(action==="export"){
    const a=document.createElement("a");
    const rows=[...new Set([...Object.keys(s.watchlist),...s.fav.map(String),...Object.keys(s.rate),...Object.keys(s.watchedEpisodes)])].map(id=>({id:+id,name:name(id),status:s.watchlist[id],favorite:s.fav.includes(+id),rating:s.rate[id],episodes:s.watchedEpisodes[id]}));
    a.href=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:"application/json"}));a.download="aniwatch-library.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return;
   }
   if(action==="show"){
    const map=read("hidden",{});delete map[v];write("hidden",map);location.reload();return;
   }
   if(action==="restore"){
    const x=removed[v];s.watchlist[x.id]=x.status;removed.splice(v,1);write("removed",removed);
   }else{
    const ids=[...box.querySelectorAll("input:checked")].map(x=>+x.value),next=box.querySelector("select").value;
    if(!ids.length)return toast("Выбери тайтлы");
    if(!next&&!confirm("Убрать из списков выбранные тайтлы ("+ids.length+")? История останется."))return;
    for(const id of ids)if(next)s.watchlist[id]=next;else{remember(id,s.watchlist[id]);delete s.watchlist[id]}
   }
   save();box.close();toast("Список обновлён");redraw();
  });
 }
 function roulette(){
  const ids=Object.keys(state().watchlist).filter(i=>state().watchlist[i]==="planned"&&!hidden(i)&&media()[i]);
  if(!ids.length)return toast("Добавь аниме в «Запланировано»");
  const i=ids[Math.floor(Math.random()*ids.length)];
  const box=modal("Рулетка",`<div class="ax-wheel">✦</div><div class="ax-pick" hidden>${card(media()[i])}${button("Ещё раз","roll")}</div>`);
  setTimeout(()=>{box.querySelector(".ax-wheel").hidden=true;box.querySelector(".ax-pick").hidden=false},matchMedia("(prefers-reduced-motion: reduce)").matches?0:900);
  actions(box,roulette);
 }
 async function swipe(duo){
  const skip=duo?.seen||new Set(read("passes",[])),s=state();
  const box=modal(duo?"Свайпы вдвоём":"Что посмотреть",'<p class="ax-deck">Загружаем…</p>');
  const deck=box.querySelector(".ax-deck");
  deck.addEventListener("dragstart",e=>e.preventDefault());
  let items=[],page=1,current;
  async function next(){
   while(!items.length&&page<=5){
    const batch=await load({page:page++,order:"popularity",limit:50});
    items=batch.map(convert).filter(d=>!hidden(d.id)&&!skip.has(d.id)&&(duo||(!s.watchlist[d.id]&&!s.watchedEpisodes[d.id]?.length)));
   }
   current=items.shift();
   if(!current){deck.innerHTML="Карточки закончились. "+button(duo?"К совпадениям":"Начать заново","back");return}
   media()[current.id]=current;
   deck.innerHTML=card(current)+`<span>${escape((current.d||"").slice(0,160))}</span><span class="ax-row">${button("← Пропустить","pass")}${button(duo?"Нравится ♥":"В планы →","pick")}</span>`+(duo?button("К совпадениям","back"):"");
  }
  let x=null;
  deck.onpointerdown=e=>{if(!e.target.closest("button")){x=e.clientX;deck.setPointerCapture(e.pointerId)}};
  deck.onpointercancel=()=>{x=null};
  deck.onpointerup=e=>{if(x!==null&&Math.abs(e.clientX-x)>60)deck.querySelector(e.clientX>x?'[data-ax="pick"]':'[data-ax="pass"]')?.click();x=null};
  actions(box,async action=>{
   if(action==="back"){if(duo)return duo.back();write("passes",[]);return swipe()}
   if(!current)return;
   const yes=action==="pick";
   if(duo){
    if(await duo.choose(current,yes)){toast("Совпадение!");return duo.back()}
   }else if(yes){s.watchlist[current.id]="planned";save()}
   else write("passes",[...skip,current.id].slice(-500));
   skip.add(current.id);await next();
  });
  await next();
 }
 const tools={...ctx,name,hidden,fail,button,modal,actions,swipe};
 const pair=pairs(tools),feed=studioFeed({...tools,pair}),play=controls({...tools,pair});
 function bar(root,html,where="afterbegin"){
  if(!root)return;
  root.insertAdjacentHTML(where,`<div class="ax ax-row ax-tools">${html}</div>`);
  const el=where==="afterbegin"?root.firstElementChild:root.lastElementChild;
  actions(el,(action,v)=>({
   swipe:()=>swipe(),roll:roulette,duo:()=>pair.open(+v||null),bulk,layout:feed.layout,moments:play.moments,
   hide:()=>{const h=read("hidden",{});h[v]=name(v);write("hidden",h);location.href="lists.html"},
   voices:()=>play.voices(+v)
  })[action]?.());
 }
 function home(){
  bar(document.querySelector(".home-primary"),button("Свайпы","swipe")+button("Рулетка","roll")+button("Вместе","duo")+button("Мои моменты","moments")+button("Настроить","layout"));
  feed.home();play.checkVoices().catch(fail);
 }
 function title(id){
  const root=app.querySelector(".title-episodes")||app;
  const runs=read("reruns."+id,0);
  if(runs){const info=document.createElement("small");info.textContent="Повторных просмотров · "+runs;root.prepend(info)}
  bar(root,button("С другом","duo",id)+button("Озвучки","voices",id)+button("Моменты","moments")+button("Скрыть тайтл","hide",id));
 }
 function profile(){
  const root=app.querySelector(".profile-page:not(.public-profile-page)");
  if(root){mountAwards(tools,root);bar(root,button("Мои моменты","moments")+button("Списки и экспорт","bulk")+button("Вместе","duo"),"beforeend")}
 }
 const list=()=>bar(app,button("Изменить списки","bulk")+button("Рулетка","roll")+button("Свайпы","swipe"));
 function together(){bar(app,button("Библиотека с другом","duo")+button("Свайпы","swipe"))}
 let hold=null,origin,prevent=0;
 app.addEventListener("pointerdown",e=>{
  clearTimeout(hold);
  const a=e.target.closest("a.card[data-anime-id]");
  if(!a||e.target.closest("button")||e.pointerType==="mouse")return;
  origin=e;
  hold=setTimeout(async()=>{
   prevent=Date.now()+700;
   const i=+a.dataset.animeId,d=media()[i];
   const box=modal(name(i),`<p></p><a href="${titleUrl(i)}">Подробнее →</a>`);
   const p=box.querySelector("p");p.textContent=d?.d||"Загружаем описание…";
   if(!d?.d)try{p.textContent=convert(await ctx.detail(d?.shikiId||i-1000000000)).d||"Описание отсутствует"}catch{p.textContent="Не удалось загрузить описание"}
  },480);
 },{passive:true});
 app.addEventListener("pointermove",e=>{if(origin&&Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>10)clearTimeout(hold)},{passive:true});
 for(const type of ["pointerup","pointercancel"])app.addEventListener(type,()=>clearTimeout(hold));
 app.addEventListener("click",e=>{if(Date.now()<prevent){e.preventDefault();e.stopPropagation()}},true);
 return {home,title,list,profile,together,hidden,remember,play,pair,feed};
}
