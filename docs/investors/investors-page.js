/* One investor on a page of its own, for sharing: ?investor=short-name (a full name works too).
   The list of investors is a tab of the directory on the home page. Company names open the same side panel as there. */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(String(u??'').trim())?String(u).trim():'';
// used by the company panel (company.js)
const PHASES=['Planning & Feasibility','Design','Preconstruction','Construction','Operations'],isNew=()=>false;
(function(){
'use strict';
const root=document.documentElement,pl=(n,w,many)=>`${n.toLocaleString('en')} ${n===1?w:many||w+'s'}`;
const LIST='../?tab=investors#directory',ask=new URLSearchParams(location.search).get('investor');
if(!ask){location.replace(LIST);return}

const STAGE=['Pre-seed','Seed','Series A','Series B','Series C+','Buyout','Loan','Other round'];
const KEY={company:d=>d.co.toLowerCase(),round:d=>STAGE.indexOf(d.stage)+1,date:d=>d.date,size:d=>d.usd||0};
let sortK='date',dir=-1,deals=[];
function rows(){
  const k=KEY[sortK];
  // rounds with no date or no published size stay last
  deals.sort((a,b)=>{const p=k(a),q=k(b);return !p!==!q?!p-!q:(p<q?-1:p>q?1:0)*dir||b.date.localeCompare(a.date)});
  sortHeads(document.querySelectorAll('th[data-k]'),sortK,dir);
  $('#deals').innerHTML=deals.map(d=>`<tr><td class="nm"><a href="../?company=${INV_SLUG(d.co)}" data-co="${INV_SLUG(d.co)}">${esc(d.co)}</a><span class="sub">${esc((d.x.category||[])[0]||'')}</span></td><td>${esc(d.round)}</td><td>${esc(invWhen(d.date))}</td><td class="n" data-u="${d.usd?'in total':''}">${invMoney(d.usd)||'Undisclosed'}</td></tr>`).join('');
}

function show(D,sites,logos,coLogos){
  const all=buildInvestors(D,sites),id=INV_SLUG(invName(ask)),o=all.find(o=>o.id===id);
  if(!o){$('#view').innerHTML=`<h1>Investors</h1><p class="lead">${esc(ask)} is not in the list.</p><p><a href="${LIST}">See all investors</a></p>`;return}
  const web=safeUrl(o.site),many=o.xs.length>1;deals=o.deals;
  document.title=`${o.n}: construction tech investments | ConTech Landscape`;
  $('#view').innerHTML=`<p class="back"><a href="${LIST}">← All investors</a></p>
    <div class="who">${logos.includes(id)?`<img src="../logos/investors/${id}.webp" alt="" width="72" height="72">`:''}<h1>${esc(o.n)}</h1></div>
    ${invAbout(o)?`<p class="label">${esc(invAbout(o))}</p>`:''}
    <p class="lead">${deals.length?`Joined ${pl(deals.length,'round')} in ${pl(o.xs.length,'construction tech company','construction tech companies')}.${o.total?` Together, those rounds raised ${o.floor?'at least ':''}${invMoney(o.total)}.`:''}`:'No rounds in this directory name this investor yet.'}</p>
    <p class="acts">${deals.length?`<a class="btn" href="../?co=${o.xs.map(x=>encodeURIComponent(x.company)).join('~')}#directory">See ${many?'them':'it'} in the directory</a>`:''}${web?`<a class="btn" href="${esc(web)}" target="_blank" rel="noopener">Website ↗</a>`:''}</p>
    ${deals.length?'<table><thead><tr><th data-k="company">Company</th><th data-k="round">Round</th><th data-k="date">Date</th><th class="n" data-k="size">Round size</th></tr></thead><tbody id="deals"></tbody></table>':''}`;
  if(!deals.length)return;
  rows();
  document.querySelectorAll('th[data-k]').forEach(th=>th.onclick=()=>{const k=th.dataset.k;dir=sortK===k?-dir:k==='company'||k==='round'?1:-1;sortK=k;rows()});
  $('#note').hidden=false;
  $('#note').textContent='Round sizes are totals, not what each investor put in. Not every round names its investors, so this list may not be complete.';

  /* company panel: a dialog, so the browser handles focus and the Escape key */
  const box=$('#panel'),byCo=new Map(D.map(x=>[INV_SLUG(x.company),x]));
  const close=()=>{box.classList.remove('open');setTimeout(()=>box.close(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:280)};
  $('#deals').addEventListener('click',e=>{const a=e.target.closest('[data-co]'),x=a&&byCo.get(a.dataset.co);
    if(!x||e.metaKey||e.ctrlKey||e.shiftKey)return;                // those keys open the link in a new tab, as usual
    e.preventDefault();x.fu=fundingOf(x);
    box.innerHTML=companyPanel(x,coLogos.includes(a.dataset.co)?`<span class="lg big"><img src="../logos/${a.dataset.co}.webp" alt="" width="128" height="128"></span>`:'');
    box.showModal();box.scrollTop=0;requestAnimationFrame(()=>box.classList.add('open'))});
  box.addEventListener('cancel',e=>{e.preventDefault();close()});
  box.addEventListener('click',e=>{
    if(e.target===box&&e.clientX<box.getBoundingClientRect().left||e.target.closest('.x'))return close();
    const t=e.target.closest('.tagbtn'),n=e.target.closest('[data-inv]');
    if(t)location.href=`../?${t.dataset.k}=${encodeURIComponent(t.dataset.v)}#directory`;
    if(n)n.dataset.inv===id?close():location.href='?investor='+n.dataset.inv});
}

/* ---------- light and dark, shared by every page ---------- */
const SUN=$('#favicon').getAttribute('href'),MOON="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%232c2a25'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23f1efe6'/%3E%3C/svg%3E";
function setTheme(dark){root.dataset.theme=dark?'dark':'light';$('#favicon').href=dark?MOON:SUN;$('#theme').setAttribute('aria-pressed',dark)}
setTheme(root.dataset.theme==='dark');
$('#theme').onclick=()=>{const d=root.dataset.theme!=='dark';try{localStorage.setItem('contech-theme',d?'dark':'light')}catch(e){}setTheme(d)};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>{let s=null;try{s=localStorage.getItem('contech-theme')}catch(_){}if(!s)setTheme(e.matches)});
addEventListener('storage',e=>{if(e.key==='contech-theme'&&e.newValue)setTheme(e.newValue==='dark')});

const get=(u,none)=>fetch(u).then(r=>r.ok?r.json():none).catch(()=>none);
Promise.all([fetch('../companies.json').then(r=>r.json()),get('../investors.json',[]),get('../logos/investors/manifest.json',[]),get('../logos/manifest.json',[])]).then(a=>show(...a))
  .catch(()=>{$('#view').innerHTML='<p class="lead">The data did not load. Please reload the page.</p>'});
})();
