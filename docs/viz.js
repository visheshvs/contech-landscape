/* ConTech Landscape: figures 2 and 5-8, company drawer, tooltips and downloads.
   Relies on globals from the inline script in index.html: D (data), S (filter state), CATS, PHASES,
   $, esc, slug, isNew, matchAll, update, writeURL. */
(function(){
'use strict';
let ready=false;

/* ---------- helpers ---------- */
const NS=(W,H,cls,label)=>`<svg class="${cls}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="${esc(label)}">`;
const catColor=c=>{const i=CATS.findIndex(k=>k[0]===c);return i<0?'var(--ink-2)':`var(--c${i+1})`};
const mainCat=x=>[...(x.category||[])].sort((a,b)=>CATS.findIndex(k=>k[0]===a)-CATS.findIndex(k=>k[0]===b))[0]||'';
const firstCat=x=>(x.category||[])[0]||'';
const country=x=>countryOf(x);
const REGION={'United States':'North America','Canada':'North America','Mexico':'Latin America','Brazil':'Latin America','Peru':'Latin America',
  'United Kingdom':'Europe','Germany':'Europe','Finland':'Europe','Netherlands':'Europe','Sweden':'Europe','France':'Europe','Spain':'Europe','Italy':'Europe','Switzerland':'Europe','Denmark':'Europe','Norway':'Europe','Ireland':'Europe','Poland':'Europe','Austria':'Europe','Belgium':'Europe','Estonia':'Europe','Portugal':'Europe','Czech Republic':'Europe','Greece':'Europe',
  'Australia':'Asia-Pacific','Japan':'Asia-Pacific','Singapore':'Asia-Pacific','India':'Asia-Pacific','New Zealand':'Asia-Pacific','South Korea':'Asia-Pacific','China':'Asia-Pacific','Philippines':'Asia-Pacific','Thailand':'Asia-Pacific',
  'Saudi Arabia':'Middle East','Israel':'Middle East','United Arab Emirates':'Middle East','Qatar':'Middle East'};
const REGIONS=['North America','Europe','Middle East','Asia-Pacific','Latin America','Africa','Other'];
const region=x=>REGION[country(x)]||'Other';
const byCo=new Map();

/* Funding strings are free text, e.g. "Series A, EUR 8M, Jun 2025" or "Acquired by Autodesk (2018)".
   Parse them into a stage, an approximate USD amount and a date. */
const STAGES=['Pre-seed','Seed','Series A','Series B','Series C+','Other round','Acquired or public','Not disclosed'];
const STAGE_COLOR={'Pre-seed':'var(--c14)','Seed':'var(--c1)','Series A':'var(--c2)','Series B':'var(--c4)','Series C+':'var(--c5)','Other round':'var(--c3)','Acquired or public':'var(--c12)','Not disclosed':'var(--rule)'};
const FX={'$':1,'USD':1,'A$':.65,'AUD':.65,'CAD':.72,'EUR':1.08,'€':1.08,'GBP':1.27,'£':1.27,'JPY':.0066,'¥':.0066};
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function parseFunding(raw){
  const t=(raw||'').trim(),l=t.toLowerCase();
  // many entries lead with the amount ("$10M Series B"), so drop it before reading the round name
  const r=l.replace(/^~?(a\$|cad|aud|usd|eur|gbp|jpy|\$|€|£|¥)\s*[\d.,]+\s*[kmb]\b\s*(\([^)]*\$[^)]*\)\s*)?/,'');
  let stage;
  if(!t||/^(not disclosed|undisclosed$)/.test(l))stage='Not disclosed';
  else if(/^(acquired|public|subsidiary)/.test(l))stage='Acquired or public';
  else if(/^pre-?seed/.test(r))stage='Pre-seed';
  else if(/^(pre-)?series a\b/.test(r))stage='Series A';
  else if(/^series b\b/.test(r))stage='Series B';
  else if(/^series [c-z]\b/.test(r))stage='Series C+';
  else if(/^seed/.test(r))stage='Seed';
  else stage='Other round';
  let usd=null;
  const m=t.match(/(A\$|AUD|CAD\s*\$?|USD|EUR|€|GBP|£|JPY|¥|\$)\s*([\d.,]+)\s*([KMB])\b/i);
  if(m){const cur=m[1].replace(/\s*\$$/,'').trim().toUpperCase()||'$',k=cur==='CAD'?'CAD':(FX[cur]!=null?cur:m[1]);
    const mult={K:1e3,M:1e6,B:1e9}[m[3].toUpperCase()];usd=parseFloat(m[2].replace(/,/g,''))*mult*(FX[k]??1)}
  let date=null,month=null;const dm=t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})/i);
  if(dm){month=MON[dm[1].toLowerCase()];date=new Date(+dm[2],month,15)}
  else{const y=t.match(/\b(19|20)\d\d\b/);if(y)date=new Date(+y[0],6,1)}
  const deal=/^(acquired|public|subsidiary|pe-backed)/.test(l); // ownership change or listing, not a funding round
  return {stage,usd,date,month,deal,raw:t};
}
/* Structured history: x.funding_events (oldest first) and x.total_raised_usd.
   fu describes the company's latest round or deal (falls back to parsing the funding text when there are no events),
   fu.round its latest funding round (not a deal), fu.total its total raised, and fu.events every event. */
const DEAL_TYPES=['Acquisition','IPO / listing','PE / majority investment'];
const RAISED=e=>!DEAL_TYPES.includes(e.type)&&e.type!=='Debt';
const TYPE_STAGE={'Pre-seed':'Pre-seed','Seed':'Seed','Series A':'Series A','Series B':'Series B','Series C':'Series C+','Series D+':'Series C+'};
const evStage=e=>DEAL_TYPES.includes(e.type)?'Acquired or public':TYPE_STAGE[e.type]||'Other round';
function evDate(v){const m=String(v||'').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);if(!m)return {date:null,month:null};
  return m[2]?{date:new Date(+m[1],+m[2]-1,m[3]?+m[3]:15),month:+m[2]-1}:{date:new Date(+m[1],6,1),month:null}}
