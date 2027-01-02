/* ConTech Landscape year-end report.
   Everything is computed in the browser from ../companies.json, so the report follows the weekly data.
   Sections (Notion tickets YE26-xx): A1 funding by category, A2 top receivers, A3/B7 investors (waiting on
   backfill), A4 totals, A5 deep dives, A6 crowding, A7 growth, B1 capital vs crowding, B2 stage mix,
   B3 median round, B4 acquirers, B5 time between rounds, B6 geography, B8 technology split, B9 undisclosed,
   B10 customers, B11 mega-rounds, B12 methods, B13 robotics, PDF export. */
(function(){
'use strict';
const $=s=>document.querySelector(s),root=document.documentElement;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- settings ---------- */
const YEARS=[2026,2025,2024];                 // one tab per year
const TREND_YEARS=[2021,2022,2023,2024,2025,2026];
const DENSE_FROM=2024;                        // earlier years are context, not trend
const OUTLIER=250e6;                          // "Rounds of $250M+" switch
const POSTED='2026-12-28';                    // release day, shown in the note under the report title
const MIN_ROUNDS=3;                           // A7: a category needs this many rounds in either year

const CATS=[
 ['Real Estate Development & Investment','Development'],['Design & Engineering','Design & Eng.'],
 ['Preconstruction & Estimating','Precon & Est.'],['Bidding & Procurement','Bidding'],
 ['Project Management & Controls','Project Mgmt'],['Field Operations & Jobsite','Field Ops'],
 ['Offsite & Industrialized Construction','Offsite'],['Supply Chain & Materials Commerce','Supply Chain'],
 ['Construction Finance & Payments','Finance'],['Workforce & Safety','Workforce'],
 ['Sustainability & Compliance','Sustainability'],['Property & Asset Management','Property Mgmt'],
 ['Smart Buildings & Facilities','Smart Bldgs'],['Data AI & Integration Platforms','Data & AI']];
const SUBS={
 'Design & Engineering':['BIM authoring','Model coordination & clash','Generative & automated design','Engineering analysis','Permitting & code review'],
 'Preconstruction & Estimating':['Site selection & feasibility','Conceptual estimating','Quantity takeoff','Detailed estimating','5D / model-based estimating','Cost data & benchmarking','Preconstruction platform'],
 'Bidding & Procurement':['Bid & tender management','Subcontractor prequalification','Procurement & quoting','Proposal generation'],
 'Project Management & Controls':['Project management suite','Cost management & controls','Change order management','Scheduling & planning','Risk & forecasting','Documents RFIs & submittals'],
 'Field Operations & Jobsite':['Reality capture & progress','Inspections & QA/QC','Daily logs & field reporting','Equipment & fleet','Construction robotics software'],
 'Construction Finance & Payments':['Payments & pay apps','Lending & draws','Construction accounting & ERP','Insurance & surety'],
 'Offsite & Industrialized Construction':['Prefab & modular'],
 'Supply Chain & Materials Commerce':['Materials marketplace','Logistics & delivery'],
 'Property & Asset Management':['Facility & maintenance','Property management','Digital twin'],
 'Real Estate Development & Investment':['Development & underwriting'],
 'Smart Buildings & Facilities':['Building systems & IoT'],
 'Sustainability & Compliance':['Energy & carbon','Embodied carbon & LCA','Regulatory & compliance'],
 'Workforce & Safety':['Safety & EHS','Workforce & labor','Training'],
 'Data AI & Integration Platforms':['AI agents & copilots','Data integration & APIs','Analytics & BI']};
const CUST_GROUPS={
 'Owners':['Owner / Developer',"Owner's Rep / PM",'Investor / Lender','Public Agency','Facility / Property Manager'],
 'Design':['Architect','Structural Engineer','MEP Engineer','Civil Engineer','Interior Designer'],
 'Builders':['General Contractor','Construction Manager','Design-Builder','Homebuilder','Remodeler'],
 'Trades':['Trade - Electrical','Trade - Mechanical / HVAC','Trade - Plumbing','Trade - Fire Protection','Trade - Concrete','Trade - Steel','Trade - Drywall / Interiors','Trade - Roofing','Trade - Glazing','Trade - Sitework / Civil','Trade - Painting / Finishes','Trade - Other'],
 'Suppliers':['Supplier / Manufacturer','Distributor','Equipment Rental'],
 'Consumers':['Homeowner']};
/* display-only merge of buyer names that differ in the data; fix the source in Notion */
const ACQ_ALIAS={'Nemetschek':'Nemetschek Group','Nemetschek SE':'Nemetschek Group'};
const COUNTRY_ALIAS={USA:'United States',US:'United States',UK:'United Kingdom'};
/* Funding rounds are everything except deals and debt, matching total_raised_usd in the README. */
const NOT_ROUND=new Set(['Acquisition','IPO / listing','PE / majority investment','Debt']);
const STAGES=[
 {k:'Pre-seed',types:['Pre-seed','Angel','Convertible / SAFE','Grant'],c:'var(--c14)'},
 {k:'Seed',types:['Seed'],c:'var(--c1)'},
 {k:'Series A',types:['Series A'],c:'var(--c7)'},
 {k:'Series B',types:['Series B'],c:'var(--c2)'},
 {k:'Series C+ / growth',types:['Series C','Series D+','Growth'],c:'var(--c5)'},
 {k:'Unlabelled venture',types:['Venture','Strategic'],c:'var(--c4)'}];
/* B8, B13: technology type, one group per company, set in Notion (technology_type). Robotics wins when a company is both.
   A company with no type yet falls back to the broad AI rule: in the AI subcategory, or describes itself with AI terms. */
const ROBO='Robotics / Physical AI';
const TECH=[{k:'AI',c:'var(--c10)'},{k:ROBO,c:'var(--c2)'},{k:'Non-AI',c:'var(--rule)'}];
const AI_RE=/\b(AI|A\.I\.|LLMs?|GenAI)\b|artificial intelligence|machine learning|computer vision|generative|neural/i;

/* ---------- state ---------- */
const S={year:YEARS[0],rule:'main',out:false,key:false};
// "Key points" view: only these figures, each cut down to its takeaway and one visual; captions stay only where the chart can't be read without them
const KEY_YEAR=['y-a4','y-a1','y-a7','y-a2','y-a3','y-b4','y-b8','y-a5'],KEY_TRENDS=['t-a4','t-b2','t-b8','t-b1'];
function keepOnly(body,ids){if(!S.key)return;
  document.querySelectorAll(body+' .fig').forEach(f=>{if(!ids.includes(f.id))f.remove()});
  document.querySelectorAll(body+' > .two').forEach(t=>{if(!t.children.length)t.remove()})}
let a1mode='usd';
function readURL(){const p=new URLSearchParams(location.search);
  const y=+p.get('year');if(YEARS.includes(y))S.year=y;
  if(p.get('rule')==='each')S.rule='each';if(p.get('out')==='1')S.out=true;S.key=p.get('view')==='key'}
function writeURL(){const p=new URLSearchParams();p.set('year',S.year);if(S.rule!=='main')p.set('rule',S.rule);if(S.out)p.set('out','1');if(S.key)p.set('view','key');
  history.replaceState(null,'','?'+p+location.hash)}

/* ---------- data ---------- */
let D=[],EV=[],ASOF='';
function prep(d){
  D=d;EV=[];
  for(const x of D)for(const e of x.funding_events||[]){
    const y=e.date?+e.date.slice(0,4):null;
    EV.push({x,co:x.company,date:e.date||'',y,type:e.type||'',round:e.round||e.type||'',usd:e.amount_usd||null,
      inv:e.investors||[],acq:ACQ_ALIAS[e.acquirer]||e.acquirer||'',src:e.source||''});
  }
  ASOF=D.reduce((m,x)=>(x.date_added||'')>m?x.date_added:m,'');
}
const isRound=e=>!NOT_ROUND.has(e.type);
const kept=e=>!(S.out&&e.usd>=OUTLIER);
const roundsIn=y=>EV.filter(e=>isRound(e)&&e.y===y&&kept(e));
const acqsIn=y=>EV.filter(e=>e.type==='Acquisition'&&e.y===y);
/* Multi-category rule: 'main' puts each company in its first-listed category only; 'each' counts it in every category. */
const catsOf=x=>S.rule==='main'?(x.category||[]).slice(0,1):(x.category||[]);
const inCat=(x,c)=>catsOf(x).includes(c);
const sum=(a,f=v=>v)=>a.reduce((s,v)=>s+(f(v)||0),0);
const median=a=>{if(!a.length)return null;const s=[...a].sort((p,q)=>p-q),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const catIdx=c=>CATS.findIndex(k=>k[0]===c);
const catColor=c=>{const i=catIdx(c);return i<0?'var(--ink-2)':`var(--c${i+1})`};
const short=c=>(CATS.find(k=>k[0]===c)||[c,c])[1];
const mainCat=x=>(x.category||[])[0]||'';
const country=x=>{const c=(x.hq||'').split(',').pop().trim();return COUNTRY_ALIAS[c]||c||'Unknown'};
// some companies list only a state or region ("California, United States"): that is not a city
const REGIONS=new Set('Alabama,California,Colorado,Florida,Iowa,Massachusetts,Missouri,New Jersey,North Dakota,Ohio,Texas,Utah,Virginia,Wisconsin,Wyoming,Ontario,Bavaria,Scotland'.split(','));
const city=x=>{const p=(x.hq||'').split(','),c=p[0].trim();return p.length>1&&!REGIONS.has(c)?c:''};
const groupsOf=x=>Object.keys(CUST_GROUPS).filter(g=>(x.customer||[]).some(c=>CUST_GROUPS[g].includes(c)));
const isAI=x=>(x.subcategory||[]).includes('AI agents & copilots')||AI_RE.test(x.description||'');
const techOf=x=>x.technology_type||(isAI(x)?'AI':'Non-AI');
const inTech=(list,k)=>list.filter(e=>techOf(e.x)===k);
const techParts=(list,f,fmt)=>TECH.map(t=>({k:t.k,c:t.c,v:sum(inTech(list,t.k),f),fmt}));
const stageOf=t=>STAGES.find(s=>s.types.includes(t))?.k||'Unlabelled venture';
const mi=d=>d&&d.length>=7?(+d.slice(0,4))*12+(+d.slice(5,7)-1):null;

/* category totals, rounds and companies all follow the multi-category rule */
function byCat(list){
  const m=new Map(CATS.map(([c])=>[c,{c,usd:0,n:0,undis:0,cos:new Set(),top:null}]));
  for(const e of list){
    for(const c of catsOf(e.x)){const o=m.get(c);if(!o)continue;
      o.usd+=(e.usd||0);o.n++;if(!e.usd)o.undis++;o.cos.add(e.co);
      if(e.usd&&(!o.top||e.usd>o.top.usd))o.top=e}}
  return m;
}
function byCompany(list){const m=new Map();for(const e of list){const o=m.get(e.co)||{x:e.x,usd:0,n:0,ev:[]};o.usd+=e.usd||0;o.n++;o.ev.push(e);m.set(e.co,o)}return m}

/* ---------- formatting ---------- */
const trim=s=>s.replace(/\.0+$/,'').replace(/(\.\d*[1-9])0+$/,'$1');
const fm=v=>{if(v==null||isNaN(v))return '–';const a=Math.abs(v),sg=v<0?'−':'';
  if(a>=1e9)return sg+'$'+trim((a/1e9).toFixed(2))+'B';if(a>=1e6)return sg+'$'+trim((a/1e6).toFixed(a>=1e8?0:1))+'M';
  if(a>=1e3)return sg+'$'+Math.round(a/1e3)+'K';return sg+'$'+Math.round(a)};
const nf=v=>Math.round(v).toLocaleString('en-US');
const pl=(n,w)=>`${nf(n)} ${w}${Math.round(n)===1?'':'s'}`;
const cos_=n=>`${nf(n)} ${Math.round(n)===1?'co':'cos'}`;
const pc=(a,b)=>!b?'–':a>0&&a/b<.005?'under 1%':Math.round(a/b*100)+'%';
function delta(a,b,unit=''){if(S.year-1<DENSE_FROM)return `<span class="d">${S.year-1} records too sparse to compare</span>`;if(!b)return '<span class="d">no prior year to compare</span>';const d=(a-b)/b*100;
  return `<span class="d ${d>=0?'up':'down'}">${d>=0?'▲ +':'▼ −'}${Math.abs(Math.round(d))}%${unit} vs ${S.year-1}</span>`}
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fd=d=>!d?'undated':d.length>=7?`${MON[+d.slice(5,7)-1]} ${d.slice(0,4)}`:d.slice(0,4);
const longDate=d=>{if(!d)return '';const t=new Date(d+'T00:00:00');return t.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})};
const co=n=>`<a href="../?co=${encodeURIComponent(n)}#directory">${esc(n)}</a>`;
const tipAttr=(t,...lines)=>` data-tip="${esc(`<b>${esc(t)}</b>`+lines.map(esc).join('<br>'))}"`;
const niceMax=v=>{if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));for(const m of [1,1.2,1.5,2,2.5,3,4,5,6,8,10])if(m*p>=v)return m*p;return 10*p};
const ruleWord=()=>S.rule==='main'?'Each company counts once, in its main category.':'Companies count in every category they serve, so the bars add up to more than the total.';
// visual keys under the charts
const key=(...k)=>`<span class="key">${k.map(x=>`<span>${x}</span>`).join('')}</span>`;
const RAMP=(a,b)=>`${a} <i class="ramp"></i> ${b}`,STAR='<sup class="st">*</sup>',FEW=`${STAR.replace(' class="st"','')} Few rounds on record`,PALE=()=>`<i class="pale"></i> Before ${DENSE_FROM}: few records`;
const outWord=()=>S.out?` Rounds of ${fm(OUTLIER)} or more are left out.`:'';

