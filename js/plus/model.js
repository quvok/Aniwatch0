export const dayKey=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
export const seasonKey=(date=new Date())=>date.getFullYear()+" Q"+(1+Math.floor(date.getMonth()/3));
export function nextEpisode(total,current,watched,fillers=[],replay=false){
 const skip=new Set([...(replay?[]:watched),...fillers].map(Number));
 for(let ep=Number(current)+1;ep<=total;ep++)if(!skip.has(ep))return ep;
 return null;
}
export function parseEpisodes(input,total){
 const result=new Set();
 if(!input.trim())return [];
 for(const part of input.split(",")){
  const m=part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if(!m)return null;
  const a=+m[1],b=+(m[2]||a);
  if(a<1||b<a||b>Math.min(total||10000,10000))return null;
  for(let i=a;i<=b;i++)result.add(i);
 }
 return [...result];
}
export function ranges(input){
 const values=input.map(Number);
 if(values.some(x=>!Number.isFinite(x)||x<0||x>86400))return null;
 const pairs=[values.slice(0,2),values.slice(2,4)].filter(([a,b])=>a||b);
 return pairs.some(([a,b])=>!(b>a))||pairs[0]?.[1]>pairs[1]?.[0]?null:pairs;
}
export function bingo(events,season=seasonKey()){
 const rows=Object.values(events).filter(x=>x.season===season);
 const genres=["Экшен","Комедия","Драма","Романтика","Фэнтези","Приключения","Детектив","Спорт","Фантастика","Повседневность"];
 const unique=k=>new Set(rows.map(x=>x[k])).size;
 const cells=genres.map(g=>[g,rows.some(x=>x.g.includes(g))]);
 for(const n of [1,3,5,8,12])cells.push([n+" тайтл.",unique("id")>=n]);
 for(const n of [1,3,7,14,30])cells.push([n+" дн.",unique("day")>=n]);
 for(const n of [1,5,15,30,50])cells.push([n+" сер.",rows.length>=n]);
 const board=cells.map((_,i)=>cells[(i*7)%25]);
 let lines=0;
 for(const start of [0,5,10,15,20])if(board.slice(start,start+5).every(c=>c[1]))lines++;
 for(const step of [0,1,2,3,4])if([0,5,10,15,20].every(j=>board[j+step][1]))lines++;
 for(const step of [4,6])if([0,1,2,3,4].every(j=>board[(step===4?4:0)+j*step][1]))lines++;
 return {board,lines};
}
export function shelves(items, state, hidden = {}, now = Date.now(), baseline = {}) {
 const result = {back:[], almost:[], away:[], short:[]};
 for (const d of items) {
  const id = d.id, h = state.hist?.[id], status = state.watchlist?.[id];
  if (hidden[id] || ["dropped","completed"].includes(status)) continue;
  const total = Number(d.e) || 0, finished = d.s === "Завершён";
  const marked = state.watchedEpisodes?.[id];
  const seen = new Set((Array.isArray(marked) ? marked : []).map(Number)
    .filter(n => Number.isSafeInteger(n) && n > 0 && (!total || n <= total)));
  const last = Math.max(Number(h?.ep) || 0, ...seen);
  if (!last && status !== "watching") {
   if (finished && total > 0 && total <= 13 && !state.rate?.[id]) result.short.push(d);
   continue;
  }
  const left = total - seen.size;
  if (finished && total && left <= 0) continue;
  if (last && h?.at > 0 && now - h.at >= 14 * 86400000) result.back.push(d);
  if (finished && left > 0 && left <= 3 && seen.size) result.almost.push({...d,badge:"Осталось " + left});
  const old = baseline[id];
  const available = finished && total ? total : Number(d.ae);
  if (last && Number.isInteger(old) && old >= 0 && available > Math.max(old, last)) {
   result.away.push({...d,badge:"+" + (available - Math.max(old, last)) + " сер."});
  }
 }
 return result;
}
export function compareTaste(a,b){
 const common=Object.keys(a).filter(k=>Object.hasOwn(b,k));
 const rated=common.filter(k=>a[k]>0&&b[k]>0).sort((i,j)=>Math.abs(a[j]-b[j])-Math.abs(a[i]-b[i]));
 return {common,rated,percent:rated.length?Math.round(100-25*rated.reduce((n,k)=>n+Math.abs(a[k]-b[k]),0)/rated.length):null};
}
export function voiceEpisodes(items){
 const voices=new Map();
 for(const item of items){
  const id=String(item.translation?.id||"");
  if(!id)continue;
  const episodes=Object.values(item.seasons||{}).flatMap(s=>Object.keys(s.episodes||{}).map(Number)).filter(Number.isSafeInteger);
  const last=Math.max(Number(item.last_episode)||0,0,...episodes,voices.get(id)?.last||0);
  voices.set(id,{id,name:String(item.translation.title||id),last});
 }
 return [...voices.values()];
}