const CUR_SYM={USD:'$',EUR:'€',GBP:'£',JPY:'¥',AUD:'A$',CAD:'C$',CNY:'CN¥'};
const fmtAmt=(a,c)=>{if(a==null)return '';const s=CUR_SYM[c]||(c?c+' ':'');return a>=1e9?`${s}${+(a/1e9).toFixed(2)}B`:a>=1e6?`${s}${+(a/1e6).toFixed(2)}M`:a>=1e3?`${s}${+(a/1e3).toFixed(0)}K`:`${s}${a}`};
const evName=e=>e.type==='Acquisition'?`Acquired${e.acquirer?' by '+e.acquirer:''}`:e.type==='IPO / listing'?'Listed':e.type==='PE / majority investment'?(e.round||'Majority investment'):(e.round||e.type);
function evLine(e){const p=[evName(e)];if(e.amount!=null)p.push(fmtAmt(e.amount,e.currency));if(e.date)p.push(fmtMon(e.date)||e.date);return p.join(', ')}
function fundingOf(x){
  const events=(x.funding_events||[]).map((e,i)=>({...e,...evDate(e.date),i,usd:e.amount_usd??null,stage:evStage(e),deal:DEAL_TYPES.includes(e.type)}));
  events.forEach(e=>{e.raw=evLine(e)});
  const rounds=events.filter(RAISED),last=[...events].reverse().find(e=>e.type!=='Debt')||events[events.length-1];
  const fu=last?{stage:last.stage,usd:last.usd,date:last.date,month:last.month,deal:last.deal,raw:x.funding||last.raw}:parseFunding(x.funding);
  fu.round=rounds.length?rounds[rounds.length-1]:(!events.length&&!fu.deal&&fu.stage!=='Not disclosed'?{stage:fu.stage,usd:fu.usd,date:fu.date}:null);
  fu.total=x.total_raised_usd??(events.length?null:(fu.deal?null:fu.usd));
  fu.partial=rounds.some(e=>e.usd==null); // some rounds have no disclosed amount, so the total is a floor
  fu.events=events;
  return fu;
}
const fmtUSD=v=>v==null?'':v>=1e9?`$${(v/1e9).toFixed(1)}B`:v>=1e6?`$${(v/1e6).toFixed(v<1e7?1:0).replace(/\.0$/,'')}M`:`$${Math.round(v/1e3)}K`;
const fmtMon=d=>d?d.toLocaleDateString('en-GB',{month:'short',year:'numeric'}):'';
const trunc=(t,n)=>t.length>n?t.slice(0,n-1)+'…':t;
const initials=n=>n.replace(/[^A-Za-z0-9 ]/g,' ').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();

/* ---------- tooltip ---------- */
const tip=$('#tip');
function showTip(e,html){tip.innerHTML=html;tip.hidden=false;const r=tip.getBoundingClientRect();
  let x=e.clientX+14,y=e.clientY+14;if(x+r.width>innerWidth-8)x=e.clientX-r.width-14;if(y+r.height>innerHeight-8)y=e.clientY-r.height-14;tip.style.left=x+'px';tip.style.top=y+'px'}
document.addEventListener('pointermove',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el&&e.pointerType!=='touch')showTip(e,el.dataset.tip);else tip.hidden=true});
document.addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
const tipFor=x=>{const f=x.fu;return `<b>${esc(x.company)}</b>${esc(f.round?.stage||f.stage)}${(f.round?.usd||f.usd)?' · '+fmtUSD(f.round?.usd||f.usd):''}${(f.round?.date||f.date)?' · '+fmtMon(f.round?.date||f.date):''}${f.total?`<br>Total raised ${f.partial?'at least ':''}${fmtUSD(f.total)}`:''}<br>${esc(x.hq||'')}`};
const totalText=f=>f.total?`${f.partial?'At least ':''}${fmtUSD(f.total)}`:'';

/* ---------- company drawer ---------- */
const drawer=$('#drawer'),scrim=$('#scrim');let lastFocus=null;
function openDrawer(id,push=true){
  const x=byCo.get(id);if(!x)return;
  panelStart({company:id},push);
  const f=x.fu,tags=(a,k)=>(a||[]).map(v=>k?`<button type="button" class="tag tagbtn" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`:`<span class="tag s">${esc(v)}</span>`).join('');
  drawer.innerHTML=`<button type="button" class="x" aria-label="Close">✕</button>
    ${panelBack()}<span class="label">Company profile${isNew(x)?' · <span class="new">NEW</span>':''}</span>
    ${logoHTML(x,true)}
    <h2 id="dr-name">${esc(x.company)}</h2>
    <p class="desc">${esc(x.description)||'No description yet.'}</p>
    <dl>
      <dt>Categories</dt><dd>${tags(x.category,'cat')}</dd>
      <dt>Subcategories</dt><dd>${tags(x.subcategory)||'—'}</dd>
      ${x.technology_type?`<dt>Technology</dt><dd>${tags([x.technology_type],'tech')}</dd>`:''}
      <dt>Customers</dt><dd>${tags(x.customer,'cust')||'—'}</dd>
      <dt>Phases</dt><dd><div class="phases">${PHASES.map(p=>`<span class="${(x.phases||[]).includes(p)?'on':''}">${esc(p==='Planning & Feasibility'?'Planning':p==='Preconstruction'?'Precon':p)}</span>`).join('')}</div></dd>
      <dt>Total raised</dt><dd>${totalText(f)||'Not disclosed'}${f.total?'<br><span class="label">Sum of disclosed rounds, in USD</span>':''}</dd>
      <dt>Stage</dt><dd>${esc(f.stage)}</dd>
      <dt>Funding history</dt><dd>${f.events.length?`<ol class="fh">${[...f.events].reverse().map(evItem).join('')}</ol>`:(f.raw?esc(f.raw):'Not disclosed')}</dd>
      <dt>Headquarters</dt><dd>${esc(x.hq)||'—'}</dd>
      <dt>Added</dt><dd>${esc(x.date_added)}</dd>
    </dl>
    <div class="links">${safeUrl(x.website)?`<a class="btn primary" href="${esc(safeUrl(x.website))}" target="_blank" rel="noopener">Website ↗</a>`:''}${safeUrl(x.linkedin)?`<a class="btn" href="${esc(safeUrl(x.linkedin))}" target="_blank" rel="noopener">LinkedIn ↗</a>`:''}</div>`;
  panelOpen();
}
/* shared by the company and the investor panel; going from one to the other keeps a way back */
let panelPrev=null;
function panelStart(now,push){
  const open=drawer.classList.contains('open'),was=S.company?{company:S.company}:S.investor?{investor:S.investor}:null,same=was&&JSON.stringify(was)===JSON.stringify(now);
  if(!open)lastFocus=document.activeElement;
  panelPrev=open&&!same?was:null;
  S.company=now.company||'';S.investor=now.investor||'';if(push)writeURL();
}
const panelBack=()=>{if(!panelPrev)return '';const c=panelPrev.company,n=c?byCo.get(c)?.company:INV_BY.get(panelPrev.investor)?.n;
  return `<button type="button" class="lnk back" ${c?`data-co="${esc(c)}"`:`data-inv="${esc(panelPrev.investor)}"`}>← ${esc(n)}</button>`};
