/* Where the money flows: a grid of who invests in what, and a diagram from round to investor to country.
   Relies on globals from index.html and on investors.js. The page filters apply to both. */
const FLOW_TOP=20;      // investors shown in each figure
const FLOW_STAGES=['Pre-seed','Seed','Series A','Series B','Series C+','Other round'];
const FLOW_RAISE=e=>!['Acquisition','IPO / listing','PE / majority investment','Debt'].includes(e.type);
const flowSum=(list,f)=>list.reduce((s,x)=>s+f(x),0);

/* ---------- grid: the most active investors by category ---------- */
function flowGrid(xs){
  const top=buildInvestors(xs).slice(0,FLOW_TOP),n=(o,c)=>o.cats.find(t=>t[0]===c)?.[1]||0;
  const cs=CATS.map(c=>c[0]).filter(c=>top.some(o=>n(o,c))),max=Math.max(1,...top.flatMap(o=>o.cats.map(t=>t[1])));
  $('#fl-grid').innerHTML=top.length?`<table class="hm tight"><caption class="sr">Companies each investor has backed, by category</caption><thead><tr><th class="corner" scope="col"><span class="axt">Investor ↓</span></th>${cs.map(c=>`<th scope="col">${esc(shortCat(c))}</th>`).join('')}</tr></thead><tbody>${top.map(o=>
    `<tr><th scope="row"><button type="button" class="lnk" data-inv="${esc(o.id)}">${esc(o.n)}</button></th>${cs.map(c=>{const v=n(o,c),p=v?Math.round(12+88*v/max):0,who=v?o.xs.filter(x=>(x.category||[])[0]===c).map(x=>x.company).join(', '):'';
      return `<td class="cell"><button type="button" class="${v?'':'z'}${p>55?' dk':''}" style="--p:${p}%" ${v?`data-inv="${esc(o.id)}" data-tip="${esc(`<b>${esc(o.n)}</b>${esc(c)}: ${esc(who)}`)}" aria-label="${esc(o.n)}, ${esc(c)}: ${v}"`:'disabled aria-label="None"'}>${v||''}</button></td>`}).join('')}</tr>`).join('')}</tbody></table>`:'<p class="label">No named investors for these filters.</p>';
}

/* ---------- diagram: round to investor to country of the company ---------- */
function flowPairs(list,a,b){const m=new Map();
  list.forEach(l=>{const k=l[a]+'\u0001'+l[b];m.set(k,(m.get(k)||0)+l.v)});
  return [...m].map(([k,v])=>{const [p,q]=k.split('\u0001');return {a:p,b:q,v}})}