/* ---------- building blocks ---------- */
const fig=(id,title,read,body,cap='')=>`<div class="fig" id="${id}"><span class="tag"></span><h3 id="${id}-h">${esc(title)}</h3>${read?`<p class="read">${read}</p>`:''}${body}${cap?`<p class="cap">${cap}</p>`:''}</div>`;
const tiles=t=>`<div class="stats">${t.map(([v,k,d=''])=>`<div class="stat"><span class="v">${v}</span><span class="k">${k}</span>${d}</div>`).join('')}</div>`;
function bars(rows,max){max=max||Math.max(1e-9,...rows.map(r=>r.v));
  return `<div class="bars">${rows.map(r=>`<div class="bar"${r.tip||''}><span>${r.label}</span><span class="t"><i style="width:${Math.max(0,r.v/max*62).toFixed(2)}%;background:${r.color||'var(--ink)'}"></i>${r.text}</span></div>`).join('')}</div>`}
const legend=items=>`<div class="legend">${items.map(([k,c])=>`<span><i style="background:${c}"></i>${esc(k)}</span>`).join('')}</div>`;
function mixRows(rows){ // rows: {label, parts:[{k,v,c}], note, ctx}
  return `<div class="mix">${rows.map(r=>{const t=sum(r.parts,p=>p.v)||1;
    return `<div class="mrow${r.ctx?' ctx':''}"><span>${esc(r.label)}</span><span class="s">${r.parts.filter(p=>p.v>0).map(p=>`<i style="width:${p.v/t*100}%;background:${p.c}"${tipAttr(`${r.label} · ${p.k}`,`${pc(p.v,t)} (${p.fmt?p.fmt(p.v):nf(p.v)})`)}></i>`).join('')}</span><span>${r.note||''}</span></div>`}).join('')}</div>`}
function seg(name,opts,cur){return `<div class="seg toggle" data-seg="${name}">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${v===cur}">${esc(l)}</button>`).join('')}</div>`}

/* stacked columns: years on x, series stacked */
function stackCols(years,series,fmt,{ctx=y=>y<DENSE_FROM,H=300,W=760,L=58,R=10}={}){
  const T=22,B=28,iw=W-L-R,ih=H-T-B;
  const tot=years.map((_,i)=>sum(series,s=>s.vals[i])),max=niceMax(Math.max(...tot,1)),bw=iw/years.length*.6;
  let g='';for(let k=0;k<=4;k++){const y=T+ih-ih*k/4;g+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><text x="${L-8}" y="${y+4}" text-anchor="end">${fmt(max*k/4)}</text>`}
  years.forEach((yr,i)=>{const x=L+iw*(i+.5)/years.length-bw/2;let y=T+ih;
    g+=`<g class="${ctx(yr)?'ctx':''}">`;
    for(const s of series){const v=s.vals[i];if(!v)continue;const h=v/max*ih;y-=h;
      g+=`<rect x="${x}" y="${y}" width="${bw}" height="${h}" fill="${s.c}"${tipAttr(`${s.k} · ${yr}`,fmt(v))}/>`}
    g+=`<text class="v" x="${x+bw/2}" y="${y-6}" text-anchor="middle">${fmt(tot[i])}</text><text x="${x+bw/2}" y="${H-8}" text-anchor="middle">${yr}</text></g>`});
  g+=`<line class="ax" x1="${L}" x2="${W-R}" y1="${T+ih}" y2="${T+ih}"/>`;
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stacked columns by year">${g}</svg>`;
}

/* =========================================================
   THE YEAR TAB
   ========================================================= */
/* contents lists: one link per topic, each starting at the figure named here */
const YEAR_TOPICS=[['y-a1','Where the money went'],['y-a2','Largest raises'],['y-a3','Investors'],['y-b2','Round stages and sizes'],['y-b4','Acquisitions'],
  ['y-b6','Geography and customers'],['y-b8','AI and robotics'],['y-b9','Undisclosed rounds'],['y-a5','Top 3 categories in depth']];
const TREND_TOPICS=[['t-a4','Funding by year and category'],['t-b2','Round stages'],['t-b8','AI and robotics'],['t-b3','Round sizes'],['t-b1','Crowding and new companies'],
  ['t-a2','Top receivers and investors'],['t-b4','Who bought whom'],['t-b5','Time between rounds']];
function contents(body,topics,letter,title){
  const ids=[...document.querySelectorAll(body+' .fig')].map(f=>f.id),T=topics.map(([id,t])=>({id,t,i:ids.indexOf(id)})).filter(t=>t.i>=0);
  return `<nav class="contents noprint" aria-label="${title}"><h4>${title}</h4><ul>${T.map((t,n)=>{
    const a=t.i+1,b=n+1<T.length?T[n+1].i:ids.length;return `<li><a href="#${t.id}"><span>${b>a?`${letter}${a}–${letter}${b}`:`${letter}${a}`}</span>${t.t}</a></li>`}).join('')}</ul></nav>`;
}

const divRows=(rows,dmax,P,Y)=>rows.map(r=>{const p=(Math.abs(r.d)/dmax*100).toFixed(1);
  return `<div class="drow"${tipAttr(r.c,`${P}: ${fm(r.usd-r.d)} in ${r.n0} rounds`,`${Y}: ${fm(r.usd)} in ${r.n1} rounds`)}><span>${esc(short(r.c))}</span><span class="l">${r.d<0?`<i style="width:${p}%"></i>`:''}</span><span class="r">${r.d>0?`<i style="width:${p}%"></i>`:''}</span><b>${r.d>=0?'+':''}${fm(r.d)}${S.key?'':` · ${r.n0}→${r.n1}`}</b></div>`}).join('');

