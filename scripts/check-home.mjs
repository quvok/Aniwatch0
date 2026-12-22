import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    const test=path==="/"||path.startsWith("/?page=");
    const css=/^\/css\/[a-zA-Z0-9_-]+\.css$/.test(path);
    if(test || css || /^\/js\/[a-zA-Z0-9_/-]+\.js$/.test(path)){
      try {
        const file=new URL(path==="/"?"./roulette-smoke.html":test?"./home-smoke.html":".."+path,import.meta.url);
        const content=await readFile(file);
        res.setHeader("Content-Type",test?"text/html; charset=utf-8":css?"text/css":"text/javascript");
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
  const timeout=setTimeout(()=>finish("Home smoke test timed out"),24000);
  try{
    const message=await result;
    assert.equal(message,"/pass",message+" "+log);
    console.log("Chrome passed: roulette and dialogs at 360 and 1920px, home startup with a stalled primary feed, profile, lists, title, catalog and timer.");
  }finally{
    clearTimeout(timeout);
    browser.kill();
    server.close();
    server.closeAllConnections();
    await exit;
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
}
