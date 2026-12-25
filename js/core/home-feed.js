import { fetchCatalogPage, fetchHomeAnime } from "../api/shikimori.js";
import { fetchAniLibriaHomeCollections } from "../api/anilibria.js";

const curatedKey = "aw-home-anilibria-shiki-v5";
const publicKey = "aw-shiki-home";
const keys = ["popular","ongoing","recent"];
const valid = source => keys.some(k => Array.isArray(source?.[k]) && source[k].some(row => Number(row?.id)>0));
const requests = new Map();

function cached(key) {
  try {
    const entry = JSON.parse(localStorage.getItem(key));
    if (valid(entry?.source) && Number.isFinite(entry.at)) return entry;
  } catch {}
  return null;
}
function save(key,source) {
  if (!valid(source)) throw new Error("Empty home feed");
  try { localStorage.setItem(key,JSON.stringify({source,at:Date.now()})); } catch {}
  return source;
}

async function restFeed() {
  const signal = AbortSignal.timeout(7000);
  const lists = await Promise.allSettled([
    fetchCatalogPage({limit:15,order:"popularity",signal}),
    fetchCatalogPage({limit:24,order:"popularity",status:"ongoing",signal}),
    fetchCatalogPage({limit:30,order:"aired_on",status:"released",signal})
  ]);
  const data = Object.fromEntries(keys.map((key,i)=>[key,lists[i].value || []]));
  if (!valid(data)) throw new Error("No catalog rows");
  return data;
}

function prepare(home) {
  const entries = (home ? [curatedKey,publicKey] : [publicKey]).map(cached).filter(Boolean);
  const fresh = entries.find(e => Date.now()-e.at < 900000);
  if (fresh) return {initial:fresh.source,network:null};
  const initial = entries.sort((a,b)=>b.at-a.at)[0]?.source || null;
  const feeds = [fetchHomeAnime().then(data=>save(publicKey,data))];
  if (home) feeds.push(fetchAniLibriaHomeCollections().then(data=>save(curatedKey,data)));
  // Don't queue the REST requests behind a slow GraphQL timeout.
  let timer, started=false, settled=false;
  const primary = Promise.any(feeds);
  const backup = new Promise((resolve,reject)=>{
    function start() {
      if (started || settled) return;
      started=true;
      restFeed().then(data=>{
        if (!settled) save(publicKey,data);
        resolve(data);
      }).catch(reject);
    }
    timer=setTimeout(start,1600);
    primary.catch(start);
  });
  const network = Promise.any([primary,backup]).catch(()=>null).finally(()=>{
    settled=true;
    clearTimeout(timer);
  });
  return {initial,network};
}

// Called both from the lightweight index entry and the full app. Never fetch twice.
export function startHomeFeed(home=true) {
  if (!requests.has(home)) requests.set(home,prepare(home));
  return requests.get(home);
}