function renderYear(){
  const Y=S.year,P=Y-1,R=roundsIn(Y),RP=roundsIn(P),A=acqsIn(Y),AP=acqsIn(P);
  const usd=sum(R,e=>e.usd),usdP=sum(RP,e=>e.usd),dis=R.filter(e=>e.usd);
  const cos=new Set(R.map(e=>e.co)),deals=EV.filter(e=>e.y===Y&&(e.type==='IPO / listing'||e.type==='PE / majority investment'));
  const cur=Y===+ASOF.slice(0,4);
  let h='';

  /* A4 headline numbers */
  h+=fig('y-a4','Headline numbers',
    `${Y}${cur?' so far':''}: <b>${fm(usd)}</b> of disclosed funding across <b>${nf(R.length)}</b> rounds at <b>${nf(cos.size)}</b> companies, and <b>${nf(A.length)}</b> acquisition${A.length===1?'':'s'}.${outWord()}`,
    tiles([[fm(usd),'Disclosed funding',delta(usd,usdP)],[nf(R.length),'Funding rounds',delta(R.length,RP.length)],
      [fm(median(dis.map(e=>e.usd))),'Median disclosed round',`<span class="d">${nf(dis.length)} of ${nf(R.length)} rounds disclosed</span>`],
      [nf(cos.size),'Companies that raised',''],[nf(A.length),'Acquisitions',`<span class="d">${A.filter(e=>e.usd).length} with a public price · ${AP.length} in ${P}</span>`],
      [nf(deals.length),'Listings and buyouts','<span class="d">IPOs and majority stakes</span>']]),
    `Rounds leave out acquisitions, listings, buyouts and debt.${Y<DENSE_FROM+1?` We have few records before ${DENSE_FROM}, so growth looks bigger than it was.`:''}`);

  /* A1 where the money went */
  const C=[...byCat(R).values()].sort((a,b)=>b.usd-a.usd),top=C[0],shown=C.filter(c=>c.n),rest=S.key?shown.splice(5):[];
  const other=rest.length?[{label:'Other',v:sum(rest,c=>c.usd),color:'var(--rule)',text:`${fm(sum(rest,c=>c.usd))} · ${rest.length} categories`,tip:tipAttr('Other',rest.map(c=>short(c.c)).join(', '))}]:[];
  h+=fig('y-a1','Where the money went, by category',
    top&&top.usd?`<b>${esc(top.c)}</b> raised the most, ${fm(top.usd)} across ${top.n} rounds${top.top&&top.top.usd>top.usd*.5?`, more than half of it from ${esc(top.top.co)}'s ${fm(top.top.usd)} round`:''}.`:'',
    bars(shown.map(c=>({label:esc(short(c.c)),v:c.usd,color:catColor(c.c),text:`${fm(c.usd)} · ${pl(c.n,'round')}`,tip:tipAttr(c.c,`${fm(c.usd)} disclosed`,`${c.n} rounds at ${c.cos.size} companies`,`${c.undis} rounds undisclosed`)})).concat(other)),
    S.key&&S.rule==='main'?'':ruleWord());

  /* A7 growing and shrinking */
  const CP=byCat(RP),rows=C.filter(c=>c.n>=MIN_ROUNDS||CP.get(c.c).n>=MIN_ROUNDS).map(c=>({c:c.c,d:c.usd-CP.get(c.c).usd,n0:CP.get(c.c).n,n1:c.n,top:c.top,usd:c.usd})).sort((a,b)=>b.d-a.d);
  const dmax=Math.max(1,...rows.map(r=>Math.abs(r.d)));
  const g=rows[0],s=rows[rows.length-1];
  if(S.key&&P>=DENSE_FROM){const up=rows.filter(r=>r.d>0).slice(0,3),dn=rows.filter(r=>r.d<0).slice(-3);
    h+=fig('y-a7',`Biggest changes from ${P}`,
      up.length&&dn.length?`<b>${esc(short(g.c))}</b> grew most and <b>${esc(short(s.c))}</b> fell most.`:'',
      `<div class="div">${divRows([...up,...dn],dmax,P,Y)}</div>`)}
  if(!S.key)h+=fig('y-a7',`Fastest growing and shrinking categories, ${Y} vs ${P}`,
    rows.length?`<b>${esc(short(g.c))}</b> grew most (${g.d>=0?'+':''}${fm(g.d)}, ${g.n0} → ${g.n1} rounds)${g.top&&g.top.usd>g.usd*.5?`, mostly from one round: ${esc(g.top.co)}, ${fm(g.top.usd)}`:''}. <b>${esc(short(s.c))}</b> fell most (${fm(s.d)}, ${s.n0} → ${s.n1} rounds).`:'',
    `<div class="div">${divRows(rows,dmax,P,Y)}</div>`,
    key('<i style="background:var(--down)"></i> Raised less','<i style="background:var(--up)"></i> Raised more',`${rows.length?`${g.n0}→${g.n1}`:'5→8'} = rounds in ${P}, then ${Y}`)+`One big round can swing a category. Shows categories with ${MIN_ROUNDS}+ rounds in either year.`);

  /* A2 top receivers this year + B11 mega-rounds */
  const TC=[...byCompany(R).values()].sort((a,b)=>b.usd-a.usd).filter(o=>o.usd).slice(0,12);
  h+=fig('y-a2',`Top receivers in ${Y}`,
    TC.length?`The top ${TC.length} companies took <b>${pc(sum(TC,o=>o.usd),usd)}</b> of the year's disclosed funding.`:'',
    bars(TC.slice(0,S.key?5:12).map(o=>({label:co(o.x.company),v:o.usd,color:catColor(mainCat(o.x)),text:`${fm(o.usd)}${o.n>1?` · ${pl(o.n,'round')}`:''}`,tip:tipAttr(o.x.company,mainCat(o.x),o.ev.map(e=>`${e.round}, ${fd(e.date)}: ${fm(e.usd)}`).join(' · '))}))),
    S.key?'':'Colour shows the main category. Click a name to see the company.');
  const MR=EV.filter(e=>isRound(e)&&e.y===Y&&e.usd).sort((a,b)=>b.usd-a.usd).slice(0,10);
  h+=fig('y-b11',`Mega-round watch: the ${MR.length} largest rounds of ${Y}`,
    MR.length?`Together they raised <b>${fm(sum(MR,e=>e.usd))}</b>, ${pc(sum(MR,e=>e.usd),sum(EV.filter(e=>isRound(e)&&e.y===Y),e=>e.usd))} of all disclosed funding in ${Y}.${S.out?' This table ignores the "leave out" switch.':''}`:'',
    `<div class="scroll"><table><tr><th>#</th><th>Company</th><th>Round</th><th>Date</th><th class="n">Amount</th></tr>${MR.map((e,i)=>`<tr><td class="muted">${i+1}</td><td>${co(e.co)}<span class="sub">${esc([short(mainCat(e.x)),e.x.hq].filter(Boolean).join(' · '))}</span></td><td>${esc(e.round)}</td><td class="muted">${fd(e.date)}</td><td class="n">${e.src?`<a href="${esc(e.src)}" target="_blank" rel="noopener">${fm(e.usd)}</a>`:fm(e.usd)}</td></tr>`).join('')}</table></div>`,
    'Click an amount to read the announcement.');

  h+=renderFunders(Y);

  /* B2 + B3 stage mix and median round size this year */
  const stRows=[P,Y].map(y=>{const r=roundsIn(y);return {label:String(y),ctx:y<DENSE_FROM,note:`${r.length} rds`,parts:STAGES.map(s=>({k:s.k,c:s.c,v:r.filter(e=>stageOf(e.type)===s.k).length}))}});
  const med=STAGES.map(s=>({s,a:median(R.filter(e=>e.usd&&stageOf(e.type)===s.k).map(e=>e.usd)),b:median(RP.filter(e=>e.usd&&stageOf(e.type)===s.k).map(e=>e.usd)),n:R.filter(e=>e.usd&&stageOf(e.type)===s.k).length,nb:RP.filter(e=>e.usd&&stageOf(e.type)===s.k).length}));
  const seedShare=y=>{const r=roundsIn(y);return r.length?r.filter(e=>['Pre-seed','Seed'].includes(stageOf(e.type))).length/r.length:0};
  h+=`<div class="two">`+fig('y-b2',`Stage mix, ${P} and ${Y}`,
    `Pre-seed and seed were <b>${Math.round(seedShare(Y)*100)}%</b> of rounds in ${Y}, against ${Math.round(seedShare(P)*100)}% in ${P}.`,
    legend(STAGES.map(s=>[s.k,s.c]))+mixRows(stRows),'Share of all rounds.')
   +fig('y-b3',`Median round size by stage, ${Y}`,'',
    `<table><tr><th>Stage</th><th class="n">${P}</th><th class="n">${Y}</th><th class="n">Rounds</th></tr>${med.map(m=>`<tr><td><i style="display:inline-block;width:10px;height:10px;background:${m.s.c};margin-right:8px"></i>${esc(m.s.k)}</td><td class="n muted">${fm(m.b)}${m.nb&&m.nb<5?STAR:''}</td><td class="n">${fm(m.a)}${m.n&&m.n<5?STAR:''}</td><td class="n muted">${m.n}</td></tr>`).join('')}</table>`,
    key(FEW))+`</div>`;

  /* B4 acquisitions this year */
  const priced=A.filter(e=>e.usd).sort((a,b)=>b.usd-a.usd),AL=S.key&&priced.length?priced:[...A].sort((a,b)=>a.date.localeCompare(b.date));
  h+=fig('y-b4',`Acquisitions in ${Y}`,
    A.length?`${A.length} compan${A.length===1?'y':'ies'} in the directory ${A.length===1?'was':'were'} bought in ${Y}${A.filter(e=>e.usd).length?`; ${A.filter(e=>e.usd).length} with a public price`:', none with a public price'}.`:`No acquisitions of directory companies are recorded for ${Y}.`,
    A.length?`<div class="scroll"><table><tr><th>Date</th><th>Company bought</th><th>Buyer</th><th class="n">Price</th></tr>${AL.map(e=>`<tr><td class="muted">${fd(e.date)}</td><td>${co(e.co)}<span class="sub">${esc(short(mainCat(e.x)))}</span></td><td>${esc(e.acq||'–')}</td><td class="n">${e.usd?fm(e.usd):'<span class="muted">undisclosed</span>'}</td></tr>`).join('')}</table></div>`:'',
    S.key?'':'<a href="#t-b4">See every buyer over time</a>');

  /* B6 geography */
  const cty=new Map(),cit=new Map();
  for(const e of R){const k=country(e.x),o=cty.get(k)||{usd:0,cos:new Set()};o.usd+=e.usd||0;o.cos.add(e.co);cty.set(k,o);
    const ci=city(e.x);if(ci){const key=`${ci}, ${k}`,p=cit.get(key)||{usd:0,cos:new Set()};p.usd+=e.usd||0;p.cos.add(e.co);cit.set(key,p)}}
  const CT=[...cty].sort((a,b)=>b[1].usd-a[1].usd),CI=[...cit].sort((a,b)=>b[1].usd-a[1].usd).slice(0,10);
  const us=cty.get('United States')?.usd||0;
  h+=fig('y-b6',`Geography of capital in ${Y}`,
    `Companies headquartered in the United States raised <b>${pc(us,usd)}</b> of disclosed funding; the rest came from ${CT.filter(([k])=>k!=='United States'&&k!=='Unknown').length} other countries${cty.has('Unknown')?` and ${cty.get('Unknown').cos.size===1?'one company':cty.get('Unknown').cos.size+' companies'} with no headquarters listed`:''}.`,
    `<div class="two"><div><h4>By HQ country</h4>${bars(CT.slice(0,10).map(([k,o])=>({label:esc(k),v:o.usd,text:`${fm(o.usd)} · ${cos_(o.cos.size)}`,tip:tipAttr(k,`${fm(o.usd)} disclosed`,`${o.cos.size} companies raised`)})))}</div><div><h4>By HQ city</h4>${bars(CI.map(([k,o])=>({label:esc(k.split(',')[0]),v:o.usd,color:'var(--c4)',text:`${fm(o.usd)} · ${cos_(o.cos.size)}`,tip:tipAttr(k,`${fm(o.usd)} disclosed`,`${o.cos.size} companies raised`)})))}</div></div>`,
    'By company headquarters.');

  /* B10 customer lens */
  const GR=Object.keys(CUST_GROUPS).map(gk=>({g:gk,usd:0,cos:new Set()}));
  for(const e of R){for(const gk of groupsOf(e.x)){const o=GR.find(r=>r.g===gk);o.usd+=(e.usd||0);o.cos.add(e.co)}}
  GR.sort((a,b)=>b.usd-a.usd);
  h+=fig('y-b10',`Customer lens: who the funded tools serve, ${Y}`,
    GR[0].usd?`Tools for <b>${esc(GR[0].g.toLowerCase())}</b> drew the most money (${fm(GR[0].usd)}), followed by ${esc(GR[1].g.toLowerCase())} (${fm(GR[1].usd)}).`:'',
    bars(GR.map(r=>({label:esc(r.g),v:r.usd,color:'var(--c3)',text:`${fm(r.usd)} · ${cos_(r.cos.size)}`,tip:tipAttr(r.g,CUST_GROUPS[r.g].join(', '))}))),
    'Tools sold to several groups count in each, so the bars add up to more than the total.');

  /* B8 technology split */
  const tu=(l,k)=>sum(inTech(l,k),e=>e.usd);
  if(S.key){const rb=inTech(R,ROBO),ru=sum(rb,e=>e.usd),lead=[...byCompany(rb).values()].sort((a,b)=>b.usd-a.usd)[0],CY=TREND_YEARS.filter(y=>y>=DENSE_FROM);
    h+=fig('y-b8',`AI and robotics in ${Y}`,
      rb.length?`Robotics took <b>${pc(ru,usd)}</b> of the money in ${pl(rb.length,'round')}.${rb.length>1&&lead.usd>=ru*.5?` ${co(lead.x.company)} raised ${fm(lead.usd)} of the ${fm(ru)}.`:''}`:`No robotics rounds are recorded for ${Y}.`,
      `<div class="two"><div><h4>Share of dollars and rounds</h4>${mixRows([{label:'Dollars',note:fm(usd),parts:techParts(R,e=>e.usd,fm)},{label:'Rounds',note:nf(R.length),parts:techParts(R,()=>1)}])}${legend(TECH.map(t=>[t.k,t.c]))}</div>
       <div><h4>Robotics funding by year</h4>${stackCols(CY,[{k:ROBO,c:'var(--c2)',vals:CY.map(y=>sum(inTech(roundsIn(y),ROBO),e=>e.usd))}],fm,{W:460,H:210})}</div></div>`)}
  else h+=fig('y-b8',`AI, robotics and non-AI funding, ${Y}`,
    `AI companies raised <b>${pc(tu(R,'AI'),usd)}</b> of disclosed dollars in ${Y} (${pc(tu(RP,'AI'),usdP)} in ${P}) and robotics companies <b>${pc(tu(R,ROBO),usd)}</b> (${pc(tu(RP,ROBO),usdP)} in ${P}). By number of rounds, AI took ${pc(inTech(R,'AI').length,R.length)} and robotics ${pc(inTech(R,ROBO).length,R.length)}.`,
    legend(TECH.map(t=>[t.k,t.c]))+mixRows([
      {label:'$ '+P,ctx:P<DENSE_FROM,note:fm(usdP),parts:techParts(RP,e=>e.usd,fm)},
      {label:'$ '+Y,note:fm(usd),parts:techParts(R,e=>e.usd,fm)},
      {label:'Rounds',note:nf(R.length),parts:techParts(R,()=>1)}]),
    'Each company is in one group. AI companies that make robots count as robotics. <a href="#m-caveats">How we group them</a>');

  /* B13 robotics */
  if(!S.key)h+=renderRobotics(Y,R,usd);

  /* B9 undisclosed rate */
  const UR=[...byCat(EV.filter(e=>isRound(e)&&e.y===Y)).values()].filter(c=>c.n).sort((a,b)=>b.undis/b.n-a.undis/a.n);
  const allY=EV.filter(e=>isRound(e)&&e.y===Y),un=allY.filter(e=>!e.usd).length;
  h+=fig('y-b9',`How much is undisclosed, ${Y}`,
    `<b>${un} of ${allY.length}</b> rounds in ${Y} (${pc(un,allY.length)}) did not disclose an amount, so every dollar figure here is a floor.`,
    bars(UR.map(c=>({label:esc(short(c.c)),v:c.undis/c.n,max:1,color:catColor(c.c),text:`${pc(c.undis,c.n)} · ${c.undis} of ${c.n}`})),1),
    'Share of each category\'s rounds with no amount given.');

  /* A5 deep dives */
  h+=renderDives(Y,C.filter(c=>c.usd).slice(0,3));

  $('#year-body').innerHTML=h;keepOnly('#year-body',KEY_YEAR);
  if(!S.key)$('#y-a4').insertAdjacentHTML('afterend',contents('#year-body',YEAR_TOPICS,'A','In the year report'));
  $('#print-head').textContent=`ConTech Landscape · ${Y} year-end report${cur?' (year to date)':''} · data as of ${longDate(ASOF)} · ${location.origin}${location.pathname}?year=${Y}`;
}

