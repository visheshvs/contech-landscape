/* One investor on a page of its own, for sharing: ?investor=short-name (a full name works too).
   The list of investors is a tab of the directory on the home page. */
(function(){
'use strict';
const $=s=>document.querySelector(s),root=document.documentElement;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pl=(n,w,many)=>`${n.toLocaleString('en')} ${n===1?w:many||w+'s'}`;
const LIST='../?tab=investors#directory',ask=new URLSearchParams(location.search).get('investor');
if(!ask){location.replace(LIST);return}
const site=u=>/^https?:\/\//i.test(u||'')?u:'';

function show(D,sites,logos){
  const all=buildInvestors(D),id=INV_SLUG(invName(ask)),o=all.find(o=>o.id===id);
  if(!o){$('#view').innerHTML=`<h1>Investors</h1><p class="lead">${esc(ask)} is not in the list.</p><p><a href="${LIST}">See all investors</a></p>`;return}
  const web=site(sites.find(s=>INV_SLUG(s.name)===id)?.website),many=o.xs.length>1;
  document.title=`${o.n}: construction tech investments | ConTech Landscape`;
  $('#view').innerHTML=`<p class="back"><a href="${LIST}">← All investors</a></p>
    <div class="who">${logos.includes(id)?`<img src="../logos/investors/${id}.webp" alt="" width="72" height="72">`:''}<h1>${esc(o.n)}</h1></div>
    <p class="lead">Joined ${pl(o.deals.length,'round')} in ${pl(o.xs.length,'construction tech company','construction tech companies')}.${o.total?` Together, those rounds raised ${o.floor?'at least ':''}${invMoney(o.total)}.`:''}</p>
    <p class="acts"><a class="btn" href="../?co=${o.xs.map(x=>encodeURIComponent(x.company)).join('~')}#directory">See ${many?'them':'it'} in the directory</a>${web?`<a class="btn" href="${esc(web)}" target="_blank" rel="noopener">Website ↗</a>`:''}</p>
    <table><thead><tr><th>Company</th><th>Round</th><th>Date</th><th class="n">Round size</th></tr></thead><tbody>${o.deals.map(d=>`<tr><td class="nm"><a href="../?company=${INV_SLUG(d.co)}">${esc(d.co)}</a><span class="sub">${esc((d.x.category||[])[0]||'')}</span></td><td>${esc(d.round)}</td><td>${esc(invWhen(d.date))}</td><td class="n" data-u="${d.usd?'in total':''}">${invMoney(d.usd)||'Undisclosed'}</td></tr>`).join('')}</tbody></table>`;
  $('#note').hidden=false;
  $('#note').textContent='Round sizes are totals, not what each investor put in. Not every round names its investors, so this list may not be complete.';
}

/* ---------- light and dark, shared by every page ---------- */
const SUN=$('#favicon').getAttribute('href'),MOON="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%232c2a25'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23f1efe6'/%3E%3C/svg%3E";
function setTheme(dark){root.dataset.theme=dark?'dark':'light';$('#favicon').href=dark?MOON:SUN;$('#theme').setAttribute('aria-pressed',dark)}
setTheme(root.dataset.theme==='dark');
$('#theme').onclick=()=>{const d=root.dataset.theme!=='dark';try{localStorage.setItem('contech-theme',d?'dark':'light')}catch(e){}setTheme(d)};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>{let s=null;try{s=localStorage.getItem('contech-theme')}catch(_){}if(!s)setTheme(e.matches)});
addEventListener('storage',e=>{if(e.key==='contech-theme'&&e.newValue)setTheme(e.newValue==='dark')});

const get=(u,none)=>fetch(u).then(r=>r.ok?r.json():none).catch(()=>none);
Promise.all([fetch('../companies.json').then(r=>r.json()),get('../investors.json',[]),get('../logos/investors/manifest.json',[])]).then(a=>show(...a))
  .catch(()=>{$('#view').innerHTML='<p class="lead">The data did not load. Please reload the page.</p>'});
})();
