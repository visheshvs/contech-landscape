/* The investor page. Two views, both built in the browser from ../companies.json:
   the list (?q=search) and one investor (?investor=Name). */
(function(){
'use strict';
const $=s=>document.querySelector(s),root=document.documentElement;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pl=(n,w,many)=>`${n.toLocaleString('en')} ${n===1?w:many||w+'s'}`;
const PAGE=50,NAMES=6;            // investors per step of the list, and companies named in one row
const TITLE=document.title;
let INV=[],BY=new Map(),named=0,deals=0,shown=PAGE;

/* ---------- data ---------- */
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const when=d=>{const [y,m]=String(d||'').split('-');return !y?'Date unknown':m?`${MONTHS[m-1]} ${y}`:y};
const money=v=>v==null?'':v>=1e9?`$${+(v/1e9).toFixed(2)}B`:v>=1e6?`$${+(v/1e6).toFixed(1)}M`:`$${Math.round(v/1e3)}K`;
const roundName=e=>e.type==='PE / majority investment'?'Majority investment':e.round||e.type;
function build(D){
  const aka=new Map();            // other spellings, so a search for "a16z" finds Andreessen Horowitz
  for(const [from,to] of Object.entries(INV_ALIAS))aka.set(to,(aka.get(to)||'')+' '+from);
  for(const x of D)for(const e of x.funding_events||[]){
    if(e.type==='Acquisition'||e.type==='IPO / listing')continue;
    deals++;const names=investorsOf(e);if(names.length)named++;
    for(const n of names){
      if(!BY.has(n))BY.set(n,{n,deals:[]});
      BY.get(n).deals.push({co:x.company,cat:(x.category||[])[0]||'',date:e.date||'',round:roundName(e),usd:e.amount_usd});
    }
  }
  INV=[...BY.values()];
  for(const o of INV){
    o.deals.sort((a,b)=>b.date.localeCompare(a.date)||a.co.localeCompare(b.co));
    o.cos=[...new Set(o.deals.map(d=>d.co))];   // most recently backed first
    o.find=[o.n,aka.get(o.n)||'',...o.cos].join(' ').toLowerCase();
  }
  INV.sort((a,b)=>b.deals.length-a.deals.length||b.cos.length-a.cos.length||b.deals[0].date.localeCompare(a.deals[0].date)||a.n.localeCompare(b.n));
}

/* ---------- views ---------- */
const slug=t=>String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');   // same as the home page, which opens a company by this short name
const coLink=c=>`<a href="../?company=${slug(c)}">${esc(c)}</a>`;
const invURL=n=>'?investor='+encodeURIComponent(n);
const params=()=>new URLSearchParams(location.search);
function listView(){
  $('#view').innerHTML=`<p class="lead">${INV.length.toLocaleString('en')} investors have backed companies in the directory. The most active come first.</p>
    <label class="find"><span class="label">Search</span><input id="q" type="search" placeholder="Investor or company…" autocomplete="off"></label>
    <p class="label count" id="count" role="status"></p>
    <table><thead><tr><th>Investor</th><th class="n">Rounds</th><th class="n">Companies</th><th>Who they backed</th><th>Latest round</th></tr></thead><tbody id="rows"></tbody></table>
    <p class="more-row"><button type="button" class="btn" id="more">Show more</button></p>`;
  $('#q').value=params().get('q')||'';
  $('#q').oninput=()=>{const q=$('#q').value.trim();shown=PAGE;history.replaceState(null,'',q?'?q='+encodeURIComponent(q):location.pathname);rows()};
  $('#more').onclick=()=>{const from=shown;shown+=PAGE;rows();$('#rows').children[from]?.querySelector('a').focus({preventScroll:true})};
  rows();
}
function rows(){
  const q=$('#q').value.trim().toLowerCase(),hit=q?INV.filter(o=>o.find.includes(q)):INV,part=hit.slice(0,shown);
  $('#count').textContent=hit.length?`Showing ${part.length.toLocaleString('en')} of ${hit.length.toLocaleString('en')}`:'';
  $('#more').hidden=hit.length<=shown;
  $('#rows').innerHTML=part.map(o=>{
    // the companies that match the search are named first, so it is clear why a row is here
    const cos=q?[...o.cos].sort((a,b)=>b.toLowerCase().includes(q)-a.toLowerCase().includes(q)):o.cos,most=cos.length===NAMES+1?NAMES+1:NAMES,rest=cos.length-most,d=o.deals[0];   // never "and 1 more"
    return `<tr><td class="nm"><a data-inv href="${esc(invURL(o.n))}">${esc(o.n)}</a></td>
      <td class="n" data-u="${o.deals.length===1?'round':'rounds'}">${o.deals.length}</td><td class="n" data-u="${o.cos.length===1?'company':'companies'}">${o.cos.length}</td>
      <td class="cos">${cos.slice(0,most).map(coLink).join(', ')}${rest>0?` <a class="more" data-inv href="${esc(invURL(o.n))}">and ${rest} more</a>`:''}</td>
      <td class="when" data-h="Latest:">${esc(when(d.date))}<span class="sub">${esc(d.round)}</span></td></tr>`}).join('')
    ||'<tr><td colspan="5">No investor or company matches this search.</td></tr>';
}
function oneView(n){
  const o=BY.get(invName(n));
  if(!o){$('#view').innerHTML=`<p class="lead">${esc(n)} is not in the list.</p><p><a data-inv href="./">See all investors</a></p>`;return}
  document.title=`${o.n}: construction tech investments | ConTech Landscape`;
  $('#view').innerHTML=`<div class="one"><a data-inv href="./">← All investors</a>
    <h2 id="name" tabindex="-1">${esc(o.n)}</h2>
    <p class="lead">Joined ${pl(o.deals.length,'round')} in ${pl(o.cos.length,'company','companies')}.</p>
    <a class="btn" href="../?co=${o.cos.map(encodeURIComponent).join('~')}#directory">${o.cos.length===1?'See it':'See them'} in the directory</a>
    <table><thead><tr><th>Company</th><th>Round</th><th>Date</th><th class="n">Round size</th></tr></thead><tbody>${o.deals.map(d=>`<tr><td class="nm">${coLink(d.co)}<span class="sub" style="font-weight:300">${esc(d.cat)}</span></td><td>${esc(d.round)}</td><td>${esc(when(d.date))}</td><td class="n" data-u="${money(d.usd)?'in total':''}">${money(d.usd)||'Undisclosed'}</td></tr>`).join('')}</tbody></table></div>`;
}
function show(){
  const n=params().get('investor');document.title=TITLE;
  if(n)oneView(n);else listView();
  $('#note').hidden=false;
  $('#note').innerHTML=(n?'Round sizes are totals, not what each investor put in. ':'')+`Investors are named for ${named} of ${deals} rounds, so this list is not complete. Names are taken as announced, so a fund and its parent can appear separately. Loans and majority buyouts are included here but not in the year-end report.`;
}

/* links between the two views stay on the page, so Back returns to the same search and place */
document.addEventListener('click',e=>{const a=e.target.closest('a[data-inv]');
  if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();history.pushState(null,'',a.href);show();scrollTo({top:0,behavior:'instant'});$('#name')?.focus({preventScroll:true})});
addEventListener('popstate',show);

/* ---------- light and dark, shared by every page ---------- */
const SUN=$('#favicon').getAttribute('href'),MOON="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%232c2a25'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23f1efe6'/%3E%3C/svg%3E";
function setTheme(dark){root.dataset.theme=dark?'dark':'light';$('#favicon').href=dark?MOON:SUN;$('#theme').setAttribute('aria-pressed',dark)}
setTheme(root.dataset.theme==='dark');
$('#theme').onclick=()=>{const d=root.dataset.theme!=='dark';try{localStorage.setItem('contech-theme',d?'dark':'light')}catch(e){}setTheme(d)};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>{let s=null;try{s=localStorage.getItem('contech-theme')}catch(_){}if(!s)setTheme(e.matches)});
addEventListener('storage',e=>{if(e.key==='contech-theme'&&e.newValue)setTheme(e.newValue==='dark')});

fetch('../companies.json').then(r=>r.json()).then(D=>{build(D);show()})
  .catch(()=>{$('#view').innerHTML='<p class="lead">The data did not load. Please reload the page.</p>'});
})();
