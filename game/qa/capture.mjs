// Run node qa/capture.mjs [name ...] from game/ with Playwright Chromium installed.
import { createServer } from "vite";
import { chromium } from 'playwright';
import { mkdirSync,writeFileSync } from 'node:fs';
const out=process.env.OUT||'/tmp/portraits';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM, args:['--enable-unsafe-swiftshader','--no-sandbox']});
const server=await createServer({server:{host:"127.0.0.1",hmr:false,port:0}}); await server.listen();
try {
  const p=await browser.newPage();
  p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,500));if(m.type()==='error')process.exitCode=1;});
  p.on('pageerror',e=>{console.error(e);process.exitCode=1;});
  await p.route('**/portrait.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Cast review</title>'}));
  await p.goto(server.resolvedUrls.local[0]+'portrait.html');
  const names=await p.evaluate(async()=>{window.qa=await import('/qa/portraits.js');return window.qa.names;});
  for(const id of process.argv.length>2?process.argv.slice(2):names){
    const data=await p.evaluate(([id,n])=>window.qa.render(id,n),[id,Number(process.env.FRAMES||1)]);
    data.forEach((value,i)=>writeFileSync(out+'/'+id+(data.length>1?'-'+i:'')+'.jpg',Buffer.from(value,'base64')));
    console.log(id);
  }
  await p.evaluate(()=>window.qa.release?.());
} finally {await browser.close(); await server.close();}
