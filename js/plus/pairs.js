import { getSupabaseClient } from "../core/supabase.js";
import { loadSocialHub, sendWatchInvite } from "../core/friends.js";
import { createRoomCode } from "../core/rooms.js";
import { compareTaste } from "./model.js";
import { watchUrl, titleUrl } from "../core/router.js";

export function pairs(ctx){
 const {user,state,modal,button,escape,name,save,toast,swipe,hidden,media}=ctx;
 const mine=()=>user()?.id;
 async function query(build){
  const db=await getSupabaseClient();
  const {data,error}=await build(db.from("aw_pair_items"));
  if(error)throw error;
  return data;
 }
 const list=friendship=>query(q=>q.select("*").eq("friendship",friendship).order("changed_at",{ascending:false}));
 const put=(friendship,kind,id,extra={})=>query(q=>q.upsert({friendship,author:mine(),kind,anime_id:+id,title:name(id).slice(0,240),...extra},{onConflict:"friendship,author,kind,anime_id"}));
 const remove=(friendship,kind,id)=>query(q=>q.delete().match({friendship,kind,anime_id:id,author:mine()}));
 async function open(id,selected){
  if(!mine())return modal("Вместе",'<p>Войди в профиль и добавь друга.</p><a href="together.html">Открыть раздел друзей</a>');
  const {friends}=await loadSocialHub(mine());
  if(!friends.length)return modal("Вместе",'<a href="together.html">Найти друзей</a>');
  const friend=friends.find(x=>x.request_id===selected)||friends[0],key=friend.request_id;
  const rows=await list(key),own=r=>r.author===mine();
  const draw=()=>open(id,key);
  const a=rows.find(r=>own(r)&&r.kind==="taste"),b=rows.find(r=>!own(r)&&r.kind==="taste");
  const shared=rows.filter(r=>!hidden(r.anime_id)&&(["plan","note","progress"].includes(r.kind)||r.kind==="pick"&&!own(r)));
  const pool=new Map();
  for(const r of shared){
   if(!pool.has(r.anime_id))pool.set(r.anime_id,[]);
   pool.get(r.anime_id).push(r);
  }
  const box=modal("Вместе",`<select aria-label="Друг">${friends.map((f,i)=>`<option value="${i}" ${friend===f?"selected":""}>${escape(f.username)}</option>`).join("")}</select>
   <div class="ax-row">${button("Свайпы вдвоём","duo")}${button("Обновить","refresh")}</div>
   ${id?`<h3>${escape(name(id))}</h3><div class="ax-row">${button("В общий список","plan")}${button("Рекомендовать","note")}</div>`:""}
   <h3>Общая библиотека · ${pool.size}</h3><div class="ax-pool"></div>
   <h3>Сравнение вкусов</h3><small>После взаимного согласия друг увидит снимок просмотренных тайтлов и оценок. Скрытый профиль и отключённая статистика блокируют показ.</small>
   <div class="ax-row">${button(a?"Обновить снимок":"Поделиться с другом","share")}${a?button("Отозвать","stop"):""}</div><div class="ax-result"></div>`);
  box.querySelector("select").onchange=e=>open(id,friends[e.target.value].request_id).catch(ctx.fail);
  const target=box.querySelector(".ax-pool");
  if(!pool.size)target.textContent="Добавь тайтл с его страницы или найди совпадение в свайпах.";
  for(const [anime,entries] of pool){
   const progress=entries.find(x=>x.kind==="progress");
   const line=document.createElement("article");
   line.innerHTML=`<a href="${titleUrl(anime)}">${escape(entries[0].title||name(anime))}</a>`+entries.map(r=>`<div>${r.kind==="pick"?"♥ Совпадение":r.kind==="progress"?"Серия "+r.episode+" · "+Math.floor(r.position_sec/60)+" мин":(own(r)?"Ты":escape(friend.username))+" · "+(r.kind==="note"?escape(r.note):"В планах")}${own(r)?button("Убрать","remove",rows.indexOf(r)):""}</div>`).join("")+button(progress?"Продолжить вдвоём":"Смотреть вместе","invite",anime);
   target.append(line);
  }
  if(a&&b){
   const clean=obj=>Object.fromEntries(Object.entries(obj).filter(([id,v])=>Number.isSafeInteger(+id)&&+id>0&&Number.isFinite(v)&&v>=0&&v<=5));
   const one=clean(a.ratings),two=clean(b.ratings),c=compareTaste(one,two);
   box.querySelector(".ax-result").innerHTML=`Общих тайтлов · ${c.common.length}. ${c.percent===null?"Нет пар оценок":"Сходство оценок · "+c.percent+"% по "+c.rated.length+" тайтлам"}`+c.rated.slice(0,10).map(i=>`<p><a href="${titleUrl(i)}">${escape(name(i))}</a> · ${one[i]} / ${two[i]}</p>`).join("");
  }
  ctx.actions(box,async(action,v)=>{
   if(action==="duo"){
    const seen=new Set(rows.filter(r=>own(r)&&["pick","pass"].includes(r.kind)).map(r=>r.anime_id));
    return swipe({seen,back:draw,choose:async(d,yes)=>{
     await put(key,yes?"pick":"pass",d.id);
     return yes&&(await list(key)).some(r=>!own(r)&&r.kind==="pick"&&r.anime_id===d.id);
    }});
   }
   if(action==="plan")await put(key,"plan",id);
   if(action==="note"){
    const note=prompt("Комментарий для друга, до 280 символов");
    if(!note?.trim())return;
    await put(key,"note",id,{note:note.slice(0,280)});
   }
   if(action==="share"){
    const s=state();
    if(s.profileVisibility==="private"||s.showStats===false)return toast("Сначала открой статистику для друзей");
    const ratings=Object.fromEntries(Object.keys({...s.rate,...s.watchedEpisodes,...s.watchlist}).filter(i=>!hidden(i)&&(s.rate[i]||s.watchedEpisodes[i]?.length||s.watchlist[i]==="completed")).slice(0,2000).map(i=>[i,Number(s.rate[i])||0]));
    await put(key,"taste",1,{ratings,title:""});
   }
   if(action==="stop")await remove(key,"taste",1);
   if(action==="remove"){const r=rows[v];if(r&&own(r))await remove(key,r.kind,r.anime_id)}
   if(action==="invite"){
    const p=pool.get(+v)?.find(x=>x.kind==="progress"),ep=p?.episode||1,code=createRoomCode();
    await sendWatchInvite(mine(),friend.id,code,+v,ep);
    sessionStorage.setItem("aw.duo",JSON.stringify({code,key,owner:mine(),id:+v,ep,t:p?.position_sec||0}));
    Object.assign(state(),{room:code,roomHost:true,roomAnime:+v,roomEpisode:ep});save();
    location.href=watchUrl(v,ep)+"&room="+code;
    return;
   }
   return draw();
  });
 }
 function session(){
  try{
   const p=JSON.parse(sessionStorage.getItem("aw.duo"));
   if(p&&(state().roomHost||p.guest)&&p.code===state().room&&p.owner===mine())return p;
  }catch{}
 }
 let sent=0;
 function progress(id,ep,t,force=false){
  const p=session();
  if(!p||p.guest||(!force&&Date.now()-sent<15000))return;
  sent=Date.now();
  sessionStorage.setItem("aw.duo",JSON.stringify({...p,id,ep,t}));
  return put(p.key,"progress",id,{episode:ep,position_sec:Math.floor(t)}).catch(ctx.fail);
 }
 async function popular(){
  if(!mine())return [];
  const rows=await query(q=>q.select("anime_id,author,title").neq("author",mine()).in("kind",["plan","note"]).order("changed_at",{ascending:false}).limit(150));
  const counts=new Map();
  for(const r of rows){
   if(!counts.has(r.anime_id))counts.set(r.anime_id,{id:r.anime_id,title:r.title,users:new Set()});
   counts.get(r.anime_id).users.add(r.author);
  }
  return [...counts.values()].sort((a,b)=>b.users.size-a.users.size);
 }
 return {open,session,progress,popular};
}