/* ---------- robotics (B13) ---------- */
function renderRobotics(Y,R,usd){
  const cos=D.filter(x=>techOf(x)===ROBO),rb=inTech(R,ROBO),ru=sum(rb,e=>e.usd),C=[...byCompany(rb).values()].sort((a,b)=>b.usd-a.usd||b.n-a.n),top=C[0];
  const big=rb.filter(e=>e.usd).sort((a,b)=>b.usd-a.usd).slice(0,10);
  const lead=C.length>1&&ru&&top.usd>=ru*.5?` <b>${esc(top.x.company)}</b> alone raised ${fm(top.usd)}, ${pc(top.usd,ru)} of that; without it, robotics raised ${fm(ru-top.usd)}.`:'';
  return fig('y-b13',`Robotics and physical AI, ${Y}`,
    rb.length?`Robotics companies raised <b>${fm(ru)}</b> in ${Y}, ${pc(ru,usd)} of all disclosed funding, across ${pl(rb.length,'round')}.${lead}${outWord()}`:`No robotics rounds are recorded for ${Y}.${outWord()}`,
    `<h4>Robotics funding by year</h4>${stackCols(TREND_YEARS,[{k:ROBO,c:'var(--c2)',vals:TREND_YEARS.map(y=>sum(inTech(roundsIn(y),ROBO),e=>e.usd))}],fm,{H:240})}`+
    (big.length?`<h4>Biggest rounds of ${Y}</h4><div class="scroll"><table><tr><th>Company</th><th>Round</th><th>Date</th><th class="n">Amount</th></tr>${big.map(e=>`<tr><td>${co(e.co)}<span class="sub">${esc(e.x.hq||'')}</span></td><td>${esc(e.round)}</td><td class="muted">${fd(e.date)}</td><td class="n">${e.src?`<a href="${esc(e.src)}" target="_blank" rel="noopener">${fm(e.usd)}</a>`:fm(e.usd)}</td></tr>`).join('')}</table></div>`:'')+
    (C.length?`<h4>The companies behind them</h4><div class="scroll"><table><tr><th>Company</th><th>What it does</th><th class="n">Raised in ${Y}</th></tr>${C.map(o=>`<tr><td>${co(o.x.company)}</td><td>${esc(o.x.description||'')}</td><td class="n">${o.usd?fm(o.usd):'<span class="muted">undisclosed</span>'}</td></tr>`).join('')}</table></div>`:''),
    `The directory has ${cos.length} robotics companies, including drone and scanning firms that work with robots.`);
}

/* ---------- investors (A3, B7) ---------- */
// the same investor spelled differently in the announcements; a parent and its venture arm stay separate
const INV_ALIAS={'Brick and Mortar Ventures':'Brick & Mortar Ventures',
  'High-Tech Gruenderfonds':'High-Tech Gründerfonds',
  'YC':'Y Combinator',
  'Y-Combinator':'Y Combinator',
  'a16z':'Andreessen Horowitz',
  '500 Startups':'500 Global',
  'Base10':'Base10 Partners',
  'Rise PropTech':'Rise PropTech Fund',
  'Great Wave':'Great Wave Ventures',
  'Argonautic':'Argonautic Ventures',
  'Xora':'Xora Innovation',
  'Afore':'Afore Capital',
  'Obos Ventures':'OBOS Ventures',
  'Norrsken':'Norrsken VC',
  'Prudence VC':'Prudence',
  'Silence':'Silence VC',
  'TomCat':'Tomcat',
  'Airtree Ventures':'AirTree Ventures',
  'AirTree':'AirTree Ventures',
  'Hannah Grey Ventures':'Hannah Grey VC',
  '10D':'10D VC',
  'Point Nine Capital':'Point Nine',
  'Soma Capital':'SOMA Capital',
  'firstminute capital':'Firstminute Capital',
  'Felicis Ventures':'Felicis',
  'Re Angels':'RE Angels',
  'xdeck':'xdeck Ventures',
  'Pear':'Pear VC',
  'ISAI Build':'ISAI Build Venture',
  'Motivate Ventures':'Motivate Venture Capital'};
/* well-known accelerator programmes; venture funds are not counted even when they focus on early stage */
const ACCEL=/^(Y Combinator|Techstars.*|Antler|Entrepreneur First|Startmate|500 Global|Plug and Play.*|Alchemist.*|Founders Factory|Pi Labs|URBAN-X|HAX|Station F.*|Creative Destruction Lab|MassChallenge)$/i;
const invName=n=>{n=String(n||'').trim().replace(/\s+/g,' ');return INV_ALIAS[n]||n};
function funders(list){const m=new Map();
  for(const e of list)[...new Set(e.inv.map(invName).filter(Boolean))].forEach((n,i)=>{
    const o=m.get(n)||{n,rounds:0,lead:0,usd:0,ledUsd:0,cos:new Set(),st:new Map()};
    o.rounds++;o.cos.add(e.co);o.usd+=e.usd||0;if(i===0){o.lead++;o.ledUsd+=e.usd||0}
    const k=stageOf(e.type);o.st.set(k,(o.st.get(k)||0)+1);m.set(n,o)});
  return [...m.values()]}