function panelOpen(){
  scrim.hidden=false;drawer.setAttribute('aria-hidden','false');drawer.scrollTop=0;requestAnimationFrame(()=>drawer.classList.add('open'));
  drawer.querySelector('.x').onclick=()=>closeDrawer();
  drawer.querySelectorAll('.tagbtn').forEach(b=>b.onclick=()=>{S[b.dataset.k]=[b.dataset.v];S.tab=S.investor?'investors':'';closeDrawer(false);showTab();update();document.getElementById('directory').scrollIntoView({behavior:'smooth'})});
  setTimeout(()=>drawer.focus(),50);
}
function evItem(e){
  const who=investorsOf(e).map(n=>`<button type="button" class="lnk" data-inv="${esc(INV_SLUG(n))}">${esc(n)}</button>`).join(', '),src=safeUrl(e.source);
  const usd=e.usd&&e.currency&&e.currency!=='USD'?` <span class="label">≈ ${fmtUSD(e.usd)}</span>`:'';
  return `<li class="${e.deal?'deal':''}"><span class="fh-d label">${e.date?esc(fmtMon(e.date)||e.date):'Date unknown'}</span><b>${esc(evName(e))}</b>${e.amount!=null?' · '+esc(fmtAmt(e.amount,e.currency))+usd:''}${who?`<br><span class="fh-w">${who}</span>`:''}${e.note?`<br><span class="fh-w">${esc(e.note)}</span>`:''}${src?` <a href="${esc(src)}" target="_blank" rel="noopener">Source ↗</a>`:''}</li>`;
}
function closeDrawer(restore=true){
  if(!drawer.classList.contains('open'))return;
  drawer.classList.remove('open');drawer.setAttribute('aria-hidden','true');scrim.hidden=true;S.company=S.investor='';writeURL();
  if(restore&&lastFocus&&document.contains(lastFocus))lastFocus.focus({preventScroll:true});
}
Object.assign(window,{panelStart,panelBack,panelOpen});   // the investor panel (investor-dir.js) uses these
scrim.onclick=()=>closeDrawer();
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drawer.classList.contains('open'))closeDrawer();
  const el=e.target.closest&&e.target.closest('[data-co][role="button"]');
  if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDrawer(el.dataset.co)}
  if(e.key==='Tab'&&drawer.classList.contains('open')){const f=[...drawer.querySelectorAll('button,a')];if(!f.length)return;
    if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}}
});
document.addEventListener('click',e=>{const el=e.target.closest('[data-co]');if(el){e.preventDefault();tip.hidden=true;openDrawer(el.dataset.co)}});
addEventListener('popstate',()=>{const u=new URLSearchParams(location.search),p=u.get('company'),i=u.get('investor');if(p){if(p!==S.company)openDrawer(p,false)}else if(i){if(i!==S.investor)openInvestor(i,false)}else closeDrawer(false)});

/* ---------- Fig. 2 market map ----------
   Closed boxes hold logos only. Boxes in a row take widths in proportion to their company counts and share a
   height, so each box's area follows its count. An open box takes a row of its own and shows names. */
const mmOpen=new Set();
const mmLogo=x=>{const s=slug(x.company);return LOGOS.has(s)
  ?`<i class="pic" aria-hidden="true"><img src="logos/${s}.webp" alt="" width="128" height="128" loading="lazy" decoding="async"></i>`
  :`<i aria-hidden="true">${esc(initials(x.company))}</i>`};
/* largest first; a row closes when it holds about 7 lines of logos, or before a box would get too narrow */
function mmRows(cats,W){
  if(W<700)return cats.map(o=>[o]);
  const rows=[];let row=[],sum=0;
  cats.forEach(o=>{
    if(row.length&&(sum>=W/26*7||row.length===5||o.xs.length/(sum+o.xs.length)*W<140)){rows.push(row);row=[];sum=0}
    row.push(o);sum+=o.xs.length});
  if(row.length)rows.push(row);
  // a short last row would get far more room per company than the rest: stack it as one column of the row above
  const tot=r=>r.reduce((s,o)=>s+o.xs.length,0);
  let stack=[];while(rows.length>1&&tot(rows.at(-1))+tot(stack)<tot(rows.at(-2))*.45)stack=[...rows.pop(),...stack];
  if(stack.length)rows.at(-1).push({stack});
  return rows;
}
function mapFig(){
  const host=$('#mm'),on=new Set(D.filter(matchAll).map(x=>x.company));
  const cats=CATS.map(([c])=>({c,xs:D.filter(x=>(x.category||[]).includes(c)).sort((a,b)=>a.company.localeCompare(b.company))}))
    .sort((a,b)=>b.xs.length-a.xs.length);
  const box=o=>{const open=mmOpen.has(o.c),n=o.xs.length;
    return `<section class="mm-box${open?' open':''}" style="flex-grow:${n}" aria-label="${esc(o.c)}: ${n} companies"><h3><button type="button" class="mm-h" data-mm="${esc(o.c)}" aria-expanded="${open}"><span><span class="car" aria-hidden="true">${open?'▾':'▸'}</span>&nbsp;${esc(o.c)}</span><b>${n}</b></button></h3><div class="mm-tiles">${o.xs.map(x=>
      `<button type="button" class="tile${on.has(x.company)?'':' off'}" data-co="${slug(x.company)}" title="${esc(x.company)}" aria-label="${esc(x.company)}: open profile">${mmLogo(x)}${open?esc(x.company):''}</button>`).join('')}</div></section>`};
  const filled=cats.filter(o=>o.xs.length),none=cats.filter(o=>!o.xs.length);
  host.innerHTML=mmRows(filled,host.clientWidth).map(row=>{
    const flat=row.flatMap(o=>o.stack||[o]),open=flat.filter(o=>mmOpen.has(o.c)),isShut=o=>!mmOpen.has(o.c);
    const cells=row.map(o=>{if(!o.stack)return isShut(o)?box(o):'';
      const st=o.stack.filter(isShut),w=st.reduce((s,x)=>s+x.xs.length+10,0);
      return st.length?`<div class="mm-stack" style="flex-grow:${w}">${st.map(box).join('')}</div>`:''}).join('');
    return open.map(o=>`<div class="mm-row">${box(o)}</div>`).join('')+(cells?`<div class="mm-row">${cells}</div>`:'');
  }).join('')+(none.length?`<p class="label">No companies yet in ${none.map(o=>esc(o.c)).join(', ')}. <a href="#submit">Suggest one</a>.</p>`:'');
  const allOpen=filled.every(o=>mmOpen.has(o.c)),all=$('#mm-all');
  all.textContent=allOpen?'Hide all names':'Show all names';all.setAttribute('aria-pressed',allOpen);
  $('#mm-count').textContent=on.size===D.length?`${D.length} companies across ${filled.length} categories`:`${on.size} of ${D.length} companies match the filters`;
}
$('#mm').addEventListener('click',e=>{const h=e.target.closest('.mm-h');if(!h)return;
  const c=h.dataset.mm;mmOpen.has(c)?mmOpen.delete(c):mmOpen.add(c);mapFig();
  const el=$(`#mm .mm-h[data-mm="${CSS.escape(c)}"]`);el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})});
