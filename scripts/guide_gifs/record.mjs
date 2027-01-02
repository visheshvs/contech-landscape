// Records the guide animations from the local preview. Usage: node record.mjs [scene ...]
import {launch,sleep} from './cdp.mjs';import fs from 'node:fs';
const URL0='http://localhost:8766/',W=1200,H=785,only=process.argv.slice(2);
const p=await launch({width:W,height:H,port:9334});
let mx=W*.5,my=H*.75;
const CUR=`(()=>{if(document.getElementById('rec-cur'))return;const c=document.createElement('div');c.id='rec-cur';
 c.style.cssText='position:fixed;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(214,96,62,.9);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);z-index:99999;pointer-events:none;transition:width .12s,height .12s,margin .12s';
 document.documentElement.appendChild(c);
 addEventListener('mousemove',e=>{c.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'},true);
 addEventListener('mousedown',()=>{c.style.width=c.style.height='12px';c.style.margin='-6px 0 0 -6px'},true);
 addEventListener('mouseup',()=>{c.style.width=c.style.height='18px';c.style.margin='-9px 0 0 -9px'},true)})()`;
function scene(name,fn){return async()=>{
  if(only.length&&!only.includes(name))return;
  await p.goto(URL0);await p.js(`localStorage.clear();1`);await p.goto(URL0);await p.js(CUR);
  const dir=`frames/${name}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  const times=[];let on=false,loop;
  const s={
    js:x=>p.js(x),wait:sleep,
    top:async(sel,off=70)=>{await p.js(`(()=>{const h=document.documentElement;h.style.scrollBehavior='auto';scrollTo(0,document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().top+scrollY-${off});h.style.scrollBehavior=''})()`);await sleep(700)},
    at:async(sel,fx=.5,fy=.5)=>{const r=await p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width*${fx},r.top+r.height*${fy}]})()`);if(!r)throw new Error('no element '+sel);return r},
    move:async(to,ms=650)=>{const [x,y]=typeof to==='string'?await s.at(to):typeof to[0]==='string'?await s.at(...to):to,x0=mx,y0=my,n=Math.max(4,Math.round(ms/30));
      for(let i=1;i<=n;i++){const t=i/n,e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;mx=x0+(x-x0)*e;my=y0+(y-y0)*e;await p.mouse('mouseMoved',mx,my);await sleep(28)}},
    click:async(to,ms)=>{if(to)await s.move(to,ms);await sleep(180);await p.mouse('mousePressed',mx,my,{button:'left',clickCount:1,buttons:1});await sleep(90);await p.mouse('mouseReleased',mx,my,{button:'left',clickCount:1})},
    start:()=>{on=true;loop=(async()=>{while(on){const t=Date.now();await p.shot(`${dir}/${String(times.length).padStart(4,'0')}.png`);times.push(t);const d=Date.now()-t;if(d<85)await sleep(85-d)}})()},
    stop:async()=>{on=false;await loop;times.push(Date.now());fs.writeFileSync(`${dir}/times.json`,JSON.stringify(times))}};
  await p.mouse('mouseMoved',mx,my);
  try{await fn(s)}finally{if(on)await s.stop()}
  console.log(name,times.length-1,'frames');
}}
const scenes=[
 scene('1-day-and-night',async s=>{s.start();await s.wait(700);await s.click('#theme',900);await s.move([820,600],500);await s.wait(6200);await s.click('#theme',700);await s.move([820,600],500);await s.wait(6400)}),
 scene('2-skyline-filter',async s=>{s.start();await s.wait(600);
   await s.click(['#skyline g.bar[data-c="Preconstruction & Estimating"]',.5,.75]);await s.wait(1300);
   await s.click(['#skyline g.bar[data-c="Project Management & Controls"]',.5,.75]);await s.wait(1500);
   await s.click('#filterbar .fb-view',800);await s.wait(2600)}),
 scene('3-phase-detail',async s=>{await s.top('#phasebars',150);s.start();await s.wait(600);
   await s.click('.gph[data-p="Preconstruction"]');await s.wait(1700);
   await s.click(['#ph-detail .phr',.12,.5],700);await s.wait(2200)}),
 scene('4-customer-grid',async s=>{await s.top('#custmx',90);s.start();await s.wait(600);
   await s.click('#custmx button[data-c="Preconstruction & Estimating"][data-g="group:Builders"]');await s.wait(1500);
   await s.click('#custmx button[data-c="Preconstruction & Estimating"][data-g="group:Trades"]',500);await s.wait(2200)}),
 scene('8-how-categories-combine',async s=>{await s.top('#upset',150);s.start();await s.wait(600);
   await s.click(['#upset g.col:nth-of-type(6)',.5,.3]);await s.wait(1900);
   await s.click();await s.wait(900);
   await s.click('#upset g.more',800);await s.wait(2400)}),
 scene('5-funding-stairs',async s=>{await s.top('#st-wrap',150);s.start();await s.wait(600);
   const b='#stairs button[data-d="1"]';await s.click(b);await s.wait(1100);await s.click();await s.wait(1100);await s.click();await s.wait(1100);await s.click();await s.wait(1200);
   await s.move([680,360],700);await s.wait(1800)}),
 scene('6-who-raised-when',async s=>{await s.top('#tl',110);s.start();await s.wait(600);
   await s.click(['#tl .yr[data-y="2025"]',.4,.5]);await s.wait(2600);await s.click(['#tl .yr[data-y="2025"]',.4,.5],300);await s.wait(1800)}),
 scene('7-directory-and-profile',async s=>{await s.top('#directory .controls',110);s.start();await s.wait(600);
   await s.move('#sub');await s.wait(350);await s.js(`(()=>{const e=document.querySelector('#sub');e.value='Quantity takeoff';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);await s.wait(1700);
   await s.click('#rows .coname',800);await s.wait(2600)}),
 scene('9-market-map',async s=>{await s.top('.mm-bar',80);s.start();await s.wait(900);
   await s.click(['#mm .mm-h[data-mm="Preconstruction & Estimating"]',.4,.5]);await s.wait(2000);
   await s.click(['#mm .mm-box.open .tile:nth-child(12)',.3,.5],800);await s.wait(2600)}),
 scene('10-who-raised-what',async s=>{await s.top('#fd',170);s.start();await s.wait(800);
   await s.click(['#fd .grph[data-g="Preconstruction & Estimating"]',.6,.5]);await s.wait(2200);
   await s.move([700,390],700);await s.wait(1500);
   await s.click(['#fd .grph[data-g="Preconstruction & Estimating"]',.6,.5],700);await s.wait(1800)}),
 scene('11-where-the-money-flows',async s=>{await s.top('.fl-head',90);s.start();await s.wait(700);
   await s.move(['#fl-sankey .nd[data-n^="1|"]',.3,.5],800);await s.wait(1700);
   await s.move(['#fl-sankey .nd[data-n="0|Series A"]',.7,.5],800);await s.wait(1700);
   await s.click(['#fl-sankey .nd[data-n="1|8VC"]',.3,.5],800);await s.wait(2600)}),
 scene('12-investors',async s=>{await s.js(`setTab('investors');1`);await s.top('#dtabs',80);s.start();await s.wait(900);
   await s.click('th[data-ik="total"]',800);await s.wait(1900);
   await s.click('#inv-rows .coname',800);await s.wait(2600)}),
];
// selector with fractions: allow ['sel',fx,fy]
const _at=null;
for(const run of scenes)await run();
await p.close();
