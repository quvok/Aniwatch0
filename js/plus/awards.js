import { readPlus as read, writePlus as write } from "./storage.js";
import { dayKey, bingo } from "./model.js";

export function mountAwards(ctx,root){
 const {name,media,state,button,escape,actions,card}=ctx,s=state(),events=read("bingo",{}),days=read("activity",{}),years=read("years",{});
 const {lines}=bingo(events);
 const count=Object.values(s.watchedEpisodes).reduce((a,b)=>a+new Set(b).size,0);
 const complete=Object.values(s.watchlist).filter(x=>x==="completed").length;
 const xp=count*5+complete*25+lines*40;
 const earned=[[0,"Зритель","#a78bfa"],[50,"Исследователь","#2dd4bf"],[200,"Киноман","#fb923c"],[500,"Хранитель историй","#facc15"]].filter(x=>xp>=x[0]);
 if(lines)earned.push([0,"Бинго","#f472b6"]);
 const top=read("showcase",s.fav).filter(i=>s.fav.includes(+i)&&!ctx.hidden(i)).slice(0,5);
 const el=document.createElement("section");el.className="ax ax-awards";
 const selected=earned.find(x=>x[1]===read("frame",""))||earned.at(-1),title=read("title","")||selected[1];
 const avatar=root.querySelector(".profile-avatar");if(avatar)avatar.style.boxShadow="0 0 0 4px "+selected[2];
 const heat=Array.from({length:182},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()-181+i);
  const k=dayKey(d),v=Object.keys(days[k]||{}).length;
  return `<span title="${k} · ${v}" style="opacity:${Math.min(1,.12+.23*v)}"></span>`;
 }).join("");
 const history=Object.entries(years).sort().map(([year,entries])=>{
  const groups={};
  for(const genres of Object.values(entries))for(const g of genres)groups[g]=(groups[g]||0)+1;
  return `<p>${escape(year)} · ${Object.keys(groups).sort((a,b)=>groups[b]-groups[a]).slice(0,4).map(g=>escape(g)+" ×"+groups[g]).join(" · ")}</p>`;
 }).join("");
 el.innerHTML=`<h2>${escape(title)} · уровень ${1+Math.floor(xp/100)}</h2><progress max="100" value="${xp%100}"></progress> ${xp} XP
 <p>Серия +5 · завершённый тайтл +25 · линия бинго +40</p><div class="ax-row">${earned.map(x=>button("◆ "+x[1],"frame",x[1])).join("")}</div>
 <small>Выбери значок для рамки. Новые рамки за 50, 200 и 500 XP и за бинго.</small>
 <div class="ax-row"><input maxlength="26" placeholder="Личный титул" value="${escape(read("title",""))}">${button("Сохранить","title")}</div>
 <h3>Витрина избранного</h3><div class="row">${top.map(i=>media()[i]?card(media()[i]):"").join("")}</div>
 <details><summary>Выбрать до пяти</summary><div class="ax-scroll">${s.fav.map(i=>`<label><input type="checkbox" value="${+i}" ${top.includes(i)?"checked":""}> ${escape(name(i))}</label>`).join("")}</div>${button("Сохранить витрину","top")}</details>
 <h3>Активность за 26 недель</h3><div class="ax-heat">${heat}</div>
 <h3>Любимые жанры по годам</h3>${history||"<p>Поставь оценку от четырёх звёзд.</p>"}<small>Новые отметки и оценки на этом устройстве. Оформление видно только тебе.</small>`;
 root.querySelector(".profile-top-card")?.after(el);if(!el.isConnected)root.append(el);
 actions(el,(a,v)=>{
  if(a==="frame")write("frame",v);
  if(a==="title")write("title",el.querySelector("input").value.trim());
  if(a==="top"){
   const ids=[...el.querySelectorAll("input:checked")].map(x=>+x.value);
   if(ids.length>5)return ctx.toast("Выбери до пяти тайтлов");
   write("showcase",ids);
  }
  el.remove();mountAwards(ctx,root);
 });
}

export function logActivity(id,episode,done){
 const days=read("activity",{}),k=dayKey(),key=id+"."+episode;
 if(done)(days[k]??={})[key]=true;
 else for(const row of Object.values(days))delete row[key];
 write("activity",Object.fromEntries(Object.entries(days).sort().slice(-366)));
}
export function logRating(d,rating){
 if(!d)return;
 const years=read("years",{}),year=new Date().getFullYear();
 const map=years[year]??={};
 if(rating>=4)map[d.id]=d.g||[];
 else delete map[d.id];
 write("years",years);
}