$('#mm-all').onclick=()=>{const open=$('#mm-all').getAttribute('aria-pressed')==='true';mmOpen.clear();if(!open)CATS.forEach(([c])=>mmOpen.add(c));mapFig()};
let mmW=0;new ResizeObserver(()=>{const w=$('#mm').clientWidth;if(w!==mmW){mmW=w;if(D.length)mapFig()}}).observe($('#mm'));
$('#mm-png').onclick=async()=>{
  const btn=$('#mm-png');btn.disabled=true;btn.textContent='Preparing…';
  try{
    if(!window.htmlToImage)await new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js';sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)});
    const bg=getComputedStyle(document.body).backgroundColor;
    const url=await htmlToImage.toPng($('#mm'),{pixelRatio:2,backgroundColor:bg,style:{padding:'24px'}});
    const a=document.createElement('a');a.href=url;a.download=`contech-landscape-map-${new Date().toISOString().slice(0,10)}.png`;a.click();
  }catch(err){alert('Could not create the image in this browser. Try a screenshot instead.')}
  btn.disabled=false;btn.textContent='Download as image';
};

/* ---------- Fig. 5 funding dot plot (pay-gap chart style) ----------
   Groups start collapsed: one strip of dots per group. Click a group to list its companies.
   The axis sits in its own strip that stays pinned under the top bar while the chart scrolls past. */
