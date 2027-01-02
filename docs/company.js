/* Reads a company's funding history and writes its side panel. Shared by the home page, the report and the investor page. Also writes the investor side panel.
   Relies on globals from the page: $, esc, safeUrl, PHASES and isNew; and on investors.js. */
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
const totalText=f=>f.total?`${f.partial?'At least ':''}${fmtUSD(f.total)}`:'';

/* ---------- side panel: everything about one company ---------- */
function companyPanel(x,logo,back=''){
  const f=x.fu,tags=(a,k)=>(a||[]).map(v=>k?`<button type="button" class="tag tagbtn" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`:`<span class="tag s">${esc(v)}</span>`).join('');
  return `<button type="button" class="x" aria-label="Close">✕</button>
    ${back}<span class="label">Company profile${isNew(x)?' · <span class="new">NEW</span>':''}</span>
    ${logo}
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
}
function evItem(e){
  const who=investorsOf(e).map(n=>`<button type="button" class="lnk" data-inv="${esc(INV_SLUG(n))}">${esc(n)}</button>`).join(', '),src=safeUrl(e.source);
  const usd=e.usd&&e.currency&&e.currency!=='USD'?` <span class="label">≈ ${fmtUSD(e.usd)}</span>`:'';
  return `<li class="${e.deal?'deal':''}"><span class="fh-d label">${e.date?esc(fmtMon(e.date)||e.date):'Date unknown'}</span><b>${esc(evName(e))}</b>${e.amount!=null?' · '+esc(fmtAmt(e.amount,e.currency))+usd:''}${who?`<br><span class="fh-w">${who}</span>`:''}${e.note?`<br><span class="fh-w">${esc(e.note)}</span>`:''}${src?` <a href="${esc(src)}" target="_blank" rel="noopener">Source ↗</a>`:''}</li>`;
}

/* ---------- side panel: one investor ---------- */
const coBtn=x=>`<button type="button" class="lnk" data-co="${esc(INV_SLUG(x.company))}">${esc(x.company)}</button>`;
const invPl=(n,w,many)=>`${n.toLocaleString('en')} ${n===1?w:many||w+'s'}`;
// home is the way to the home page from the page that shows the panel
function investorPanel(o,logo,back='',home=''){
  const site=safeUrl(o.site),pals=invTally(o.deals.flatMap(d=>d.with)).filter(p=>p[1]>1).slice(0,5),d=o.deals[0];
  return `<button type="button" class="x" aria-label="Close">✕</button>
    ${back}<span class="label">Investor profile</span>
    ${logo}
    <h2 id="dr-name">${esc(o.n)}</h2>
    <p class="desc">${d?`Joined ${invPl(o.deals.length,'round')} in ${invPl(o.xs.length,'company','companies')}${d.date?`. Latest: ${esc(d.co)}, ${esc(invWhen(d.date))}`:''}.`:'No rounds in the directory name this investor yet.'}</p>
    <dl>
      ${o.type?`<dt>Type</dt><dd>${esc(o.type)}</dd>`:''}
      ${o.hq?`<dt>Headquarters</dt><dd>${esc(o.hq)}</dd>`:''}
      ${d?`<dt>Total round size</dt><dd>${invTotal(o)||'Not disclosed'}${o.total?'<br><span class="label">Full size of the rounds they joined, not their own share</span>':''}</dd>
      <dt>Invests in</dt><dd>${o.cats.map(([c,n])=>`<button type="button" class="tag tagbtn" data-k="cat" data-v="${esc(c)}">${esc(c)} ${n}</button>`).join('')}</dd>
      <dt>Stages</dt><dd>${o.stages.map(([s,n])=>`<span class="tag s">${esc(s)} ${n}</span>`).join('')}</dd>
      ${pals.length?`<dt>Often with</dt><dd>${pals.map(([n,c])=>`<button type="button" class="lnk" data-inv="${esc(INV_SLUG(n))}">${esc(n)}</button> <span class="label">${c} rounds</span>`).join('<br>')}</dd>`:''}
      <dt>Investments</dt><dd><ol class="fh">${o.deals.map(d=>`<li><span class="fh-d label">${esc(invWhen(d.date))}</span>${coBtn(d.x)}<br><span class="fh-w">${esc(d.round)}${d.usd?` · ${invMoney(d.usd)} round`:''}</span></li>`).join('')}</ol></dd>`:''}
    </dl>
    <div class="links">${site?`<a class="btn primary" href="${esc(site)}" target="_blank" rel="noopener">Website ↗</a>`:''}<button type="button" class="btn" data-share="${esc(new URL(`${home}investors/?investor=${o.id}`,location.origin+location.pathname).href)}">Copy link</button><a class="btn" href="${home}investors/?investor=${esc(o.id)}">Full page</a></div>`;
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-share]');if(!b)return;
  try{await navigator.clipboard.writeText(b.dataset.share);b.textContent='Link copied'}catch(_){prompt('Copy this link',b.dataset.share)}
  setTimeout(()=>{b.textContent='Copy link'},2000)});
