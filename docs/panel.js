/* Company and investor side panels for the report and the investor page. The home page has its own, tied to its filters.
   Load after investors.js and before company.js, then call sidePanel(companies). Any link with data-co or data-inv opens a panel. */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https?:\/\//i.test(String(u??'').trim())?String(u).trim():'';
// used by the company panel (company.js)
const PHASES=['Planning & Feasibility','Design','Preconstruction','Construction','Operations'],isNew=()=>false;
const getJSON=(u,none)=>fetch(u).then(r=>r.ok?r.json():none).catch(()=>none);
// investor details, investor logos and company logos; read when the first panel opens
const panelData=()=>Promise.all([getJSON('../investors.json',[]),getJSON('../logos/investors/manifest.json',[]),getJSON('../logos/manifest.json',[])]);

/* a dialog, so the browser handles focus and the Escape key */
function sidePanel(D,load=panelData){
  const box=document.createElement('dialog');box.className='drawer';box.setAttribute('aria-labelledby','dr-name');document.body.append(box);
  const byCo=new Map(D.map(x=>[INV_SLUG(x.company),x])),names=new Set(buildInvestors(D).map(o=>o.id));
  let byInv,coLogos,invLogos,ready,timer,now=null;
  const start=()=>ready||(ready=load().then(([sites,inv,co])=>{byInv=new Map(buildInvestors(D,sites).map(o=>[o.id,o]));invLogos=new Set(inv);coLogos=new Set(co)}));
  const logo=(has,path,id,name)=>has?`<span class="lg big"><img src="../logos/${path}${id}.webp" alt="" width="128" height="128"></span>`
    :`<span class="lg fb big" aria-hidden="true">${esc(name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase())}</span>`;
  async function open(to){
    await start();
    // going from one profile to another keeps a way back to the one before
    const was=box.open&&now&&(now.co!==to.co||now.inv!==to.inv)?now:null,x=byCo.get(to.co),o=byInv.get(to.inv);
    const back=was?`<button type="button" class="lnk back" ${was.co?`data-co="${esc(was.co)}"`:`data-inv="${esc(was.inv)}"`}>← ${esc(was.co?byCo.get(was.co).company:byInv.get(was.inv).n)}</button>`:'';
    if(x)x.fu=fundingOf(x);
    box.innerHTML=x?companyPanel(x,logo(coLogos.has(to.co),'',to.co,x.company),back):investorPanel(o,logo(invLogos.has(o.id),'investors/',o.id,o.n),back,'../');
    now=to;clearTimeout(timer);if(!box.open)box.showModal();
    box.scrollTop=0;requestAnimationFrame(()=>box.classList.add('open'));
  }
  const close=()=>{box.classList.remove('open');timer=setTimeout(()=>box.close(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:280)};
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-co],[data-inv]');if(!el||e.metaKey||e.ctrlKey||e.shiftKey)return;   // those keys open the link in a new tab, as usual
    const to=el.dataset.co?{co:el.dataset.co}:{inv:el.dataset.inv};
    if(to.co?byCo.has(to.co):names.has(to.inv)){e.preventDefault();open(to)}});
  box.addEventListener('cancel',e=>{e.preventDefault();close()});
  box.addEventListener('click',e=>{
    if(e.target===box&&e.clientX<box.getBoundingClientRect().left||e.target.closest('.x'))return close();
    const t=e.target.closest('.tagbtn');if(t)location.href=`../?${now.inv?'tab=investors&':''}${t.dataset.k}=${encodeURIComponent(t.dataset.v)}#directory`});
}