const fdOpen=new Set();let fdAll=false,fdAnim=false,fdPrev=null;
function fundingFig(){
  const host=$('#fd'),mode=$('#fd-plot').value,grp=$('#fd-group').value;
  const stg=x=>x.fu.round?.stage||x.fu.stage; // colour and stage follow the latest funding round, not a later acquisition
  const val=x=>mode==='total'?x.fu.total:mode==='usd'?x.fu.round?.usd:(x.fu.round?.date?+x.fu.round.date:null);
  const all=D.filter(x=>val(x)!=null);
  const missing=D.length-all.length;
  const sel=$('#fd-round'),round=sel.value;
  sel.innerHTML='<option value="">All rounds</option>'+STAGES.filter(st=>st===round||all.some(x=>stg(x)===st)).map(st=>`<option>${esc(st)}</option>`).join('');
  sel.value=round;
  const rows=round?all.filter(x=>stg(x)===round):all;
  const key=x=>grp==='cat'?firstCat(x):grp==='stage'?stg(x):region(x);
  const order=grp==='cat'?CATS.map(c=>c[0]):grp==='stage'?STAGES:REGIONS;
  const groups=order.map(g=>({g,xs:rows.filter(x=>key(x)===g).sort((a,b)=>val(b)-val(a))})).filter(o=>o.xs.length);
  const isOpen=g=>fdAll||fdOpen.has(grp+'|'+g);
  // animation: only when a group was opened or closed, and the person has not asked for reduced motion
  const animate=fdAnim&&!!fdPrev&&!matchMedia('(prefers-reduced-motion: reduce)').matches;fdAnim=false;
  const fade=animate?' fd-fade':'',pos=new Map(),gpos=new Map();let gi=0;
  const W=Math.max(320,host.clientWidth),narrow=W<760,L=narrow?118:250,R=narrow?16:30,rh=21,gh=30,ch=34,AH=46;
  const H=groups.reduce((s,o)=>s+(isOpen(o.g)?gh+o.xs.length*rh:ch),0)+44;
  const used=STAGES.filter(st=>rows.some(x=>stg(x)===st));
  $('#fd-key').innerHTML=used.map(st=>`<span><i style="background:${STAGE_COLOR[st]}"></i>${esc(st)}</span>`).join('');
  $('#fd-cap').textContent=mode==='usd'?'Each company\'s latest disclosed round, by size.':mode==='date'?'When each company\'s latest round closed.':'Total raised to date, per company.';
  $('#fd-note').textContent=`${missing} companies have no ${mode==='date'?'dated round':'disclosed amount'} and are not shown.${mode==='total'?' Totals add up every disclosed round; where some rounds have no amount, the total is a floor.':''}`;
  const anyOpen=groups.some(o=>isOpen(o.g)),tg=$('#fd-toggle');tg.textContent=anyOpen?'Collapse all':'Expand all';tg.setAttribute('aria-pressed',anyOpen);
  if(!rows.length){host.innerHTML=`<p class="label">No ${esc(round)} companies have a ${mode==='date'?'date':'disclosed amount'}.</p>`;return}
  const vs=rows.map(val),lo=Math.min(...vs),hi=Math.max(...vs);
  let sx,ticks,tl;
  if(mode!=='date'){const a=Math.log10(lo*.8),b=Math.log10(hi*1.15);sx=v=>L+(Math.log10(v)-a)/(b-a)*(W-L-R);
    ticks=[2.5e5,5e5,1e6,2e6,5e6,1e7,2e7,5e7,1e8,2e8,5e8,1e9].filter(t=>t>=lo*.8&&t<=hi*1.15);if(narrow)ticks=ticks.filter(t=>[1e6,1e7,1e8].includes(t));tl=fmtUSD}
  else{const a=new Date(new Date(lo).getFullYear(),0,1),b=new Date(new Date(hi).getFullYear()+1,0,1);sx=v=>L+(v-a)/(b-a)*(W-L-R);
    ticks=[];for(let y=a.getFullYear();y<=b.getFullYear();y++)ticks.push(+new Date(y,0,1));tl=v=>new Date(v).getFullYear()}
  const xl=mode==='total'?'Total raised to date, USD, log scale →':mode==='usd'?'Latest round size, USD, log scale →':'Year of latest round →';
  // pinned axis strip
  let ax=NS(W,AH,'fd fd-ax','Funding axis');
  ax+=`<text x="${L}" y="14">${xl}</text><text x="${L-10}" y="14" text-anchor="end">${grp==='cat'?'Category':grp==='stage'?'Funding stage':'Region'} ↓</text>`;
  ticks.forEach(t=>{const x=sx(t);ax+=`<text x="${x}" y="34" text-anchor="middle">${tl(t)}</text><line class="grid" x1="${x}" x2="${x}" y1="38" y2="${AH}"/>`});
  ax+=`<line class="sep" x1="0" x2="${W}" y1="${AH-.5}" y2="${AH-.5}" style="stroke-dasharray:none;stroke:var(--rule)"/></svg>`;
  // body
  let s=NS(W,H,'fd','Funding dot plot');
  ticks.forEach(t=>{const x=sx(t);s+=`<line class="grid" x1="${x}" x2="${x}" y1="0" y2="${H-30}"/><text x="${x}" y="${H-14}" text-anchor="middle">${tl(t)}</text>`});
  s+=`<text x="${L}" y="${H}">${xl}</text>`;
  const dot=(x,cx,cy,r,cls='')=>{const on=matchAll(x);pos.set(slug(x.company),[cx,cy,gi++]);return `<g class="pt${on?'':' off'}${cls}" tabindex="0" role="button" data-co="${slug(x.company)}" data-tip="${esc(tipFor(x))}" aria-label="${esc(x.company)}: ${esc(stg(x))}, ${mode==='date'?fmtMon(new Date(val(x))):fmtUSD(val(x))}">${cls?'':`<line class="stem${fade}" x1="${L}" x2="${cx}" y1="${cy}" y2="${cy}"/>`}<circle cx="${cx}" cy="${cy}" r="${r}" fill="${STAGE_COLOR[stg(x)]}"/></g>`};
  let y=0;
  groups.forEach(o=>{const open=isOpen(o.g),nm=esc(narrow&&grp==='cat'?shortCat(o.g):o.g),n=o.xs.length;
    const med=[...o.xs].map(val).sort((a,b)=>a-b)[n>>1];
    gi=0;gpos.set(o.g,y);
    s+=`<g class="gh" data-g="${esc(o.g)}"><line class="sep" x1="0" x2="${W}" y1="${y+2}" y2="${y+2}"/>`;
    if(open){
      s+=`<g class="grph" tabindex="0" role="button" aria-expanded="true" data-g="${esc(o.g)}"><rect x="0" y="${y+2}" width="${L-4}" height="${gh-2}" fill="transparent"/><text class="grp" x="${L-10}" y="${y+gh-8}" text-anchor="end">▾ ${nm} <tspan class="cnt">${n}</tspan></text></g></g>`;y+=gh;
      o.xs.forEach(x=>{const cy=y+rh/2;s+=`<text class="nm${fade}" x="${L-10}" y="${cy+4}" text-anchor="end">${esc(trunc(x.company,narrow?15:30))}</text>${dot(x,sx(val(x)),cy,6)}`;y+=rh});
    }else{const cy=y+ch/2+1;
      s+=`<g class="grph" tabindex="0" role="button" aria-expanded="false" data-g="${esc(o.g)}"><rect x="0" y="${y+2}" width="${L-4}" height="${ch-2}" fill="transparent"/><text class="grp" x="${L-10}" y="${cy+4}" text-anchor="end">▸ ${nm} <tspan class="cnt">${n}</tspan></text></g></g>`;
      s+=`<line class="stem${fade}" x1="${L}" x2="${W-R}" y1="${cy}" y2="${cy}"/><line class="med${fade}" x1="${sx(med)}" x2="${sx(med)}" y1="${cy-10}" y2="${cy+10}"/>`;
      o.xs.slice().reverse().forEach(x=>{s+=dot(x,sx(val(x)),cy,5,' strip')});
      y+=ch}
  });
  host.innerHTML=`<div class="fd-axis">${ax}</div>${s}</svg><p class="label fd-hint">Click a group name to ${anyOpen?'open or close it':'list its companies'}. The short vertical tick on a closed row marks the median.</p>`;
  if(animate)fdPlay(host,pos,gpos);
  fdPrev={pos,gpos};
}
/* slide every dot and group header from where it was to where it now is */
function fdPlay(host,pos,gpos){
  const els=[];
  host.querySelectorAll('g.pt').forEach(el=>{const k=el.dataset.co,n=pos.get(k),o=fdPrev.pos.get(k);
    if(!n)return;
    if(o){const dx=o[0]-n[0],dy=o[1]-n[1];if(!dx&&!dy)return;el.style.transform=`translate(${dx}px,${dy}px)`}
    else el.style.opacity='0';
    els.push([el,Math.min(n[2]*6,180)])});
  host.querySelectorAll('g.gh').forEach(el=>{const o=fdPrev.gpos.get(el.dataset.g),n=gpos.get(el.dataset.g);
    if(o==null||o===n)return;el.style.transform=`translateY(${o-n}px)`;els.push([el,0])});
  if(!els.length)return;
  host.getBoundingClientRect(); // forces layout, which locks in the starting positions
  els.forEach(([el,d])=>{el.style.transitionDelay=d+'ms';el.classList.add('fd-move');el.style.transform='';el.style.opacity=''});
  setTimeout(()=>els.forEach(([el])=>{el.classList.remove('fd-move');el.style.transitionDelay=''}),900);
}
function fdToggleGroup(g){const k=$('#fd-group').value+'|'+g;if(fdAll){fdAll=false;$$fdGroups().forEach(x=>fdOpen.add($('#fd-group').value+'|'+x))}
  fdOpen.has(k)?fdOpen.delete(k):fdOpen.add(k);fdAnim=true;fundingFig()}
