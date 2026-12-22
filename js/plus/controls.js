import { readPlus as read, writePlus as write } from "./storage.js";
import { voiceEpisodes, ranges } from "./model.js";
import { watchUrl } from "../core/router.js";
import { sendRoomEvent } from "../core/rooms.js";
import { searchKodikAnime } from "../api/kodik.js";

export function controls(ctx){
 const {modal,button,actions,escape,name,state,media,toast,player,pair}=ctx;
 const time=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
 const url=x=>watchUrl(x.id,x.ep)+"&at="+Math.floor(x.t);
 const get=()=>player()?.getPlaybackState?.();
 const go=(m,t)=>player()?.syncPlayback?.({...m,time:Math.max(0,t)});
 const emojis=["🔥","😂","❤️","😮","😭"];
 let current,interval,received=0,lastPosition=0,skipped=new Set(),poll=null;
 const voter=crypto.randomUUID?.()||String(Math.random());
 function moments(){
  const rows=read("moments",[]);
  const box=modal("Мои моменты",rows.map((x,i)=>`<article><a href="${url(x)}">${escape(x.label)}</a><p>${escape(x.title)} · ${x.ep} сер. · ${time(x.t)}</p>${button("Ссылка","share",i)}${button("Удалить","delete",i)}</article>`).join("")||"Сохрани момент под плеером.");
  actions(box,async(a,v)=>{
   if(a==="share"){
    const link=new URL(url(rows[v]),location.href).href;
    try{await navigator.clipboard.writeText(link);toast("Ссылка скопирована")}catch{prompt("Ссылка на момент",link)}
   }else{rows.splice(+v,1);write("moments",rows);moments()}
  });
 }
 function timers(){
  const {id,ep}=current,config=read("timer."+id,{}),marks=read("marks."+id+"."+ep,["","","",""]);
  const box=modal("Марафон и пропуски",`<p>Пауза по первому из двух условий. Серии считаются с текущей. Оставь пустым, чтобы отключить лимит.</p>
   <div class="ax-row"><label>Серий <input type="number" min="1" max="200" value="${config.left||""}"></label>
   <label>Минут <input type="number" min="1" max="1440" value="${config.until?Math.max(1,Math.ceil((config.until-Date.now())/60000)):""}"></label></div>
   <h3>Автопропуск · серия ${ep}</h3><small>Укажи границы в секундах по таймлайну этой серии. Пустая пара отключает пропуск.</small>
   ${["Опенинг","Эндинг"].map((k,i)=>`<p>${k}</p><div class="ax-row">${[0,1].map(j=>`<input type="number" min="0" max="86400" placeholder="${j?"До":"От"}" value="${escape(marks[i*2+j])}">`).join("")}</div>`).join("")}
   <p role="status"></p>${button("Сохранить","save")}${button("Отключить","reset")}`);
  actions(box,a=>{
   const fields=[...box.querySelectorAll("input")];
   const [left,min,...raw]=fields.map(x=>a==="reset"?"":x.value);
   if(a==="save"&&(fields.some(x=>!x.checkValidity())||!ranges(raw))){
    box.querySelector('[role="status"]').textContent="Проверь границы и лимиты";return;
   }
   write("marks."+id+"."+ep,raw);skipped.clear();
   write("timer."+id,{left:+left,until:min?Date.now()+60000*min:0});box.close();toast("Настройки сохранены");
  });
 }
 function limit(next){
  const {id,room,replay}=current||{};
  if(room||!id)return null;
  if(replay&&!next)write("reruns."+id,read("reruns."+id,0)+1);
  const key="timer."+id,c=read(key,{});
  if(!next){write(key,{});return false}
  if(c.stop||c.left===1||c.until&&c.until<=Date.now()){write(key,{});toast("Марафон завершён");return false}
  if(c.left){c.left--;write(key,c);return true}
  return c.until?true:null;
 }
 function checkpoint(m){
  if(!current||!m?.time)return;
  const {id,ep,room,replay}=current;
  if(room){pair.progress(id,ep,m.time);return}
  const raw=read("marks."+id+"."+ep,[]);
  if(m.playing&&raw.length===4)for(const [a,b] of ranges(raw)||[]){
   if(m.time>=a&&m.time<b&&!skipped.has(a)&&(!m.duration||b<=m.duration)){
    skipped.add(a);go(m,Math.min(b,m.duration?m.duration-.6:b));
   }
  }
  if(replay||m.playing&&Date.now()-lastPosition<5000)return;
  lastPosition=Date.now();
  const voice=state().hist[id]?.voice;
  const x={id,ep,t:Math.floor(m.time),at:Date.now(),voice:m.translationTitle||voice?.title||""};
  const records=read("points."+id,[]);
  if(!records.length||records[0].ep!==ep||x.at-records[0].at>=180000)write("points."+id,[x,...records].slice(0,60));
  const key=m.translationId||voice?.id;
  if(key)write("byVoice."+id,{...read("byVoice."+id,{}),[key]:x});
 }
 async function voices(id){
  const box=modal("История по озвучкам",'<p>Проверяем доступные серии…</p>');
  const m=media()[id],items=voiceEpisodes(await searchKodikAnime(m)),sub=read("voiceFollow",{}),history=read("byVoice."+id,{});
  box.querySelector("p").textContent="Проверяем новые серии при открытии главной. Номер означает последнюю известную серию.";
  const detail=document.createElement("section");box.append(detail);
  detail.innerHTML=items.map((x,i)=>`<article><b>${escape(x.name)}</b> · ${x.last||"—"} ${x.last?button(String(sub[id]?.voice)===x.id?"Отключить":"Следить","follow",i):""}${history[x.id]?`<p><a href="${url(history[x.id])}&voice=${encodeURIComponent(x.id)}">Продолжить · ${history[x.id].ep} серия · ${time(history[x.id].t)}</a></p>`:""}</article>`).join("")||"Нет данных об озвучках";
  actions(box,(a,v)=>{
   const x=items[v];
   if(String(sub[id]?.voice)===x.id)delete sub[id];
   else sub[id]={voice:x.id,last:x.last,name:x.name,n:name(id),shikiId:m.shikiId};
   write("voiceFollow",sub);return voices(id);
  });
 }
 async function checkVoices(){
  const owner=ctx.user()?.id,subs=read("voiceFollow",{});
  for(const [id,d] of Object.entries(subs).sort((a,b)=>(a[1].at||0)-(b[1].at||0)).filter(([,d])=>Date.now()-(d.at||0)>900000).slice(0,6)){
   if(ctx.user()?.id!==owner)break;
   try{
    const found=voiceEpisodes(await searchKodikAnime({id:+id,...d})).find(x=>x.id===d.voice);
    if(ctx.user()?.id!==owner)return;
    const latest=read("voiceFollow",{});
    if(!found||latest[id]?.voice!==d.voice)continue;
    if(found.last>d.last){
     const root=document.querySelector(".ax-tools");
     if(!root)continue;
     const a=document.createElement("a");a.href=watchUrl(id,found.last)+"&voice="+encodeURIComponent(d.voice);
     a.textContent=d.n+" · "+d.name+" · новая серия "+found.last;root.append(a);
    }
    latest[id]={...d,at:Date.now(),last:Math.max(d.last,found.last)};write("voiceFollow",latest);
   }catch{}
  }
 }
 function paintVote(){
  const host=document.querySelector("#ax-poll");if(!host||!poll)return;
  host.innerHTML="<b>Что смотрим дальше?</b>"+poll.items.map((x,i)=>button(x.title+" · "+[...poll.votes.values()].filter(v=>v===i).length,"vote",i)+(state().roomHost?button("Включить","start",i):"")).join("");
 }
 function receive(p){
  if(!current?.room)return;
  if(p.type==="ax-react"&&emojis.includes(p.emoji)&&Date.now()-received>180){
   const wrap=document.querySelector(".player-wrap");if(!wrap)return;
   received=Date.now();const el=document.createElement("span");el.className="ax-reaction";el.textContent=p.emoji;wrap.append(el);setTimeout(()=>el.remove(),2100);
  }
  if(p.type==="ax-poll"&&!state().roomHost&&Array.isArray(p.items)&&typeof p.key==="string"){
   const items=p.items.slice(0,6).filter(x=>Number.isSafeInteger(x?.id)&&x.id>0&&typeof x.title==="string").map(x=>({id:x.id,title:x.title.slice(0,80)}));
   poll={key:p.key,items,votes:new Map()};paintVote();
  }
  if(p.type==="ax-vote"&&poll&&p.key===poll.key&&Number.isInteger(p.choice)&&poll.items[p.choice]&&typeof p.who==="string"&&poll.votes.size<100){
   poll.votes.set(p.who.slice(0,64),p.choice);paintVote();
  }
 }
 async function emit(type,data){
  if(await sendRoomEvent(type,data))receive({type,...data});else toast("Комната недоступна");
 }
 function attach(d,ep,room,replay){
  const id=d.id;
  current={id,ep,room,replay};skipped.clear();clearInterval(interval);
  const wrap=document.querySelector(".player-wrap");if(!wrap)return;
  const bar=document.createElement("div");bar.className="ax ax-row";
  bar.innerHTML=button("＋ Момент","save")+button("Моменты","moments")+(room?emojis.map(x=>button(x,"react")).join("")+(state().roomHost?button("Голосование","poll"):"")+'<div id="ax-poll"></div>':button("Марафон и таймер","timer")+button("Я уснул","rewind")+button("Озвучки","voice"))+'<small></small>';
  wrap.after(bar);
  let tap;
  wrap.addEventListener("pointerup",e=>{
   if(room||e.pointerType!=="touch"||e.target.tagName!=="VIDEO")return;
   const side=e.offsetX<e.target.clientWidth/2?-1:1;
   if(tap&&Date.now()-tap.at<340&&tap.side===side){const m=get();if(m)go(m,m.time+10*side);tap=null}else tap={side,at:Date.now()};
  });
  actions(bar,async(a,v,t)=>{
   if(a==="react")return emit("ax-react",{emoji:t.textContent});
   if(a==="poll"){
    const ids=Object.keys(state().watchlist).filter(i=>state().watchlist[i]==="planned"&&!ctx.hidden(i)&&+i!==id);
    if(!ids.length)return toast("Добавь варианты в «Запланировано»");
    poll={key:String(Date.now()),items:ids.slice(0,6).map(i=>({id:+i,title:name(i).slice(0,80)})),votes:new Map()};
    await emit("ax-poll",{key:poll.key,items:poll.items});paintVote();
   }
   if(a==="vote"&&poll)return emit("ax-vote",{key:poll.key,choice:+v,who:voter});
   if(a==="start"&&poll&&state().roomHost){
    const animeId=poll.items[v].id;await sendRoomEvent("episode-change",{host:true,animeId,episode:1});
    location.href=watchUrl(animeId,1)+"&room="+encodeURIComponent(state().room);
   }
   if(a==="moments")return moments();
   if(a==="timer")return timers();
   if(a==="voice")return voices(id);
   if(a==="save"){
    const m=get();if(!m)return toast("Источник не передаёт позицию");
    const label=prompt("Название момента",time(m.time));if(!label?.trim())return;
    write("moments",[{id,ep,t:Math.floor(m.time),title:name(id),label:label.slice(0,100)},...read("moments",[])].slice(0,200));moments();
   }
   if(a==="rewind"){
    const points=read("points."+id,[]);
    modal("Где ты остановился?",points.map(x=>`<article><a href="${url(x)}">${new Date(x.at).toLocaleString("ru")} · серия ${x.ep} · ${time(x.t)}</a></article>`).join("")||"Позиций пока нет");
   }
  });
  interval=setInterval(()=>{
   if(!bar.isConnected){clearInterval(interval);return}
   const m=get(),config=read("timer."+id,{}),total=Number(d.e)||0;
   const remaining=m?.duration&&total>=ep?Math.round(((total-ep+1)*m.duration-m.time)/60):null;
   bar.querySelector("small").textContent=[remaining!==null?"До конца сезона ≈ "+remaining+" мин":"",!room&&config.left?config.left+" сер.":"",!room&&config.until?"Таймер · "+Math.max(0,Math.ceil((config.until-Date.now())/60000))+" мин":""].filter(Boolean).join(" · ");
   if(!room&&config.until&&Date.now()>=config.until){
    write("timer."+id,{stop:true});if(m)player().syncPlayback({...m,playing:false});else player()?.destroy?.();
    toast("Таймер сработал");
   }
  },1000);
 }
 return {receive,attach,moments,voices,checkVoices,limit,checkpoint};
}
