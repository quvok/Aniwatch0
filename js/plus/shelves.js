import { readPlus as read, writePlus as write } from "./storage.js";
import { fetchAnimeRelated, fetchAnimeByIds, studioGroups } from "../api/shikimori.js";
import { voiceEpisodes } from "./model.js";
import { searchKodikAnime } from "../api/kodik.js";

export function studioFeed(ctx){
 const {state,user,media,modal,button,actions,escape,card,row,convert,pair,hidden}=ctx;
 const labels={hero:"В центре внимания",tonight:"Что посмотреть сегодня",resume:"Продолжить просмотр",picks:"Подборки для тебя",next:"Вышло продолжение",studio:"Любимые студии",social:"У друзей",popular:"Популярное",ongoing:"Сейчас выходит",recent:"Свежие релизы",rec:"Может понравиться"};
 const order=()=>[...new Set([...read("order",[]),...Object.keys(labels)])].filter(k=>Object.hasOwn(labels,k));
 function arrange(){
  const root=document.querySelector(".home-primary");
  if(!root)return;
  const off=read("off",[]);
  const keys={"#ax-popular":"popular","#ax-ongoing":"ongoing","#ax-recent":"recent","#hw":"hero",".tonight-picker":"tonight","#continue-shelf":"resume","#aw-picks":"picks","#recommendation-shelf":"rec"};
  for(const [selector,k] of Object.entries(keys)){
   const el=root.querySelector(selector);if(el)el.dataset.slot=k;
  }
  for(const k of order()){
   const el=root.querySelector('[data-slot="'+k+'"]');
   if(el){el.style.display=off.includes(k)?"none":"";root.append(el)}
  }
 }
 function layout(){
  const ids=order(),off=new Set(read("off",[]));
  const box=modal("Главная страница",'<div class="ax-layout-list"></div>'+button("Сохранить","save"));
  function render(){box.querySelector(".ax-layout-list").innerHTML=ids.map((k,i)=>`<div class="ax-row"><label><input type="checkbox" data-key="${k}" ${off.has(k)?"":"checked"}> ${labels[k]}</label>${button("↑","up",i)}${button("↓","down",i)}</div>`).join("")}
  render();
  box.onchange=e=>{const k=e.target.dataset.key;if(k)e.target.checked?off.delete(k):off.add(k)};
  actions(box,(a,v)=>{
   if(a==="save"){write("order",ids);write("off",[...off]);arrange();box.close();return}
   const i=+v,j=i+(a==="up"?-1:1);
   if(ids[j]){[ids[i],ids[j]]=[ids[j],ids[i]];render()}
  });
 }
 let rev=0;
 async function extra(){
  const root=document.querySelector(".home-primary");if(!root)return;
  const token=++rev,s=state(),m=media();
  const watched=Object.keys(s.watchlist).filter(i=>s.watchlist[i]==="completed"&&!hidden(i)&&m[i]?.shikiId);
  const liked=Object.keys(s.rate).filter(i=>s.rate[i]>=4&&m[i]?.shikiId&&!hidden(i));
  function paint(k,items,sub){
   if(token!==rev||!root.isConnected)return;
   root.querySelector('[data-slot="'+k+'"]')?.remove();
   const unique=new Map(items.filter(d=>d?.id&&!hidden(d.id)).map(d=>[d.id,d]));
   if(!unique.size)return;
   const cards=[...unique.values()].slice(0,12).map(d=>{m[d.id]??=d;return card(d)});
   root.insertAdjacentHTML("beforeend",row(labels[k],cards,sub));root.lastElementChild.dataset.slot=k;arrange();
  }
  await Promise.allSettled([
   (async()=>{
    if(!user())return;
    const friends=(await pair.popular()).slice(0,15);
    const missing=friends.filter(r=>!m[r.id]&&r.id>1000000000).map(r=>r.id-1000000000);
    if(missing.length)for(const x of await fetchAnimeByIds(missing)){const d=convert(x);m[d.id]??=d}
    paint("social",friends.map(r=>m[r.id]),"Из общих планов и рекомендаций друзей");
   })(),
   (async()=>{
    const found=[];
    for(const i of watched.reverse().slice(0,4)){
     if(token!==rev)return;
     const key="sequels."+i;
     let cached=read(key,null);
     if(!cached||Date.now()-cached.at>86400000){
      try{
       const r=await fetchAnimeRelated(m[i].shikiId);
       cached={at:Date.now(),items:r.filter(x=>x.relation==="Sequel"&&x.anime&&["ongoing","released"].includes(x.anime.status)).map(x=>x.anime)};
       write(key,cached);
      }catch{continue}
      await new Promise(r=>setTimeout(r,700));
     }
     found.push(...cached.items.map(convert).filter(d=>!s.watchlist[d.id]&&!s.hist[d.id]?.ep));
     paint("next",found,"Прямые продолжения просмотренных аниме");
    }
   })(),
   (async()=>{
    if(!liked.length)return;
    const ids=[...new Set(liked.slice(-15).map(i=>m[i].shikiId))];
    const result=await studioGroups(ids);
    const scores=new Map();
    for(const d of result)for(const st of d.studios||[])scores.set(st.id,(scores.get(st.id)||0)+1);
    const top=[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,3);
    if(top.length)paint("studio",(await studioGroups(top,true)).map(convert).filter(d=>!s.watchlist[d.id]&&!s.rate[d.id]&&!s.hist[d.id]?.ep),"По твоим оценкам от четырёх звёзд");
   })()
  ]);
 }
 function home(){
  const root=document.querySelector(".home-primary");
  if(root){arrange()}
 }
 function catalog(){
  const target=document.querySelector("#cr");
  if(!target)return;
  const panel=document.createElement("div");panel.className="ax ax-row";
  panel.innerHTML=`<input aria-label="Озвучка" placeholder="Студия озвучки" list="ax-voices"><datalist id="ax-voices"></datalist>${button("Проверить ещё 10","check")}${button("Сбросить","reset")}<small></small>`;
  target.before(panel);
  const input=panel.querySelector("input"),note=panel.querySelector("small"),names=new Set(),cache=new Map();
  let active=false,run=0;
  const cards=()=>[...target.querySelectorAll(".card[data-anime-id]")];
  function filter(){
   const word=input.value.trim().toLowerCase();
   for(const el of cards())el.style.display=word&&!cache.get(el.dataset.animeId)?.some(x=>x.toLowerCase().includes(word))?"none":"";
   note.textContent=active?"Проверяем озвучки…":`Проверено ${cards().filter(e=>cache.has(e.dataset.animeId)).length} из ${cards().length}. Фильтр по проверенным.`;
  }
  input.oninput=filter;
  new MutationObserver(filter).observe(target,{childList:true});
  async function check(){
   const token=++run;active=true;filter();
   for(const c of cards().filter(e=>!cache.has(e.dataset.animeId)).slice(0,10)){
    if(token!==run||!target.isConnected)break;
    const id=c.dataset.animeId;
    try{
     const list=voiceEpisodes(await searchKodikAnime(media()[id])).map(x=>x.name);
     cache.set(id,list);list.forEach(n=>names.add(n));
     panel.querySelector("datalist").innerHTML=[...names].map(n=>`<option value="${escape(n)}"></option>`).join("");
    }catch{note.textContent="Озвучки временно недоступны";active=false;return}
    filter();await new Promise(r=>setTimeout(r,300));
   }
   active=false;filter();
  }
  panel.onclick=e=>{if(e.target.dataset.ax==="reset"){run++;input.value="";active=false;filter()}else if(e.target.dataset.ax==="check"&&!active)check()};
 }
 return {home,layout,arrange,extra,catalog};
}