const $$fdGroups=()=>[...document.querySelectorAll('#fd .grph')].map(e=>e.dataset.g);
$('#fd').addEventListener('click',e=>{const h=e.target.closest('.grph');if(h)fdToggleGroup(h.dataset.g)});
$('#fd').addEventListener('keydown',e=>{const h=e.target.closest('.grph');if(h&&(e.key==='Enter'||e.key===' ')){e.preventDefault();fdToggleGroup(h.dataset.g);document.querySelector(`#fd .grph[data-g="${CSS.escape(h.dataset.g)}"]`)?.focus()}});
$('#fd-toggle').onclick=()=>{const open=$('#fd-toggle').getAttribute('aria-pressed')==='true';fdOpen.clear();fdAll=!open;fdAnim=true;fundingFig()};
$('#fd-plot').onchange=fundingFig;$('#fd-round').onchange=fundingFig;$('#fd-group').onchange=fundingFig;

/* ---------- Fig. 6 funding stairs (high-jump style) ---------- */
function stairsFig(){
  const host=$('#stairs-fig'),ST=['Pre-seed','Seed','Series A','Series B','Series C+'];
  // latest: one pole per company; all: one pole per disclosed round, so a company can stand on several steps
  const every=$('#st-mode').value==='all',ok=e=>e&&e.usd&&ST.includes(e.stage);
  const xs=D.flatMap(x=>every&&x.fu.events.length?x.fu.events.filter(ok).map(e=>({x,e})):(ok(x.fu.round)?[{x,e:x.fu.round}]:[]));
  const st=ST.map(g=>({g,xs:xs.filter(o=>o.e.stage===g).sort((a,b)=>a.e.usd-b.e.usd)})).filter(o=>o.xs.length);
  const top=30,plotH=300,y0=top+plotH,nameH=120,H=y0+nameH+22,gapS=1.4,slots=xs.length+gapS*(st.length-1);
  const PAD=58,W=Math.max(760,host.clientWidth-PAD,slots*12+70),sw=(W-70)/slots; // at least 12px a pole so names don't collide
  const lo=Math.min(...xs.map(o=>o.e.usd))*.7,hi=Math.max(...xs.map(o=>o.e.usd))*1.2,a=Math.log10(lo),b=Math.log10(hi);
  const sy=v=>y0-(Math.log10(v)-a)/(b-a)*plotH;
  let s=NS(W+PAD,H,'st','Funding stairs');
  const TK=[1e5,2e5,5e5,1e6,2e6,5e6,1e7,2e7,5e7,1e8].filter(t=>t>lo&&t<hi);
  TK.forEach(t=>{s+=`<text x="${PAD-8}" y="${sy(t)+3}" text-anchor="end">${fmtUSD(t)}</text>`});
  s+=`<text x="${PAD-8}" y="${top-14}" text-anchor="end">USD, log</text><g transform="translate(${PAD},0)">`;
  TK.forEach(t=>{s+=`<line class="grid" x1="0" x2="${W-60}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${W-54}" y="${sy(t)+3}">${fmtUSD(t)}</text>`});
  let i=0;
  st.forEach((o,k)=>{
    const x0=i*sw,x1=(i+o.xs.length)*sw,vals=o.xs.map(p=>p.e.usd),med=vals.length%2?vals[(vals.length-1)/2]:(vals[vals.length/2-1]+vals[vals.length/2])/2;
    s+=`<rect class="step" x="${x0}" y="${sy(med)}" width="${x1-x0}" height="${y0-sy(med)}"/>
      <text class="stg" x="${x0+4}" y="${sy(med)-22}">${esc(o.g)}</text><text x="${x0+4}" y="${sy(med)-8}">median ${fmtUSD(med)} · ${o.xs.length}</text>`;
    o.xs.forEach(({x,e})=>{const cx=i*sw+sw/2,cy=sy(e.usd),on=matchAll(x);
      s+=`<g class="pole-g${on?'':' off'}" tabindex="0" role="button" data-co="${slug(x.company)}" data-tip="${esc(`<b>${esc(x.company)}</b>${esc(e.raw||o.g)}${e.usd?' · ≈ '+fmtUSD(e.usd):''}<br>${esc(x.hq||'')}`)}" aria-label="${esc(x.company)}: ${esc(o.g)}, ${fmtUSD(e.usd)}${e.date?', '+fmtMon(e.date):''}">
        <rect x="${cx-sw/2}" y="${top}" width="${sw}" height="${H-top}" fill="transparent"/>
        <line class="pole" x1="${cx}" x2="${cx}" y1="${y0}" y2="${cy}"/><circle cx="${cx}" cy="${cy}" r="4"/>
        <text class="nm" text-anchor="end" transform="translate(${cx+3.5},${y0+8}) rotate(-90)">${esc(x.company.length>17?x.company.slice(0,16)+'…':x.company)}</text></g>`;i++});
    i+=gapS;
  });
  s+=`<line x1="0" x2="${W-60}" y1="${y0}" y2="${y0}" stroke="var(--ink)" stroke-width="1.5"/><text x="${W-54}" y="${top-14}">USD, log</text><text x="0" y="${H-4}">Funding stage, then companies from smaller to larger round →</text>`;
  host.innerHTML=s+'</g></svg>';
  stairsNav();
  $('#st-cap').textContent=every?'Every disclosed round, by stage.':'Latest disclosed round size, by stage.';
  const cos=new Set(xs.map(o=>o.x.company)).size;$('#st-note').textContent=`${every?`${xs.length} rounds from ${cos} companies`:`${cos} companies`}. ${D.length-cos} companies have no disclosed amount for a standard round and are left out.`;
}

