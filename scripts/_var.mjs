import { chromium } from 'playwright';
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist']});const page=await b.newPage({viewport:{width:960,height:540}});
page.on('pageerror',e=>console.log('ERR',e.message));
await page.goto(process.env.GTA_URL+'?cam=hero-34&shot=1');await page.waitForFunction(()=>window.__gta?.ready,null,{timeout:90000});
console.log(await page.evaluate(()=>{const g=__gta;return JSON.stringify({top:Object.keys(g),dbg:Object.keys(g.debug),traffic:Object.keys(g.traffic||{})}).slice(0,3500)}));
await b.close();