const hasAccel=e=>e.inv.some(n=>ACCEL.test(invName(n)));
function renderFunders(Y){
  const R=roundsIn(Y),wi=R.filter(e=>e.inv.length);
  if(wi.length<10)return fig('y-a3','Top funders and the accelerator effect','',`<div class="waiting"><b>Not enough investor data yet.</b> Only ${wi.length} of ${R.length} rounds in ${Y} name their investors.</div>`);
  const F=funders(wi),act=[...F].sort((a,b)=>b.rounds-a.rounds||b.usd-a.usd).slice(0,12),big=[...F].filter(o=>o.ledUsd).sort((a,b)=>b.ledUsd-a.ledUsd).slice(0,10);
  const cov=`Investors are named for ${wi.length} of ${R.length} rounds in ${Y} (${pc(wi.length,R.length)}).`;
  if(S.key)return fig('y-a3',`Top funders in ${Y}`,'',
    `<div class="two"><div><h4>Rounds joined</h4>${bars(act.slice(0,5).map(o=>({label:esc(o.n),v:o.rounds,color:'var(--c4)',text:nf(o.rounds)})))}</div>
     <div><h4>Size of rounds led</h4>${bars(big.slice(0,5).map(o=>({label:esc(o.n),v:o.ledUsd,color:'var(--c5)',text:fm(o.ledUsd)})))}</div></div>`,
    'Round sizes are totals, not what each investor put in.');
  let h=fig('y-a3',`Top funders in ${Y}`,
    `<b>${esc(act[0].n)}</b> backed the most rounds (${act[0].rounds})${act[1]?`, then ${esc(act[1].n)} (${act[1].rounds})`:''}. ${cov}`,
    `<div class="two"><div><h4>Most active: rounds joined</h4>${bars(act.map(o=>({label:esc(o.n),v:o.rounds,color:'var(--c4)',text:`${pl(o.rounds,'round')}${o.lead?` · ${o.lead} led`:''}`,tip:tipAttr(o.n,`${o.cos.size} companies: ${[...o.cos].slice(0,8).join(', ')}${o.cos.size>8?'…':''}`)})))}</div>
     <div><h4>Biggest cheque-writers: dollars in rounds they led</h4>${bars(big.map(o=>({label:esc(o.n),v:o.ledUsd,color:'var(--c5)',text:`${fm(o.ledUsd)} · ${pl(o.lead,'lead')}`})))}</div></div>
     <h4>Most active by stage</h4><div class="scroll"><table><tr><th>Stage</th><th>Top investors (rounds)</th></tr>${STAGES.map(st=>{const t=F.filter(o=>o.st.get(st.k)).sort((a,b)=>b.st.get(st.k)-a.st.get(st.k)).slice(0,4);return t.length?`<tr><td>${esc(st.k)}</td><td>${t.map(o=>`${esc(o.n)} (${o.st.get(st.k)})`).join(', ')}</td></tr>`:''}).join('')}</table></div>`,
    'Dollars are the full size of each round, not the investor\'s share.');
  const ac=wi.filter(hasAccel),am=new Map();ac.forEach(e=>e.inv.map(invName).filter(n=>ACCEL.test(n)).forEach(n=>am.set(n,(am.get(n)||0)+1)));
  const ever=new Set(EV.filter(e=>isRound(e)&&hasAccel(e)).map(e=>e.co)),later=[...ever].filter(c=>EV.some(e=>e.co===c&&isRound(e)&&['Series A','Series B','Series C+ / growth'].includes(stageOf(e.type))));
  h+=fig('y-b7',`The accelerator effect, ${Y}`,
    `<b>${ac.length}</b> of the ${wi.length} rounds with named investors in ${Y} (${pc(ac.length,wi.length)}) involved an accelerator such as Y Combinator or Techstars. Across all years, ${pc(later.length,ever.size)} of accelerator-backed companies have gone on to a Series A or later.`,
    am.size?bars([...am].sort((a,b)=>b[1]-a[1]).map(([n,v])=>({label:esc(n),v,color:'var(--c10)',text:pl(v,'round')}))):'<p class="muted">No accelerator rounds recorded this year.</p>',
    '<a href="#m-caveats">Which accelerators we count</a>');
  return h;
}

function renderDives(Y,top){
  const R=roundsIn(Y);
  if(S.key)return fig('y-a5',`The top ${top.length} categories`,'',`<div class="three brief">${top.map(c=>{
    const all=D.filter(x=>inCat(x,c.c)),rc=R.filter(e=>inCat(e.x,c.c)),ac=EV.filter(e=>e.type==='Acquisition'&&e.y===Y&&inCat(e.x,c.c)).length,big=[...byCompany(rc).values()].sort((a,b)=>b.usd-a.usd)[0];
    return `<div><h4><i style="background:${catColor(c.c)}"></i>${esc(c.c)}</h4><p>${new Set(rc.map(e=>e.co)).size} of ${all.length} companies raised <b>${fm(c.usd)}</b>. The most went to ${co(big.x.company)}, ${fm(big.usd)}.${ac?` ${ac===1?'One was':ac+' were'} bought.`:''}</p></div>`}).join('')}</div>`);
  let h=`<div class="fig" id="y-a5"><span class="tag"></span><h3 id="y-a5-h">Deep dives: the top ${top.length} categories of ${Y}</h3><p class="read">The three categories that raised the most disclosed money in ${Y}: who is in them, who raised, who was bought and what they make.</p>`;
  top.forEach((c,i)=>{
    const all=D.filter(x=>inCat(x,c.c)),rc=R.filter(e=>inCat(e.x,c.c));
    const ac=EV.filter(e=>e.type==='Acquisition'&&e.y===Y&&inCat(e.x,c.c));
    const subs=(SUBS[c.c]||[]).map(sn=>{const xs=all.filter(x=>(x.subcategory||[]).includes(sn)),r=rc.filter(e=>(e.x.subcategory||[]).includes(sn));return {sn,n:xs.length,usd:sum(r,e=>e.usd)}}).sort((a,b)=>b.n-a.n);
    const tc=[...byCompany(rc).values()].filter(o=>o.usd).sort((a,b)=>b.usd-a.usd).slice(0,5);
    const gs=Object.keys(CUST_GROUPS).map(g=>[g,all.filter(x=>groupsOf(x).includes(g)).length]).sort((a,b)=>b[1]-a[1]);
    const seed=rc.filter(e=>['Pre-seed','Seed'].includes(stageOf(e.type))).length;
    h+=`<div class="dive"><h3 id="y-a5-${i}"><i style="background:${catColor(c.c)}"></i>${i+1}. ${esc(c.c)}</h3>
      <p class="read">${all.length} companies in the directory. In ${Y}, ${new Set(rc.map(e=>e.co)).size} of them raised ${fm(c.usd)} across ${rc.length} rounds; ${pc(seed,rc.length)} of those rounds were pre-seed or seed. Most tools here are sold to ${esc(gs[0][0].toLowerCase())} (${gs[0][1]} companies) and ${esc(gs[1][0].toLowerCase())} (${gs[1][1]}).</p>
      ${tiles([[nf(all.length),'Companies listed'],[fm(c.usd),`Disclosed in ${Y}`],[nf(rc.length),'Rounds'],[nf(ac.length),'Acquisitions']])}
      <div class="two"><div><h4>Subcategory map: companies · ${Y} dollars</h4>${bars(subs.map(s=>({label:esc(s.sn),v:s.n,color:catColor(c.c),text:`${cos_(s.n)}${s.usd?` · ${fm(s.usd)}`:''}`})))}</div>
      <div><h4>Who raised the most in ${Y}</h4>${bars(tc.map(o=>({label:co(o.x.company),v:o.usd,color:catColor(c.c),text:fm(o.usd),tip:tipAttr(o.x.company,o.x.description||'')})))}
      ${ac.length?`<h4>Bought in ${Y}</h4><p>${ac.map(e=>`${co(e.co)} by ${esc(e.acq||'undisclosed buyer')} (${fd(e.date)})`).join('; ')}.</p>`:''}</div></div></div>`;
  });
  return h+`<p class="cap">${ruleWord()} Companies also count in every subcategory they serve.</p></div>`;
}

/* =========================================================
   MULTI-YEAR TRENDS
   ========================================================= */