const flowRank=(list,k)=>{const m=new Map();list.forEach(l=>m.set(l[k],(m.get(l[k])||0)+l.v));return [...m].sort((a,b)=>b[1]-a[1]).map(e=>e[0])};
function flowSankey(xs){
  const sel=$('#fl-year'),all=xs.flatMap(x=>(x.funding_events||[]).filter(e=>FLOW_RAISE(e)&&e.amount_usd).map(e=>({y:(e.date||'').slice(0,4),stage:invStage(e),land:countryOf(x)||'Unknown',usd:e.amount_usd,who:investorsOf(e)})));
  const years=[...new Set(all.map(r=>r.y))].filter(Boolean).sort().reverse(),year=years.includes(sel.value)?sel.value:'';
  sel.innerHTML='<option value="">All years</option>'+years.map(y=>`<option${y===year?' selected':''}>${y}</option>`).join('');
  const rounds=all.filter(r=>!year||r.y===year);
  // nobody publishes what each investor put in, so a round is split equally between the investors it names
  const lines=rounds.flatMap(r=>r.who.map(n=>({stage:r.stage,inv:n,land:r.land,v:r.usd/r.who.length})));
  const top=flowRank(lines,'inv').slice(0,FLOW_TOP),on=lines.filter(l=>top.includes(l.inv)),host=$('#fl-sankey');
  const share=Math.round(flowSum(on,l=>l.v)/(flowSum(rounds,r=>r.usd)||1)*100);
  $('#fl-cap').textContent=on.length?`Fig. 10 — The ${top.length} largest investors${year?' of '+year:''}, about ${share}% of the ${invMoney(flowSum(rounds,r=>r.usd))} raised (estimate).`:'Fig. 10 — The largest investors.';
  if(!on.length){host.innerHTML='<p class="label">No published amounts for these filters.</p>';return}
  const lands=flowRank(on,'land'),keep=lands.length>9?lands.slice(0,8):lands;
  on.forEach(l=>{if(!keep.includes(l.land))l.land='Other countries'});
  const cols=[FLOW_STAGES.filter(s=>on.some(l=>l.stage===s)),top,[...keep,...(keep.length<lands.length?['Other countries']:[])]];
  const flows=[flowPairs(on,'stage','inv'),flowPairs(on,'inv','land')];
  const W=Math.max(760,host.clientWidth),H0=Math.max(300,top.length*30),T=30,P=5,MIN=12,BW=10,total=flowSum(on,l=>l.v);
  const U=(H0-Math.max(...cols.map(c=>c.length))*(P+MIN/2))/total,X=[150,W/2-60,W-190];
  const size=(i,k)=>flowSum(flows[i?1:0],f=>i===0?(f.a===k?f.v:0):i===1?(f.a===k?f.v:0):(f.b===k?f.v:0));
  // a thin bar still gets room for its name; the tallest column sets the height
  const H=Math.max(...cols.map((c,i)=>flowSum(c,k=>Math.max(MIN,size(i,k)*U))+(c.length-1)*P));
  const at=cols.map((c,i)=>{const room=c.map(k=>Math.max(MIN,size(i,k)*U));let y=T+(H-flowSum(room,r=>r)-(c.length-1)*P)/2;
    return new Map(c.map((k,j)=>{const v=size(i,k),h=v*U,y0=y+(room[j]-h)/2;y+=room[j]+P;return [k,{v,y:y0,h:Math.max(1,h),l:y0,r:y0}]}))});
  let s=`<svg class="sky" viewBox="0 0 ${W} ${H+T+6}" width="${W}" height="${H+T+6}" role="group" aria-labelledby="fl-cap">`;
  [['Round',X[0]+BW,'end'],['Investor',X[1],'start'],['Country of the company',X[2],'start']].forEach(([t,x,a])=>s+=`<text class="h" x="${x}" y="12" text-anchor="${a}">${t} ↓</text>`);
  flows.forEach((fl,i)=>{const A=at[i],B=at[i+1],ia=k=>cols[i].indexOf(k),ib=k=>cols[i+1].indexOf(k);
    [...fl].sort((p,q)=>ia(p.a)-ia(q.a)||ib(p.b)-ib(q.b)).forEach(f=>{f.y0=A.get(f.a).r;A.get(f.a).r+=f.v*U});
    [...fl].sort((p,q)=>ib(p.b)-ib(q.b)||ia(p.a)-ia(q.a)).forEach(f=>{f.y1=B.get(f.b).l;B.get(f.b).l+=f.v*U});
    fl.forEach(f=>{const w=f.v*U,x0=X[i]+BW,x1=X[i+1],m=(x0+x1)/2,a=f.y0+w/2,b=f.y1+w/2;
      s+=`<path class="lk" data-a="${i}|${esc(f.a)}" data-b="${i+1}|${esc(f.b)}" stroke-width="${Math.max(.6,w).toFixed(1)}" d="M${x0},${a.toFixed(1)}C${m},${a.toFixed(1)} ${m},${b.toFixed(1)} ${x1},${b.toFixed(1)}" data-tip="${esc(`<b>${esc(f.a)} → ${esc(f.b)}</b>about ${invMoney(f.v)}`)}"/>`})});
  at.forEach((m,i)=>m.forEach((o,k)=>{const left=i===0,inv=i===1?INV_SLUG(k):'',tx=left?X[i]-8:X[i]+BW+8;
    s+=`<g class="nd${inv?' go':''}" tabindex="0" ${inv?`role="button" data-inv="${esc(inv)}"`:'role="img"'} data-n="${i}|${esc(k)}" aria-label="${esc(k)}: about ${invMoney(o.v)}"><rect x="${left?X[i]-150:X[i]}" y="${(o.y-4).toFixed(1)}" width="${left?160:190}" height="${Math.max(16,o.h+8).toFixed(1)}" fill="transparent"/><rect class="b" x="${X[i]}" y="${o.y.toFixed(1)}" width="${BW}" height="${o.h.toFixed(1)}"/><text x="${tx}" y="${(o.y+o.h/2+4).toFixed(1)}" text-anchor="${left?'end':'start'}">${esc(k)} <tspan class="v" dx="3">${invMoney(o.v)}</tspan></text></g>`}));
  host.innerHTML=s+'</svg>';
  // pointing at a name lights up everything that runs through it
  const svg=host.firstChild;svg.querySelectorAll('.nd').forEach(g=>{
    const light=v=>{svg.classList.toggle('hov',v);svg.querySelectorAll('.lk').forEach(l=>l.classList.toggle('on',v&&(l.dataset.a===g.dataset.n||l.dataset.b===g.dataset.n)))};
    g.onmouseenter=g.onfocus=()=>light(true);g.onmouseleave=g.onblur=()=>light(false);
    if(g.dataset.inv)g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openInvestor(g.dataset.inv)}}});
}
function flowFig(){const xs=D.filter(matchAll);flowGrid(xs);flowSankey(xs)}
$('#fl-year').onchange=()=>flowSankey(D.filter(matchAll));
