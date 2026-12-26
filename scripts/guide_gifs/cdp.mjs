// Minimal Chrome DevTools driver: launch headless Chrome, run JS, take screenshots.
import {spawn} from 'node:child_process';import fs from 'node:fs';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export async function launch({width=1440,height=900,scale=1,port=9333}={}){
  const dir=new URL('./profile-'+port,import.meta.url).pathname;
  const proc=spawn(CHROME,['--headless=new',`--remote-debugging-port=${port}`,`--user-data-dir=${dir}`,'--no-first-run','--hide-scrollbars','--disable-extensions',`--window-size=${width},${height}`,'about:blank'],{stdio:'ignore'});
  let ws;for(let i=0;i<50;i++){try{const t=await (await fetch(`http://127.0.0.1:${port}/json`)).json();const p=t.find(x=>x.type==='page');if(p){ws=new WebSocket(p.webSocketDebuggerUrl);break}}catch(e){}await sleep(200)}
  await new Promise(r=>ws.onopen=r);
  let id=0;const wait=new Map(),ev=[];
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&wait.has(d.id)){const [res,rej]=wait.get(d.id);wait.delete(d.id);d.error?rej(new Error(JSON.stringify(d.error))):res(d.result)}else ev.forEach(f=>f(d))};
  const send=(method,params={})=>new Promise((res,rej)=>{wait.set(++id,[res,rej]);ws.send(JSON.stringify({id,method,params}))});
  await send('Page.enable');await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
  const page={send,proc,
    goto:async u=>{const p=new Promise(r=>{const f=d=>{if(d.method==='Page.loadEventFired'){ev.splice(ev.indexOf(f),1);r()}};ev.push(f)});await send('Page.navigate',{url:u});await p;await sleep(1200)},
    js:async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value},
    shot:async(file,clip)=>{const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip:{...clip,scale:1}}:{})});fs.writeFileSync(file,Buffer.from(r.data,'base64'))},
    size:(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:scale,mobile:false}),
    mouse:(type,x,y,o={})=>send('Input.dispatchMouseEvent',{type,x,y,button:o.button||'none',clickCount:o.clickCount||0,buttons:o.buttons||0}),
    close:async()=>{try{await send('Browser.close')}catch(e){}proc.kill()}};
  return page;
}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