function renderTrends(){
  const YS=TREND_YEARS,RY=YS.map(roundsIn);
  let h='';
  const MED=STAGES.map(s=>RY.map((r,i)=>{const a=r.filter(e=>e.usd&&stageOf(e.type)===s.k).map(e=>e.usd);return {n:a.length,v:a.length?median(a):0,few:a.length<5||YS[i]<DENSE_FROM}}));
  // shade by size on a log scale: medians run from under $1M to over $100M
  const lg=MED.flat().filter(m=>m.v).map(m=>Math.log(m.v)),lo=Math.min(...lg),hi=Math.max(...lg),shade=v=>Math.round(6+54*(Math.log(v)-lo)/(hi-lo||1));
  const medTable=`<table class="heat"><tr><th>Stage</th>${YS.map(y=>`<th class="n">${y}</th>`).join('')}</tr>${STAGES.map((s,j)=>`<tr><td>${esc(s.k)}</td>${MED[j].map((m,i)=>`<td class="n${m.v?'':' muted'}"${m.v?` style="--g:${shade(m.v)}%"`:''}${tipAttr(`${s.k} · ${YS[i]}`,`${m.n} disclosed rounds`)}>${m.v?fm(m.v)+(m.few?STAR:''):'–'}</td>`).join('')}</tr>`).join('')}</table>`;

  /* A4 totals per year */
  const AY=YS.map(acqsIn),DL=YS.map(y=>EV.filter(e=>e.y===y&&(e.type==='IPO / listing'||e.type==='PE / majority investment')));
  const last=YS.length-1,b=YS.indexOf(DENSE_FROM);
  h+=fig('t-a4',S.key?'Funding raised per year':'Funding raised and acquisitions per year',
    `Disclosed funding went from ${fm(sum(RY[b],e=>e.usd))} in ${DENSE_FROM} to ${fm(sum(RY[last],e=>e.usd))} in ${YS[last]}.${S.out||S.key?'':` Without rounds of ${fm(OUTLIER)}+, ${DENSE_FROM} would be ${fm(sum(RY[b].filter(e=>!(e.usd>=OUTLIER)),e=>e.usd))}.`}${outWord()}`,
    `<div class="scroll years">`+stackCols(YS,[{k:'Disclosed funding',c:'var(--ground)',vals:RY.map(r=>sum(r,e=>e.usd))}],fm,{H:260,L:140,R:0})+
    (S.key?`<h4>Median round size</h4>${medTable}`:`<table class="heat"><tr><th>Year</th>${YS.map(y=>`<th class="n">${y}</th>`).join('')}</tr>
      ${[['Funding rounds',RY.map(r=>r.length)],['Rounds with an amount',RY.map(r=>r.filter(e=>e.usd).length)],['Acquisitions',AY.map(a=>a.length)],
        ['Acquisitions with a price',AY.map(a=>a.filter(e=>e.usd).length)],['Listings and buyouts',DL.map(a=>a.length)]].map(([k,v])=>{const mx=Math.max(1,...v); // each row has its own scale
        return `<tr><td>${k}</td>${v.map(n=>`<td class="n"${n?` style="--g:${Math.round(6+54*n/mx)}%"`:''}>${n}</td>`).join('')}</tr>`}).join('')}</table>`)+'</div>',
    S.key?key(PALE(),FEW):key(PALE(),RAMP('Fewer','More')+', row by row'));

  /* A1 stacked by category */
  const byY=RY.map(r=>byCat(r));
  const series=CATS.map(([c])=>({k:short(c),c:catColor(c),vals:byY.map(m=>a1mode==='usd'?m.get(c).usd:m.get(c).n)}));
  h+=fig('t-a1','Yearly funding by category',
    a1mode==='usd'?`Dollars raised each year. ${ruleWord()}`:`Rounds each year. ${ruleWord()}`,
    seg('a1',[['usd','Dollars'],['n','Round count']],a1mode)+legend(CATS.map(([c,s])=>[s,catColor(c)]))+stackCols(YS,series,a1mode==='usd'?fm:v=>nf(v),{H:340}),
    key(PALE())+'Point at a block to see its value.');

  /* B2 stage mix by year */
  const early=i=>pc(RY[i].filter(e=>['Pre-seed','Seed'].includes(stageOf(e.type))).length,RY[i].length),robo=i=>pc(sum(inTech(RY[i],ROBO),e=>e.usd),sum(RY[i],e=>e.usd));
  h+=`<div class="two lined">`+fig('t-b2','Stage mix by year',S.key?`Pre-seed and seed were <b>${early(b)}</b> of rounds in ${YS[b]} and <b>${early(last)}</b> in ${YS[last]}.`:'Is the market maturing? Watch the share of Series A and later.',
    legend(STAGES.map(s=>[s.k,s.c]))+mixRows(YS.map((y,i)=>({label:String(y),ctx:y<DENSE_FROM,note:`${RY[i].length} rds`,parts:STAGES.map(s=>({k:s.k,c:s.c,v:RY[i].filter(e=>stageOf(e.type)===s.k).length}))}))),
    S.key?'':key(PALE())+'Share of all rounds.');

  /* B8 AI share over years */
  h+=fig('t-b8','Funding by technology type and year',S.key?`Robotics went from <b>${robo(b)}</b> of the money in ${YS[b]} to <b>${robo(last)}</b> in ${YS[last]}.`:'',
    legend(TECH.map(t=>[t.k,t.c]))+mixRows(YS.map((y,i)=>({label:String(y),ctx:y<DENSE_FROM,note:fm(sum(RY[i],e=>e.usd)),parts:techParts(RY[i],e=>e.usd,fm)}))),
    S.key?'':'Share of dollars. <a href="#m-caveats">How we group companies</a>')+`</div>`;

  /* B3 median by stage and year */
  h+=fig('t-b3','Median round size by stage and year','The median is the middle round, so a few huge rounds don\'t distort it.',
    `<div class="scroll">${medTable}</div>`,
    key(RAMP('Smaller','Larger'),FEW));

  /* B1 capital vs crowding */
  h+=fig('t-b1','Capital vs crowding','Further right means more companies. Higher up means more money raised.',
    scatter(),S.key?'Each line up is ten times more.':`Money from all years. Each line up is ten times more. ${ruleWord().replace('the bars add','categories add')}`);

  /* A6 crowding */
  const cc=CATS.map(([c])=>{const xs=D.filter(x=>inCat(x,c));return {c,n:xs.length,usd:sum(EV.filter(e=>isRound(e)&&kept(e)&&inCat(e.x,c)),e=>e.usd)}}).sort((a,b)=>b.n-a.n);
  const sc=Object.entries(SUBS).flatMap(([c,ss])=>ss.map(sn=>({sn,c,n:D.filter(x=>(x.subcategory||[]).includes(sn)).length}))).filter(s=>s.n).sort((a,b)=>b.n-a.n);
  h+=fig('t-a6','Most and least crowded categories and subcategories',
    `<b>${esc(cc[0].c)}</b> is the most crowded category with ${cc[0].n} companies; <b>${esc(cc[cc.length-1].c)}</b> the least, with ${cc[cc.length-1].n}. In subcategories, <b>${esc(sc[0].sn)}</b> leads (${sc[0].n}).`,
    `<div class="two"><div><h4>Categories</h4>${bars(cc.map(o=>({label:esc(short(o.c)),v:o.n,color:catColor(o.c),text:`${o.n} cos · ${fm(o.n?o.usd/o.n:0)} per co`,tip:tipAttr(o.c,`${o.n} companies`,`${fm(o.usd)} disclosed, all years`)})))}</div>
     <div><h4>Most crowded subcategories</h4>${bars(sc.slice(0,8).map(o=>({label:esc(o.sn),v:o.n,color:catColor(o.c),text:`${o.n} cos`})),sc[0].n)}
     <h4>Least crowded subcategories</h4>${bars(sc.slice(-6).reverse().map(o=>({label:esc(o.sn),v:o.n,color:catColor(o.c),text:`${o.n} cos`})),sc[0].n)}</div></div>`,
    'Companies in the directory today.');

  /* A6 new entrants, by founded year */
  const FD=D.filter(x=>x.founded),FY=[];for(let y=2015;y<=+ASOF.slice(0,4);y++)FY.push(y);
  if(FD.length>=20){const recent=FD.filter(x=>x.founded>=+ASOF.slice(0,4)-2);
    const rc=CATS.map(([c])=>[c,recent.filter(x=>inCat(x,c)).length]).sort((a,b)=>b[1]-a[1]);
    h+=fig('t-a6b','New entrants: companies by year founded',
      `${FD.length} of ${D.length} companies have a known founding year. Of those founded in the last three years, the most went into <b>${esc(rc[0][0])}</b> (${rc[0][1]}), then ${esc(rc[1][0])} (${rc[1][1]}).`,
      legend(CATS.map(([c,sn])=>[sn,catColor(c)]))+stackCols(FY,CATS.map(([c])=>({k:short(c),c:catColor(c),vals:FY.map(y=>FD.filter(x=>x.founded===y&&inCat(x,c)).length)})),v=>nf(v),{ctx:()=>false,H:300}),
      `Recent years look low because new companies take time to find. ${ruleWord()}`)}

  /* A2 all-time top receivers */
  const TT=D.filter(x=>x.total_raised_usd).sort((a,b)=>b.total_raised_usd-a.total_raised_usd).slice(0,15);
  h+=fig('t-a2','Top receivers of all time','',
    bars(TT.map(x=>{const n=EV.filter(e=>e.x===x&&isRound(e)).length;return {label:co(x.company),v:x.total_raised_usd,color:catColor(mainCat(x)),text:`${fm(x.total_raised_usd)}${n?` · ${pl(n,'round')}`:''}`,tip:tipAttr(x.company,mainCat(x),x.funding||'')}})),
    'All known funding to date, including older rounds. Round counts are the rounds we have on record.');

  /* A3 + B7 across years */
  const WI=EV.filter(e=>isRound(e)&&kept(e)&&e.inv.length);
  if(WI.length>=10){const F=funders(WI).sort((a,b)=>b.rounds-a.rounds||b.usd-a.usd).slice(0,15);
    h+=`<div class="two">`+fig('t-a3','Top funders of all time',`Investors are named for ${WI.length} of ${EV.filter(isRound).length} rounds.`,
      bars(F.map(o=>({label:esc(o.n),v:o.rounds,color:'var(--c4)',text:`${pl(o.rounds,'round')} · ${o.cos.size} cos`}))))
     +fig('t-b7','Accelerator share of rounds by year','',
      legend([['With an accelerator','var(--c10)'],['Without','var(--rule)']])+mixRows(YS.map((y,i)=>{const w=RY[i].filter(e=>e.inv.length),a=w.filter(hasAccel).length;return {label:String(y),ctx:y<DENSE_FROM,note:pc(a,w.length),parts:[{k:'With an accelerator',c:'var(--c10)',v:a},{k:'Without',c:'var(--rule)',v:w.length-a}]}})),
      key(PALE())+'Share of rounds that name their investors.')+`</div>`}

  /* B4 acquirer map */
  h+=fig('t-b4','The acquirer map: who bought whom',acqRead(),acqMap(),key('<i class="dot"></i> One acquisition')+'Colour shows the bought company\'s main category. Point at a dot for details.');

  /* B5 time between rounds and to acquisition */
  h+=renderGaps();

  $('#trends-body').innerHTML=h;keepOnly('#trends-body',KEY_TRENDS);$('#trends-note').hidden=S.key;
  $('#trends-contents').innerHTML=S.key?'':contents('#trends-body',TREND_TOPICS,'B','In the multi-year trends');
}

function scatter(){
  const W=760,H=420,L=64,R=24,T=16,B=40,iw=W-L-R,ih=H-T-B;
  const pts=CATS.map(([c])=>({c,n:D.filter(x=>inCat(x,c)).length,usd:sum(EV.filter(e=>isRound(e)&&kept(e)&&inCat(e.x,c)),e=>e.usd)})).filter(p=>p.n);
  const xm=niceMax(Math.max(...pts.map(p=>p.n))),lo=6,hi=Math.ceil(Math.log10(Math.max(...pts.map(p=>p.usd),1e7)));
  const X=n=>L+n/xm*iw,Y=v=>T+ih-(Math.log10(Math.max(v,10**lo))-lo)/(hi-lo)*ih;
  let g='';for(let p=lo;p<=hi;p++){const y=Y(10**p);g+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><text x="${L-8}" y="${y+4}" text-anchor="end">${fm(10**p)}</text>`}
  for(let k=0;k<=5;k++){const x=X(xm*k/5);g+=`<text x="${x}" y="${H-18}" text-anchor="middle">${nf(xm*k/5)}</text>`}
  g+=`<line class="ax" x1="${L}" x2="${W-R}" y1="${T+ih}" y2="${T+ih}"/><text x="${L+iw/2}" y="${H-2}" text-anchor="middle">Companies in the category →</text>`;
  // labels: try right, left, above, below each dot; take the first spot clear of other dots and labels
  const P=pts.map(p=>({p,x:X(p.n),y:Y(p.usd)})),boxes=P.map(q=>({x0:q.x-8,x1:q.x+8,y0:q.y-8,y1:q.y+8}));
  const hit=b=>boxes.some(o=>b.x0<o.x1&&o.x0<b.x1&&b.y0<o.y1&&o.y0<b.y1)||b.x0<L||b.x1>W-2;
  for(const q of P)g+=`<circle cx="${q.x}" cy="${q.y}" r="7" fill="${catColor(q.p.c)}"${tipAttr(q.p.c,`${q.p.n} companies`,`${fm(q.p.usd)} disclosed`,`${fm(q.p.usd/q.p.n)} per company`)}/>`;
  for(const q of [...P].sort((a,b)=>a.x-b.x)){const t=short(q.p.c),w=t.length*6.6;
    const cand=[[q.x+11,q.y+4,'start'],[q.x-11,q.y+4,'end'],[q.x,q.y-12,'middle'],[q.x,q.y+21,'middle'],[q.x+11,q.y+18,'start'],[q.x-11,q.y-10,'end'],[q.x+11,q.y-10,'start'],[q.x-11,q.y+18,'end']];
    const box=([x,y,a])=>{const x0=a==='start'?x:a==='end'?x-w:x-w/2;return {x0,x1:x0+w,y0:y-10,y1:y+3}};
    let c=cand.find(k=>!hit(box(k)));
    if(!c){c=[q.x+11,q.y+4,'start'];for(let k=0;k<10&&hit(box(c));k++)c=[c[0],c[1]+13,c[2]];
      g+=`<line class="grid" x1="${q.x+6}" y1="${q.y+2}" x2="${c[0]}" y2="${c[1]-4}"/>`}
    boxes.push(box(c));g+=`<text class="nm" x="${c[0]}" y="${c[1]}" text-anchor="${c[2]}">${esc(t)}</text>`}
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scatter of companies against dollars per category">${g}</svg>`;
}

function acqList(){return EV.filter(e=>e.type==='Acquisition')}
function acqRead(){const A=acqList(),m=new Map();A.forEach(e=>m.set(e.acq||'Undisclosed',(m.get(e.acq||'Undisclosed')||0)+1));
  const rep=[...m].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]);
  return `${A.length} acquisitions of directory companies, by ${m.size} buyers.${rep.length?` Repeat buyers: ${rep.map(([k,n])=>`<b>${esc(k)}</b> (${n})`).join(', ')}.`:''} Only ${A.filter(e=>e.usd).length} have a public price.`}
