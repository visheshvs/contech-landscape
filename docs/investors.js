/* Investor names, shared by the investor page, the company panel and the year-end report, so they always match.
   After a data update, add any new spelling of an investor here. */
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
  'Motivate Ventures':'Motivate Venture Capital',
  '360Capital':'360 Capital Partners',
  'OBOS':'OBOS Ventures',
  'Peak':'Peak Capital',
  'JLL Spark Global Ventures':'JLL Spark',
  'Energize Ventures':'Energize Capital'};
const invName=n=>{n=String(n||'').trim().replace(/\s+/g,' ');return INV_ALIAS[n]||n};
// the investors to show for one funding event, each once; a placeholder such as "Undisclosed private investors" is left out
const investorsOf=e=>e.type==='Acquisition'?[]:[...new Set((e.investors||[]).map(invName))].filter(n=>n&&!/^undisclosed/i.test(n));

/* Every investor with the rounds they joined, most active first. Used by the directory, the investor panel,
   the page for sharing and the money-flow figures. Pass part of the companies to count only those.
   sites is investors.json: website, type and headquarters, plus investors no round has named yet (left out when companies are filtered). */
const INV_SLUG=t=>String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const INV_MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const invWhen=d=>{const [y,m]=String(d||'').split('-');return !y?'Date unknown':m?`${INV_MONTHS[m-1]} ${y}`:y};
const invMoney=v=>!v?'':v>=1e9?`$${+(v/1e9).toFixed(2)}B`:v>=1e6?`$${+(v/1e6).toFixed(1)}M`:`$${Math.round(v/1e3)}K`;
const invStage=e=>({'Series C':'Series C+','Series D+':'Series C+','PE / majority investment':'Buyout',Debt:'Loan'})[e.type]||(['Pre-seed','Seed','Series A','Series B'].includes(e.type)?e.type:'Other round');
const invRound=e=>e.type==='PE / majority investment'?'Majority investment':e.round||e.type;
// how often each value appears, most common first
const invTally=list=>[...list.reduce((m,v)=>m.set(v,(m.get(v)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]);
function buildInvestors(D,sites=[]){
  const by=new Map(),aka={};
  for(const [from,to] of Object.entries(INV_ALIAS))aka[to]=(aka[to]||'')+' '+from;   // so a search for "a16z" finds Andreessen Horowitz
  for(const x of D)for(const e of x.funding_events||[]){
    const names=investorsOf(e);
    for(const n of names){
      if(!by.has(n))by.set(n,{n,id:INV_SLUG(n),deals:[]});
      by.get(n).deals.push({x,co:x.company,date:e.date||'',round:invRound(e),stage:invStage(e),usd:e.amount_usd||null,with:names.filter(o=>o!==n)});
    }
  }
  const info=new Map(sites.map(s=>[INV_SLUG(s.name),s]));
  for(const s of sites)if(s.listed&&!by.has(s.name))by.set(s.name,{n:s.name,id:INV_SLUG(s.name),deals:[]});
  const all=[...by.values()];
  for(const o of all){
    o.deals.sort((a,b)=>b.date.localeCompare(a.date)||a.co.localeCompare(b.co));
    o.xs=[...new Set(o.deals.map(d=>d.x))];                       // most recently backed first
    o.cats=invTally(o.xs.flatMap(x=>(x.category||[]).slice(0,1))); // each company counts once, under its first category
    o.stages=invTally(o.deals.map(d=>d.stage));
    o.total=o.deals.reduce((s,d)=>s+(d.usd||0),0);                // full size of the rounds, not this investor's share
    o.floor=o.total>0&&o.deals.some(d=>!d.usd);                   // some of the rounds have no published size
    const s=info.get(o.id)||{};o.site=s.website;o.type=s.type;o.hq=s.hq;
    o.find=[o.n,aka[o.n]||'',s.type||'',s.hq||'',...o.xs.map(x=>x.company)].join(' ').toLowerCase();
  }
  return all.sort((a,b)=>b.deals.length-a.deals.length||b.xs.length-a.xs.length||(b.deals[0]?.date||'').localeCompare(a.deals[0]?.date||'')||a.n.localeCompare(b.n));
}
const invTotal=o=>o.total?(o.floor?'At least ':'')+invMoney(o.total):'';
const invAbout=o=>[o.type,o.hq].filter(Boolean).join(' · ');

/* Sortable column headings on every page: a faint ↕ says a column can be sorted, a coloured arrow marks the one in use. */
function sortHeads(ths,key,dir){ths.forEach(th=>{
  const on=(th.dataset.k||th.dataset.ik)===key;th.classList.toggle('on',on);th.tabIndex=0;
  th.setAttribute('aria-sort',on?(dir>0?'ascending':'descending'):'none');
  th.querySelector('.arr')?.remove();th.insertAdjacentHTML('beforeend',`<span class="arr" aria-hidden="true">${on?(dir>0?'↑':'↓'):'↕'}</span>`);
  th.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();th.click()}}})}

/* The date shown at the bottom of every page: the newest company, or DATA_UPDATED if existing entries were changed after that.
   Raise DATA_UPDATED when data is corrected without adding a company. */
const DATA_UPDATED='2027-01-01';
const dataDate=D=>D.reduce((m,x)=>(x.date_added||'')>m?x.date_added:m,DATA_UPDATED);
const dayText=s=>new Date(s+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
