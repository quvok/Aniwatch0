import {parseEpisodes,nextEpisode} from "./model.js";
import {readPlus,writePlus} from "./storage.js";
import {watchUrl} from "../core/router.js";

const fillerKey=id=>"fillers."+Number(id);
const replayKey=id=>"replay."+Number(id);
function loadList(id){
 const raw=readPlus(fillerKey(id),"");
 return typeof raw==="string"&&raw.length<=250?raw:"";
}
export function nextSolo(id,current,total,watched,replay=false){
 const skip=parseEpisodes(loadList(id),10000)||[];
 return nextEpisode(Math.min(10000,total||0),current,watched,skip,replay);
}

export function replayPosition(id){
 const row=readPlus(replayKey(id),null);
 return Number.isSafeInteger(row?.ep)&&row.ep>0&&row.ep<=10000&&Number.isFinite(row.t)&&row.t>=0?row:null;
}
export function saveReplay(id,ep,t){
 writePlus(replayKey(id),ep?{ep,t:Math.max(0,Number(t)||0)}:null);
}
function replayUrl(id,n){return watchUrl(id,n)+"&replay=1"}
function link(href,label){
 const a=document.createElement("a");
 a.href=href;a.textContent=label;a.className="btn ghost";return a;
}
export function replayLinks(id){
 const head=document.querySelector(".title-episodes .episode-navigator");
 if(!head)return;
 document.querySelector(".awp-rewatch")?.remove();
 const row=document.createElement("div");
 row.className="awp-rewatch";
 const h=replayPosition(id);
 row.append(link(replayUrl(id,1)+(h?.ep===1?"&restart=1":""),"↻ Пересмотреть с начала"));
 if(h)row.append(link(replayUrl(id,h.ep),"Продолжить повтор · "+h.ep+" серия"));
 const info=document.createElement("small");
 info.textContent="Повтор сохраняется отдельно на этом устройстве.";
 row.append(info);
 head.after(row);
}

export function soloControls(id,n,getTotal,replay){
 const toolbar=document.querySelector(".watch-toolbar");
 if(!toolbar)return;
 const section=document.createElement("section");
 section.className="awp-solo";
 section.innerHTML=`<details>
  <summary>Пропуск филлеров</summary>
  <p>Укажи серии для пропуска при автопереходе и по кнопке «Следующая серия». Вручную можно открыть любую. Список хранится на этом устройстве.</p>
  <form><label>Номера серий<input type="text" maxlength="250" placeholder="Например, 4, 8-11, 18" autocomplete="off"></label>
  <button type="submit" class="btn">Сохранить</button>
  <button type="button" class="btn ghost">Сбросить</button></form>
  <output role="status"></output>
 </details>`;
 toolbar.after(section);
 const field=section.querySelector("input"),note=section.querySelector("output");
 const summary=section.querySelector("summary");
 const ahead=toolbar.querySelector('a[href*="ep="]:not(.ghost)');
 if(replay){
  document.querySelector(".watch-page")?.classList.add("awp-repeat");
  const mode=document.querySelector(".watch-mode");
  if(mode)mode.textContent="Повторный просмотр";
  const back=toolbar.closest(".watch-page")?.querySelector(".watch-back");
  if(back)section.prepend(link(back.href,"Выйти из повтора"));
  toolbar.querySelectorAll('a[href*="ep="]').forEach(a=>a.href+="&replay=1");
 }
 field.value=loadList(id);
 function refresh(accountChanged=false){
  if(accountChanged)field.value=loadList(id);
  const skip=parseEpisodes(loadList(id),10000)||[];
  summary.textContent="Пропуск филлеров"+(skip.length?" · "+skip.length:"");
  if(!ahead)return;
  const total=getTotal();
  const next=nextSolo(id,n,total??n+1,[],true);
  ahead.hidden=!next;
  if(next){
   ahead.href=replay?replayUrl(id,next):watchUrl(id,next);
   ahead.textContent=next===n+1?"Следующая серия →":"К серии "+next+" →";
  }
 }
 section.querySelector("form").addEventListener("submit",event=>{
  event.preventDefault();event.stopPropagation();
  const input=field.value.trim();
  if(!parseEpisodes(input,getTotal()||10000)){
   note.textContent="Проверь номера и границы диапазонов. Пример записи — 2, 5-7.";
   return;
  }
  writePlus(fillerKey(id),input);
  if(loadList(id)!==input){note.textContent="Не удалось сохранить список.";return}
  note.textContent=input?"Список сохранён":"Пропуск отключён";
  refresh();
 });
 section.querySelector('button[type="button"]').onclick=()=>{
  field.value="";section.querySelector("form").requestSubmit();
 };
 refresh();
 return refresh;
}

// Episode numbers come from the same season mapping the player uses.
// A last_episode hint alone cannot establish that earlier episodes exist.
export function voiceBadge(item,episodes,episode){
 const nums=[...new Set(episodes.map(e=>e.number).filter(x=>Number.isSafeInteger(x)&&x>0))];
 const last=Number(item.last_episode);
 if(!nums.length)return Number.isSafeInteger(last)&&last>0?"посл. "+last:"";
 return nums.includes(Number(episode))?nums.length+" сер.":"нет "+Number(episode)+"-й";
}