function acqMap(){
  const A=acqList(),dated=A.filter(e=>mi(e.date)!=null||e.y),m=new Map();
  for(const e of dated){const k=e.acq||'Undisclosed';(m.get(k)||m.set(k,[]).get(k)).push(e)}
  const rows=[...m].sort((a,b)=>b[1].length-a[1].length||Math.min(...a[1].map(e=>e.y))-Math.min(...b[1].map(e=>e.y)));
  const t=e=>mi(e.date)??e.y*12+6,y0=Math.min(...dated.map(e=>e.y)),y1=Math.max(...dated.map(e=>e.y))+1;
  const W=760,L=170,R=40,T=24,rh=22,H=T+rows.length*rh+16,X=v=>L+(v-y0*12)/((y1-y0)*12)*(W-L-R);
  let g='';for(let y=y0;y<=y1;y++){const x=X(y*12);g+=`<line class="grid" x1="${x}" x2="${x}" y1="${T-6}" y2="${H-12}"/>${y<y1?`<text x="${X(y*12+6)}" y="${T-10}" text-anchor="middle">${y}</text>`:''}`}
  rows.forEach(([k,es],i)=>{const y=T+i*rh+rh/2;
    g+=`<text class="nm" x="${L-12}" y="${y+4}" text-anchor="end">${esc(k.length>24?k.slice(0,23)+'…':k)}</text><line class="grid" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke-dasharray="2 4"/>`;
    for(const e of es)g+=`<circle cx="${X(t(e))}" cy="${y}" r="6" fill="${catColor(mainCat(e.x))}"${tipAttr(`${e.co} → ${k}`,fd(e.date),e.usd?`Price ${fm(e.usd)}`:'Price undisclosed',mainCat(e.x))}/>`;
    g+=`<text x="${W-R+10}" y="${y+4}">${es.length}</text>`});
  const und=A.filter(e=>!e.y);
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Timeline of acquisitions by buyer">${g}</svg>${und.length?`<p class="cap">Not shown, no date yet: ${und.map(e=>`${esc(e.co)} (${esc(e.acq||'buyer undisclosed')})`).join(', ')}.</p>`:''}`;
}

function renderGaps(){
  // consecutive dated rounds per company, month precision
  const gaps=[],trans=new Map(),toAcq=[];
  for(const x of D){const ev=(x.funding_events||[]).filter(e=>mi(e.date)!=null).sort((a,b)=>mi(a.date)-mi(b.date));
    for(let i=1;i<ev.length;i++){const a=ev[i-1],b=ev[i],d=mi(b.date)-mi(a.date);
      if(b.type==='Acquisition'){if(!NOT_ROUND.has(a.type))toAcq.push({x,a,b,d});continue}
      if(NOT_ROUND.has(a.type)||NOT_ROUND.has(b.type)||d<=0)continue;
      gaps.push(d);const k=`${stageOf(a.type)} → ${stageOf(b.type)}`;(trans.get(k)||trans.set(k,[]).get(k)).push(d)}}
  const BK=[['Under 6 months',0,6],['6 to 12',6,12],['12 to 18',12,18],['18 to 24',18,24],['2 to 3 years',24,36],['3 years or more',36,1e9]];
  const tr=[...trans].filter(([k,a])=>a.length>=3&&!k.includes('Unlabelled')).sort((a,b)=>b[1].length-a[1].length).slice(0,6);
  const ma=median(toAcq.map(o=>o.d));
  const fr=[],fx=[];for(const x of D){if(!x.founded)continue;const ev=(x.funding_events||[]).filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date));
    const r=ev.find(e=>!NOT_ROUND.has(e.type)),a=ev.find(e=>e.type==='Acquisition');
    if(r&&+r.date.slice(0,4)>=x.founded)fr.push(+r.date.slice(0,4)-x.founded);if(a&&+a.date.slice(0,4)>=x.founded)fx.push(+a.date.slice(0,4)-x.founded)}
  const foundedNote=fr.length?`Typical time from founding: ${median(fr)} years to a first round${fx.length?`, ${median(fx)} years to being bought`:''}.`:'';
  return fig('t-b5','Time between rounds and time to acquisition',
    gaps.length?`Across ${gaps.length} pairs of back-to-back rounds, the median wait was <b>${Math.round(median(gaps))} months</b>.${toAcq.length?` Where we know a company's last round, buyers came a median <b>${Math.round(ma)} months</b> later (${toAcq.length} acquisitions).`:''}`:'',
    `<div class="two"><div><h4>Months between rounds</h4>${bars(BK.map(([k,a,b])=>{const n=gaps.filter(d=>d>=a&&d<b).length;return {label:esc(k),v:n,color:'var(--c4)',text:`${n} · ${pc(n,gaps.length)}`}}))}
      <h4>Median wait by step</h4><table><tr><th>Step</th><th class="n">Median</th><th class="n">Pairs</th></tr>${tr.map(([k,a])=>`<tr><td>${esc(k)}</td><td class="n">${Math.round(median(a))} mo</td><td class="n muted">${a.length}</td></tr>`).join('')}</table></div>
     <div><h4>Last round to acquisition</h4><table><tr><th>Company</th><th>Last round</th><th class="n">Months</th></tr>${toAcq.sort((a,b)=>a.d-b.d).map(o=>`<tr><td>${co(o.x.company)}<span class="sub">to ${esc(o.b.acquirer||'undisclosed')}</span></td><td class="muted">${esc(o.a.type)}, ${fd(o.a.date)}</td><td class="n">${o.d}</td></tr>`).join('')}</table></div></div>`,
    foundedNote);
}

/* =========================================================
   METHODS (B12)
   ========================================================= */
function renderMethods(){
  const R=EV.filter(isRound),un=EV.filter(e=>!e.date),A=EV.filter(e=>e.type==='Acquisition'),tn=k=>nf(D.filter(x=>techOf(x)===k).length);
  const old=EV.filter(e=>e.y&&e.y<TREND_YEARS[0]).length;
  $('#methods-h').lastChild.textContent=S.key?'What to know':'Methods and caveats';
  if(S.key){const r=roundsIn(S.year),t=sum(r,e=>e.usd),top=[...byCompany(r).values()].sort((a,b)=>b.usd-a.usd)[0];
    $('#methods-body').innerHTML=`<ul>
   <li><b>This covers our directory, not the whole market.</b> We track ${nf(D.length)} companies, and a round counts only if the company is listed.</li>
   ${top&&top.usd>=t*.2?`<li><b>One company shapes ${S.year}.</b> ${co(top.x.company)} raised ${fm(top.usd)}. Without it, the total would be ${fm(t-top.usd)}.</li>`:''}
   <li><b>Dollar totals are minimums.</b> ${r.filter(e=>!e.usd).length} of ${r.length} rounds in ${S.year} gave no amount.</li>
   <li><b>Part of the change between years may be our records.</b> We built the directory from recent funding lists, so some years are covered better than others.</li>
  </ul><p><button type="button" class="btn" data-view="full">Read the full report</button></p>`;return}
  $('#methods-body').innerHTML=`
  <p>This report describes the <b>${nf(D.length)} companies in the ConTech Landscape directory</b> as of ${longDate(ASOF)}, and the ${nf(EV.length)} funding rounds and deals recorded for them. It is not a census of the whole market: a round only counts if the company is in the directory.</p>
  <h3 id="m-data">What the numbers include</h3>
  <ul>
   <li><b>Funding rounds</b> are every event except acquisitions, listings (IPO or reverse takeover), majority buyouts and debt. ${nf(R.length)} events are rounds; ${nf(R.filter(e=>e.usd).length)} of them disclose an amount.</li>
   <li><b>Dollars</b> are approximate US dollars at fixed rates (EUR 1.08, GBP 1.27, CAD 0.72, AUD 0.65, JPY 0.0066, CNY 0.14). Undisclosed rounds add nothing to dollar totals, so every total is a floor. <a href="#y-b9">See how many are undisclosed</a>.</li>
   <li><b>Years</b> come from the announcement date. ${un.length} events have no date yet and are left out of every yearly chart; ${old} events before ${TREND_YEARS[0]} appear only in all-time figures.</li>
   <li><b>Acquisitions</b>: ${A.length} recorded, ${A.filter(e=>e.usd).length} with a public price. Acquisition values are never added to funding.</li>
  </ul>
  <h3 id="m-rules">Rules you can switch</h3>
  <ul>
   <li><b>Companies in several categories.</b> "Main category" (the default) counts each company once, in the first category listed for it, so category totals add up to the real total. "Count in each" puts the company's full money, rounds and headcount in every category it serves, which shows reach but double-counts. Currently: ${S.rule==='main'?'main category':'count in each'}.</li>
   <li><b>Rounds of ${fm(OUTLIER)} or more.</b> A handful of very large rounds dominate some years (2024 in particular). "Leave out" drops them from totals and charts, except the mega-round table. Currently: ${S.out?'left out':'included'}.</li>
  </ul>
  <h3 id="m-caveats">Caveats</h3>
  <ul>
   <li><b>Uneven coverage by year.</b> The directory was first built from recent funding lists, so our history is dense only from ${DENSE_FROM}. Earlier years are shown lighter, as context. Comparisons are fair between ${DENSE_FROM} and later years only.</li>
   <li><b>${new Date().getFullYear()===+ASOF.slice(0,4)?`${ASOF.slice(0,4)} is year to date`:'The latest year may be incomplete'}</b>, and rounds are often announced months after they close.</li>
   <li><b>Date added is not founding date.</b> It is when a company entered this directory. New-entrant charts use the founded year instead, known for ${D.filter(x=>x.founded).length} of ${D.length} companies.</li>
   <li><b>Technology type.</b> Every company is in exactly one of three groups, so shares add up to 100%.
    <b>Robotics / Physical AI</b> (${tn(ROBO)} companies): its robots or autonomous machines do or move physical work, or it is a drone or scanning company that also works with robots. This group wins when a company is also AI.
    <b>AI</b> (${tn('AI')}): any other company that presents itself as using AI, machine learning, computer vision or generative tools. This is broad on purpose.
    <b>Non-AI</b> (${tn('Non-AI')}): everyone else.</li>
   <li><b>Investors.</b> ${pc(R.filter(e=>e.inv.length).length,R.length)} of rounds name their investors. Funder charts count only those rounds, and names are taken as announced, so a fund and its parent can appear separately. A round counts for every investor named in it, and dollars are the full round, because single cheques are rarely disclosed.</li>
   <li><b>Accelerators counted:</b> Y Combinator, Techstars, Antler, Entrepreneur First, Startmate, 500 Global, Plug and Play, Alchemist, Founders Factory, Pi Labs, URBAN-X, HAX, Station F, Creative Destruction Lab and MassChallenge.</li>
   <li><b>Places</b> use each company's headquarters as listed in the directory. Some list only a state or region, so they count for their country but not for a city.</li>
   <li><b>Time between rounds</b> uses events dated to at least the month. Time from founding uses years only.</li>
   <li><b>Small numbers.</b> A category with a few rounds can swing on one deal. Growth charts require at least ${MIN_ROUNDS} rounds, and medians marked * rest on fewer than 5 rounds with an amount, or on a year before ${DENSE_FROM}.</li>
  </ul>
  <h3 id="m-more">Data and corrections</h3>
  <p>Every figure is computed in your browser from the same data the directory uses: <a href="../companies.json">companies.json</a>, or the CSV files in the <a href="https://github.com/visheshvs/contech-landscape/tree/main/data">GitHub repo</a> (CC BY 4.0). Missing a company or a round? <a href="../#submit">Submit it</a> and it will be checked and added in the next weekly update.</p>`;
}