$('#st-mode').onchange=stairsFig;
const stWrap=$('#st-wrap'),stBtns=[...document.querySelectorAll('#st-nav button')];
function stairsNav(){
  const max=stWrap.scrollWidth-stWrap.clientWidth;
  $('#st-nav').hidden=max<2;
  stBtns.forEach(b=>b.disabled=+b.dataset.d<0?stWrap.scrollLeft<2:stWrap.scrollLeft>max-2);
}
stBtns.forEach(b=>b.onclick=()=>stWrap.scrollBy({left:+b.dataset.d*stWrap.clientWidth*.75,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
stWrap.addEventListener('scroll',stairsNav,{passive:true});

/* ---------- Fig. 8 who raised when (alert-chart style) ---------- */
const tlOn=new Set(),tlOpen=new Set();let tlInit=false;
function timelineFig(){
  // every dated round or deal; a company can appear in several years
  const evs=D.flatMap(x=>x.fu.events.length?x.fu.events.filter(e=>e.date).map(e=>({x,e,k:slug(x.company)+'-'+e.i})):(x.fu.date?[{x,e:x.fu,k:slug(x.company)}]:[]));
  const host=$('#tl'),xs=evs;
  const cats=CATS.map(c=>c[0]).filter(c=>xs.some(o=>mainCat(o.x)===c));
  if(!tlInit){cats.forEach(c=>tlOn.add(c));tlInit=true}
  $('#tl-tags').innerHTML=`<button type="button" class="all" data-a="all">All</button><button type="button" class="all" data-a="none">None</button>`+
    cats.map(c=>`<button type="button" style="--c:${catColor(c)}" aria-pressed="${tlOn.has(c)}" data-c="${esc(c)}">${esc(shortCat(c))}</button>`).join('');
  $('#tl-tags').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.a==='all')cats.forEach(c=>tlOn.add(c));else if(b.dataset.a==='none')tlOn.clear();else tlOn.has(b.dataset.c)?tlOn.delete(b.dataset.c):tlOn.add(b.dataset.c);timelineFig()});
  const regs=REGIONS.filter(r=>xs.some(o=>region(o.x)===r));
  const years=[...new Set(xs.map(o=>o.e.date.getFullYear()))].sort((a,b)=>a-b);
  const W=Math.max(640,host.clientWidth),L=96,top=50,cw=(W-L)/regs.length,gap=9,perLine=Math.max(4,Math.floor((cw-16)/gap));
  const order=(p,q)=>{const a=p.x,b=q.x;return CATS.findIndex(k=>k[0]===mainCat(a))-CATS.findIndex(k=>k[0]===mainCat(b))||a.company.localeCompare(b.company)||p.e.date-q.e.date};
  let body='',y=top;
  // one row of dots, split into region columns
  const row=list=>{
    const cells=regs.map(r=>list.filter(o=>region(o.x)===r).sort(order));
    cells.forEach((cs,j)=>{const cx0=L+j*cw+cw/2;
      cs.forEach(({x,e,k},i)=>{const line=Math.floor(i/perLine),inLine=Math.min(perLine,cs.length-line*perLine),pos=i%perLine;
        const cx=cx0+(pos-(inLine-1)/2)*gap,cy=y+11+line*gap,c=mainCat(x),on=tlOn.has(c)&&matchAll(x);
        const mark=e.deal?`<path d="M${cx},${cy-4.8}L${cx+4.8},${cy}L${cx},${cy+4.8}L${cx-4.8},${cy}Z" fill="${catColor(c)}"/>`:`<circle cx="${cx}" cy="${cy}" r="3.6" fill="${catColor(c)}"/>`;
        body+=`<g class="dotg${on?'':' off'}" tabindex="${on?0:-1}" role="button" data-co="${slug(x.company)}" data-k="${esc(k)}" data-x="${cx}" data-y="${cy}" data-tip="${esc(`<b>${esc(x.company)}</b>${esc(c)}<br>${esc(e.raw)}${e.usd&&e.currency&&e.currency!=='USD'?' (≈ '+fmtUSD(e.usd)+')':''} · ${esc(x.hq||'')}`)}" aria-label="${esc(x.company)}, ${esc(e.raw)}">${mark}</g>`})});
    y+=Math.max(22,Math.max(...cells.map(c=>Math.ceil(c.length/perLine)))*gap+14);
  };
  years.forEach(yr=>{
    const list=xs.filter(o=>o.e.date.getFullYear()===yr),open=tlOpen.has(yr);
    body+=`<line class="axis" x1="0" x2="${W}" y1="${y}" y2="${y}"/><g class="yr" tabindex="0" role="button" aria-expanded="${open}" data-y="${yr}" aria-label="${yr}: ${list.length} rounds and deals"><rect x="0" y="${y+1}" width="${L-6}" height="20"/><text x="4" y="${y+15}">${open?'▾':'▸'} ${yr}</text></g>`;
    if(!open){row(list);return}
    y+=22;
    [...new Set(list.map(o=>o.e.month??12))].sort((a,b)=>a-b).forEach(m=>{
      body+=`<line class="rule" x1="${L-10}" x2="${W}" y1="${y}" y2="${y}"/><text x="${L-14}" y="${y+14}" text-anchor="end">${m===12?'No month':new Date(2000,m,1).toLocaleDateString('en-GB',{month:'short'})}</text>`;
      row(list.filter(o=>(o.e.month??12)===m));
    });
  });
  const H=y+8;
  let s=NS(W,H,'tl','Funding rounds and deals by year and region');
  regs.forEach((r,j)=>{s+=`<text class="col" x="${L+j*cw+cw/2}" y="32" text-anchor="middle">${esc(r)}</text>`});
  s+=`<text x="${L}" y="12">Headquarters region (one dot per round or deal) →</text><text x="4" y="32">Year ↓</text>`;
  host.innerHTML=s+body+'</svg>';
  host.querySelectorAll('.yr').forEach(g=>{const go=()=>tlToggle(+g.dataset.y);
    g.onclick=go;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
  $('#tl-note').textContent=`Colour shows each company's main category (the earliest in lifecycle order). A company appears once for each dated round or deal. Only months with entries are shown. ${D.filter(x=>!xs.some(o=>o.x===x)).length} companies with no dated event are left out.`;
}
/* open or close a year, then glide every dot from where it was to where it now is */
function tlToggle(yr){
  const host=$('#tl'),spots=()=>new Map([...host.querySelectorAll('.dotg')].map(g=>[g.dataset.k,g]));
  const before=new Map([...spots()].map(([k,g])=>[k,[+g.dataset.x,+g.dataset.y]])),h0=host.offsetHeight;
  tlOpen.has(yr)?tlOpen.delete(yr):tlOpen.add(yr);
  timelineFig();
  host.querySelector(`.yr[data-y="${yr}"]`).focus({preventScroll:true});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const t={duration:700,easing:'cubic-bezier(.4,0,.2,1)'};
  spots().forEach((g,k)=>{const p=before.get(k);if(!p)return;const dx=p[0]-g.dataset.x,dy=p[1]-g.dataset.y;
    if(dx||dy)g.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}],t)});
  host.animate([{height:h0+'px'},{height:host.offsetHeight+'px'}],t);
}

