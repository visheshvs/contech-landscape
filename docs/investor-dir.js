/* The Investors tab of the directory and the investor panel. Runs after viz.js and shares its panel.
   The page filters (category, phase and so on) apply here too: an investor then counts only the companies that match. */
const INV_PAGE=50,INV_NAMES=5;      // investors per step of the list, and companies named in one row
let INV_ALL=[],INV_BY=new Map(),INV_LOGOS=new Set(),INV_SITE={},invShown=INV_PAGE,invSort='rounds',invDir=-1;
const invLogo=(o,big)=>INV_LOGOS.has(o.id)
  ?`<span class="lg${big?' big':''}"><img src="logos/investors/${o.id}.webp" alt="" width="128" height="128" loading="lazy" decoding="async"></span>`
  :`<span class="lg fb${big?' big':''}" aria-hidden="true">${esc(initials(o.n))}</span>`;
const coBtn=x=>`<button type="button" class="lnk" data-co="${esc(slug(x.company))}">${esc(x.company)}</button>`;
const invPl=(n,w,many)=>`${n.toLocaleString('en')} ${n===1?w:many||w+'s'}`;

/* ---------- tabs ---------- */
function showTab(){
  const inv=S.tab==='investors';
  document.querySelectorAll('#dtabs [role="tab"]').forEach(b=>{const on=(b.dataset.tab==='investors')===inv;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  $('#pane-co').hidden=inv;$('#pane-inv').hidden=!inv;$('#q-co').hidden=inv;$('#q-inv').hidden=!inv;
  $('#dir-sub-co').hidden=inv;$('#dir-sub-inv').hidden=!inv;
}
function setTab(t){S.tab=t==='investors'?t:'';writeURL();showTab();render()}
$('#dtabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)setTab(b.dataset.tab)});
$('#dtabs').addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();setTab(S.tab==='investors'?'companies':'investors');$('#dtabs [aria-selected="true"]').focus()});

/* ---------- table ---------- */
const INV_KEY={name:o=>o.n.toLowerCase(),rounds:o=>o.deals.length,total:o=>o.total,latest:o=>o.deals[0].date};
function renderInvestors(f){
  const filtered=f.length<D.length,list=filtered?buildInvestors(f):INV_ALL,q=S.iq.trim().toLowerCase();
  const hit=q?list.filter(o=>o.find.includes(q)):[...list],k=INV_KEY[invSort];
  if(invSort!=='rounds'||invDir>0)hit.sort((a,b)=>{const p=k(a),r=k(b);
    if(!p!==!r)return !p-!r;                                      // undisclosed totals and unknown dates stay last
    return (p<r?-1:p>r?1:0)*invDir});
  const part=hit.slice(0,invShown);
  $('#tab-n-co').textContent=f.length;$('#tab-n-inv').textContent=list.length.toLocaleString('en');
  if(S.tab!=='investors')return;
  $('#count').textContent=hit.length?`Showing ${part.length.toLocaleString('en')} of ${invPl(hit.length,'investor')}${filtered?`, counting only the ${invPl(f.length,'company','companies')} that match the filters`:''}`:'';
  $('#clear').hidden=!filtered&&!q;
  $('#inv-more').hidden=hit.length<=invShown;
  document.querySelectorAll('th[data-ik]').forEach(th=>{const on=th.dataset.ik===invSort;th.querySelector('.arr')?.remove();
    th.setAttribute('aria-sort',on?(invDir>0?'ascending':'descending'):'none');
    if(on)th.insertAdjacentHTML('beforeend',`<span class="arr"> ${invDir>0?'↑':'↓'}</span>`)});
  $('#inv-rows').innerHTML=part.map(o=>{
    // companies that match the search come first, so it is clear why a row is here
    const xs=q?[...o.xs].sort((a,b)=>b.company.toLowerCase().includes(q)-a.company.toLowerCase().includes(q)):o.xs;
    const most=xs.length===INV_NAMES+1?INV_NAMES+1:INV_NAMES,rest=xs.length-most,site=safeUrl(INV_SITE[o.id]),d=o.deals[0];
    return `<tr>
    <td class="co"><div class="coh">${invLogo(o)}<div class="con"><button type="button" class="coname" data-inv="${esc(o.id)}">${esc(o.n)}</button>${site?`<span class="links"><a href="${esc(site)}" target="_blank" rel="noopener">Website ↗</a></span>`:''}</div></div></td>
    <td class="desc">${xs.slice(0,most).map(coBtn).join(', ')}${rest>0?` <button type="button" class="lnk more" data-inv="${esc(o.id)}">and ${rest} more</button>`:''}<br><span class="label">${invPl(o.xs.length,'company','companies')}</span></td>
    <td data-h="Invests in">${o.cats.slice(0,3).map(([c])=>`<span class="tag">${esc(c)}</span>`).join('')}</td>
    <td data-h="Stages">${o.stages.slice(0,3).map(([s])=>`<span class="tag s">${esc(s)}</span>`).join('')}</td>
    <td data-h="Rounds">${o.deals.length}</td>
    <td data-h="Total round size">${invTotal(o)||'<span class="label">Undisclosed</span>'}</td>
    <td data-h="Latest">${esc(invWhen(d.date))}<br><span class="label">${esc(d.stage)}</span></td></tr>`}).join('')
    ||'<tr><td colspan="7" class="label" style="padding:28px 0">No investors match. <button class="clear label" onclick="document.getElementById(\'clear\').click()">Clear filters</button></td></tr>';
}
document.querySelectorAll('th[data-ik]').forEach(th=>{th.onclick=()=>{const k=th.dataset.ik;invDir=invSort===k?-invDir:k==='name'?1:-1;invSort=k;render()}});
$('#iq').addEventListener('input',e=>{S.iq=e.target.value;invShown=INV_PAGE;writeURL();render()});
$('#inv-more').onclick=()=>{const from=invShown;invShown+=INV_PAGE;render();$('#inv-rows').children[from]?.querySelector('.coname').focus({preventScroll:true})};

/* ---------- panel ---------- */
const shareURL=o=>new URL('investors/?investor='+o.id,location.origin+location.pathname).href;
function openInvestor(id,push=true){
  const o=INV_BY.get(id)||INV_BY.get(INV_SLUG(invName(id)));if(!o)return;
  const site=safeUrl(INV_SITE[o.id]),pals=invTally(o.deals.flatMap(d=>d.with)).filter(p=>p[1]>1).slice(0,5),d=o.deals[0];
  panelStart({investor:o.id},push);
  const drawer=$('#drawer');
  drawer.innerHTML=`<button type="button" class="x" aria-label="Close">✕</button>
    ${panelBack()}<span class="label">Investor profile</span>
    ${invLogo(o,true)}
    <h2 id="dr-name">${esc(o.n)}</h2>
    <p class="desc">Joined ${invPl(o.deals.length,'round')} in ${invPl(o.xs.length,'company','companies')}${d.date?`. Latest: ${esc(d.co)}, ${esc(invWhen(d.date))}`:''}.</p>
    <dl>
      <dt>Total round size</dt><dd>${invTotal(o)||'Not disclosed'}${o.total?'<br><span class="label">Full size of the rounds they joined, not their own share</span>':''}</dd>
      <dt>Invests in</dt><dd>${o.cats.map(([c,n])=>`<button type="button" class="tag tagbtn" data-k="cat" data-v="${esc(c)}">${esc(c)} ${n}</button>`).join('')}</dd>
      <dt>Stages</dt><dd>${o.stages.map(([s,n])=>`<span class="tag s">${esc(s)} ${n}</span>`).join('')}</dd>
      ${pals.length?`<dt>Often with</dt><dd>${pals.map(([n,c])=>`<button type="button" class="lnk" data-inv="${esc(INV_SLUG(n))}">${esc(n)}</button> <span class="label">${c} rounds</span>`).join('<br>')}</dd>`:''}
      <dt>Investments</dt><dd><ol class="fh">${o.deals.map(d=>`<li><span class="fh-d label">${esc(invWhen(d.date))}</span>${coBtn(d.x)}<br><span class="fh-w">${esc(d.round)}${d.usd?` · ${invMoney(d.usd)} round`:''}</span></li>`).join('')}</ol></dd>
    </dl>
    <div class="links">${site?`<a class="btn primary" href="${esc(site)}" target="_blank" rel="noopener">Website ↗</a>`:''}<button type="button" class="btn" id="inv-share">Copy link</button><a class="btn" href="investors/?investor=${esc(o.id)}">Full page</a></div>`;
  panelOpen();
  $('#inv-share').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(shareURL(o));b.textContent='Link copied'}catch(_){prompt('Copy this link',shareURL(o))}setTimeout(()=>{b.textContent='Copy link'},2000)};
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-inv]');if(el){e.preventDefault();openInvestor(el.dataset.inv)}});

/* ---------- start: called once the company data is in ---------- */
function initInvestors(){
  INV_ALL=buildInvestors(D);INV_BY=new Map(INV_ALL.map(o=>[o.id,o]));
  $('#iq').value=S.iq;showTab();
  const get=(u,none)=>fetch(u).then(r=>r.ok?r.json():none).catch(()=>none);
  Promise.all([get('investors.json',[]),get('logos/investors/manifest.json',[])]).then(([sites,logos])=>{
    INV_SITE=Object.fromEntries(sites.map(s=>[INV_SLUG(s.name),s.website]));INV_LOGOS=new Set(logos);
    if(S.tab==='investors')render();
    if(S.investor)openInvestor(S.investor,false)});
}
