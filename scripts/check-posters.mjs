import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPosters, posterUrl } from "../js/core/posters.js";

assert.equal(posterUrl("/x/missing_original.jpg?v=1"), "");
assert.equal(posterUrl("/x/missing_preview.png"), "");
assert.equal(posterUrl("javascript:alert(1)"), "");
assert.equal(posterUrl("//shikimori.io/a.jpg"),"https://shikimori.io/a.jpg");
const calls = [];
const posters = createPosters({
  root:{addEventListener(){},querySelectorAll(){return []}},model:()=>null,optimize:url=>url,
  graph:async ids=>{calls.push(ids);return ids.map(id=>({id,poster:{mainUrl:"/missing_original.jpg"}}))},
  rest:async ids=>ids.map(id=>({id,image:{original:"/missing_original.jpg",preview:"/ok/"+id}}))
});
const list = Array.from({length:53},(_,i)=>({id:1000000001+i}));
const alias = {id:71,shikiId:1};
await Promise.all([posters.hydrate(list),posters.hydrate([alias])]);
assert.deepEqual(calls.map(x=>x.length),[50,3]);
assert.equal(alias.img,"https://shikimori.io/ok/1");
assert.equal(list[0].img,alias.img);
assert.equal(posters.source({...list[0],img:""}),alias.img);
assert.equal(posters.remember({id:1000000150},{poster:{mainUrl:"/missing_original.jpg",originalUrl:"/cover.jpg"}}),"https://shikimori.io/cover.jpg");
console.log("Poster URL selection, batching and duplicate IDs passed.");

// Use the Chrome shipped with GitHub's Ubuntu runners. No network services or user data.
if (process.env.GITHUB_ACTIONS === "true" || process.env.CHROME_BIN) {
  const profile = await mkdtemp(join(tmpdir(),"aw-poster-"));
  let finish;
  const result = new Promise(resolve=>{finish=resolve});
  const server = createServer(async (req,res)=>{
    const path = req.url;
    if(path==="/pass" || path.startsWith("/fail?")){
      finish(decodeURIComponent(path));res.end();return;
    }
    if(path==="/cover.svg"){
      res.setHeader("Content-Type","image/svg+xml");
      res.end('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100" height="140" fill="blue"/></svg>');
      return;
    }
    const test=path==="/";
    if(test || /^\/js\/[a-zA-Z0-9_/-]+\.js$/.test(path)){
      try {
        const file=new URL(test?"./poster-smoke.html":".."+path,import.meta.url);
        const content=await readFile(file);
        res.setHeader("Content-Type",test?"text/html; charset=utf-8":"text/javascript");
        res.end(content);return;
      } catch {}
    }
    res.writeHead(404);res.end();
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=spawn(process.env.CHROME_BIN || "google-chrome",[
    "--headless","--disable-gpu","--disable-background-networking","--no-first-run",
    "--user-data-dir="+profile,"--window-size=390,844","http://127.0.0.1:"+server.address().port+"/"
  ],{stdio:["ignore","ignore","pipe"]});
  let log="";
  browser.stderr.on("data",chunk=>{log=(log+chunk).slice(-1800)});
  browser.on("error",err=>finish(err.message));
  const exit=new Promise(resolve=>browser.on("close",()=>{finish("Chrome exited early");resolve()}));
  const timeout=setTimeout(()=>finish("Poster smoke test timed out"),16000);
  try{
    const message=await result;
    assert.equal(message,"/pass",message+" "+log);
    console.log("Chrome passed: duplicate cards, broken image, late tab, missing poster and retry bound.");
  }finally{
    clearTimeout(timeout);
    browser.kill();
    server.close();
    server.closeAllConnections();
    await exit;
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
}