/* ---------- Fig. 8 geography & customers + downloads ---------- */
let custAll=false,ctyAll=false;
function geoFig(){
  const F=D.filter(matchAll);
  const cnt=(arr)=>{const m=new Map();arr.forEach(v=>v&&m.set(v,(m.get(v)||0)+1));return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
  // each list ignores its own filter, so more bars can be added to the selection
  const cs=cnt(D.filter(x=>matches(x,['country'])).map(country)),us=cnt(D.filter(x=>matches(x,['cust'])).flatMap(x=>x.customer||[]));
  const bars=(list,sel,kind)=>{const mx=Math.max(1,...list.map(d=>d[1]));return list.map(([k,v])=>`<button type="button" class="hbar${sel.includes(k)?' sel':''}" data-kind="${kind}" data-v="${esc(k)}" aria-pressed="${sel.includes(k)}"><span>${esc(k)}</span><span class="t"><i style="width:${Math.round(v/mx*100)}%;max-width:calc(100% - 30px)"></i>${v}</span></button>`).join('')||'<p class="label">No companies match.</p>'};
  const more=(id,all,n)=>n>10?`<button type="button" class="clear label" id="${id}" style="margin-top:8px;align-self:flex-start">${all?'Show top 10':'Show all '+n}</button>`:'';
  $('#geo-c').innerHTML=bars(ctyAll?cs:cs.slice(0,10),S.country,'country')+more('c-more',ctyAll,cs.length);
  $('#geo-u').innerHTML=bars(custAll?us:us.slice(0,10),S.cust,'cust')+more('u-more',custAll,us.length);
  $('#u-more')&&($('#u-more').onclick=()=>{custAll=!custAll;geoFig()});
  $('#c-more')&&($('#c-more').onclick=()=>{ctyAll=!ctyAll;geoFig()});
  document.querySelectorAll('#geo .hbar').forEach(b=>b.onclick=()=>{toggle(b.dataset.kind,b.dataset.v);update()});
  $('#dl-count').textContent=F.length===D.length?`All ${D.length} companies`:`${F.length} filtered companies`;
}
const COLS=['company','description','category','subcategory','technology_type','customer','phases','funding','total_raised_usd','hq','website','linkedin','date_added'];
const JCOLS=[...COLS.slice(0,9),'funding_events',...COLS.slice(9)];
const EV_COLS=['date','type','round','amount','currency','amount_usd','investors','acquirer','note','source'];
function dl(name,type,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
const stamp=()=>`contech-landscape-${new Date().toISOString().slice(0,10)}${D.filter(matchAll).length===D.length?'':'-filtered'}`;
const q=v=>{v=Array.isArray(v)?v.join('; '):String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
$('#dl-csv').onclick=()=>dl(stamp()+'.csv','text/csv',[COLS.join(','),...D.filter(matchAll).map(x=>COLS.map(c=>q(x[c])).join(','))].join('\n')+'\n');
$('#dl-events').onclick=()=>dl(stamp()+'-funding-events.csv','text/csv',[['company',...EV_COLS].join(','),...D.filter(matchAll).flatMap(x=>(x.funding_events||[]).map(e=>[q(x.company),...EV_COLS.map(c=>q(e[c]))].join(',')))].join('\n')+'\n');
$('#dl-json').onclick=()=>dl(stamp()+'.json','application/json',JSON.stringify(D.filter(matchAll).map(x=>Object.fromEntries(JCOLS.map(c=>[c,x[c]]))),null,2));

/* ---------- wiring ---------- */
function all(){mapFig();fundingFig();stairsFig();timelineFig();geoFig()}
window.vizInit=function(){if(ready||!D.length)return;ready=true;
  D.forEach(x=>{x.fu=fundingOf(x);byCo.set(slug(x.company),x)});
  all();if(S.company)openDrawer(S.company,false);};
window.vizUpdate=function(){if(ready){mapFig();fundingFig();stairsFig();timelineFig();geoFig()}};
window.vizResize=function(){if(ready){fundingFig();stairsFig();timelineFig()}};
window.parseFunding=parseFunding;window.fundingOf=fundingOf;
/* used by the directory table, which can render before vizInit */
window.totalLabel=x=>x.total_raised_usd?`${(x.funding_events||[]).some(e=>RAISED(e)&&e.amount_usd==null)?'at least ':''}${fmtUSD(x.total_raised_usd)}`:'';
if(typeof D!=='undefined'&&D.length)window.vizInit();
})();

/* ---------- caption notes: click or Enter/Space unfolds the longer note under the figure; one at a time; Escape closes ---------- */
(function(){
  const tipOf=b=>document.getElementById(b.getAttribute('aria-controls'));
  const set=(b,open)=>{b.setAttribute('aria-expanded',open);tipOf(b).classList.toggle('open',open)};
  const closeAll=except=>document.querySelectorAll('.info[aria-expanded="true"]').forEach(b=>{if(b!==except)set(b,false)});
  document.addEventListener('click',e=>{const b=e.target.closest('.info');
    if(b){closeAll(b);set(b,b.getAttribute('aria-expanded')!=='true')}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const o=document.querySelector('.info[aria-expanded="true"]');if(o){set(o,false);o.focus()}}});
})();