/* =========================================================
   PAGE: tabs, switches, tooltip, theme, section tracker, PDF
   ========================================================= */
function renderTabs(){
  $('#tabs').innerHTML=YEARS.map(y=>`<button type="button" role="tab" aria-selected="${y===S.year}" data-y="${y}" title="${y===+ASOF.slice(0,4)?'Year to date':y<DENSE_FROM+1?'First year with full records':'Full year'}">${y}</button>`).join('');
  document.querySelectorAll('[data-rule]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.rule===S.rule));
  document.querySelectorAll('[data-out]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.out==='1')===S.out));
  document.querySelectorAll('.view [data-view]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.view==='key')===S.key));
  const on=(S.rule==='each')+S.out;$('#opts summary').textContent=on?`Options (${on} on)`:'Options';
  $('#pdf').title=`Download the ${S.year} key points`;$('#pdf').href=`pdf/contech-landscape-${S.year}.pdf`;
}
function renderAll(){$('main').classList.toggle('key-view',S.key);renderTabs();renderYear();renderTrends();renderMethods();buildToc();writeURL()}

// a new year and the data switches keep the chart you are looking at; a new view goes to the top of the section you are in
const barLine=()=>{const b=$('#controls').getBoundingClientRect();return getComputedStyle($('#controls')).position==='sticky'?b.bottom:60};
function keepPlace(change){const line=barLine(),figs=()=>[...document.querySelectorAll('.fig')],before=figs(),i=before.findIndex(f=>f.getBoundingClientRect().bottom>line);
  const ids=before.slice(0,i+1).map(f=>f.id).reverse(),at=i<0?0:before[i].getBoundingClientRect().top;
  change();if(i<0)return;
  // a chart can be missing in another year: then use the one before it
  const g=ids.map(id=>document.getElementById(id)).find(Boolean);if(!g)return;const b=g.getBoundingClientRect(),same=g.id===ids[0]&&b.height+at>line+40;
  scrollBy({top:b.top-(same?at:line+14),behavior:'instant'})}
// from the trends or methods, a year opens the year report, because nothing there would change
function pickYear(y){const away=$('#trends-h').getBoundingClientRect().top<=barLine()+60;
  if(away){S.year=y;renderAll();$('#year-h').scrollIntoView()}else if(y!==S.year)keepPlace(()=>{S.year=y;renderAll()})}
function pickView(v){if((v==='key')===S.key)return;S.key=v==='key';
  const line=barLine()+60,past=$('#year-h').getBoundingClientRect().bottom<60,at=['methods-h','trends-h'].find(i=>$('#'+i).getBoundingClientRect().top<=line)||'year-h';
  renderAll();if(past)$('#'+at).scrollIntoView({behavior:'instant'})}
$('main').addEventListener('click',e=>{const b=e.target.closest('[data-y],[data-rule],[data-out],[data-view]');if(!b)return;
  if(b.dataset.y){pickYear(+b.dataset.y);return}
  if(b.dataset.view){pickView(b.dataset.view);return}
  keepPlace(()=>{if(b.dataset.rule)S.rule=b.dataset.rule;else S.out=b.dataset.out==='1';renderAll()})});
document.addEventListener('click',e=>{if(!$('#opts').contains(e.target))$('#opts').open=false});
$('#tabs').addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const i=YEARS.indexOf(S.year)+(e.key==='ArrowRight'?1:-1);
  if(YEARS[i]){pickYear(YEARS[i]);$(`#tabs [data-y="${S.year}"]`).focus({preventScroll:true})}});
$('#trends').addEventListener('click',e=>{const b=e.target.closest('[data-seg="a1"] button');if(!b)return;a1mode=b.dataset.v;renderTrends();buildToc()});

// tooltip
const tip=$('#tip');
document.addEventListener('mouseover',e=>{const t=e.target.closest('[data-tip]');if(!t){tip.hidden=true;return}tip.innerHTML=t.dataset.tip;tip.hidden=false});
document.addEventListener('mousemove',e=>{if(tip.hidden)return;tip.style.left=Math.min(e.clientX+14,innerWidth-300)+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-tip.offsetHeight-8)+'px'});

// theme, as on the guide page
const SUN=$('#favicon').getAttribute('href'),MOON="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%232c2a25'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23f1efe6'/%3E%3C/svg%3E";
$('#theme').onclick=()=>{const dark=root.dataset.theme!=='dark';root.dataset.theme=dark?'dark':'light';$('#favicon').href=dark?MOON:SUN;$('#theme').setAttribute('aria-pressed',dark)};

// The PDF button downloads the key points PDF made by report-pdf/build.py. Printing the page itself keeps the year report and methods.
let oldTitle=document.title;
addEventListener('beforeprint',()=>{oldTitle=document.title;document.title=`ConTech-Landscape-${S.year}-report`});
addEventListener('afterprint',()=>{document.title=oldTitle});

// section tracker, rebuilt after each render
const toc=$('#toc'),dashes=$('#toc-dashes'),panel=$('#toc-panel');let heads=[];
function buildToc(){
  heads=[...document.querySelectorAll('main h2, main .fig > h3')].filter(h=>h.id&&!h.closest('[hidden]'));
  dashes.innerHTML='';panel.innerHTML='';
  heads.forEach(h=>{const sub=h.tagName==='H3'?'sub':'';const i=document.createElement('i');i.className=sub;dashes.append(i);
    const a=document.createElement('a');a.href='#'+h.id;a.className=sub;
    a.textContent=[...h.childNodes].filter(n=>!n.classList?.contains('idx')).map(n=>n.textContent).join('');panel.append(a)});
  spy();
}
const openToc=v=>{toc.classList.toggle('open',v);dashes.setAttribute('aria-expanded',v)};
toc.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')openToc(true)});
toc.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')openToc(false)});
dashes.onclick=()=>openToc(!toc.classList.contains('open'));
panel.onclick=e=>{if(e.target.closest('a')){openToc(false);document.activeElement.blur()}};
document.addEventListener('click',e=>{if(!toc.contains(e.target))openToc(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){openToc(false);$('#opts').open=false;tip.hidden=true}});
function spy(){
  const bar=$('#controls').getBoundingClientRect(),line=getComputedStyle($('#controls')).position==='sticky'&&bar.top<=53&&bar.bottom>53?bar.bottom+45:140;
  let cur=-1;heads.forEach((h,i)=>{if(h.getBoundingClientRect().top<=line)cur=i});
  if(innerHeight+scrollY>=document.body.scrollHeight-4)cur=heads.length-1;
  [dashes,panel].forEach(l=>[...l.children].forEach((c,i)=>c.classList.toggle('on',i===cur)));
  const sec=cur<0?'':heads[cur].dataset.sec||heads[cur].closest('section')?.id||'';
  document.querySelectorAll('.top nav a[data-sec]').forEach(a=>a.toggleAttribute('aria-current',a.dataset.sec===sec));
  // the trends are the same for every year, so the bar marks Trends there instead of the year
  $('#controls').classList.toggle('in-trends',sec==='trends');$('.tabs>a').toggleAttribute('aria-current',sec==='trends');
}
addEventListener('scroll',spy,{passive:true});

/* ---------- go ---------- */
readURL();
fetch('../companies.json').then(r=>r.json()).then(d=>{
  prep(d);
  $('#dated').innerHTML=`<b>Data as of ${longDate(ASOF)}.</b> Posted on ${longDate(POSTED)}. Every figure is computed live from the directory's ${nf(D.length)} companies and ${nf(EV.length)} funding events, so it changes with each weekly update. Pick a year below; multi-year trends and methods follow.`;
  renderAll();
  if(location.hash)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}))
}).catch(err=>{$('#dated').textContent='Could not load the directory data. '+err.message});
})();
