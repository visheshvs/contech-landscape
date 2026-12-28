// Drawing shared by the PDF covers and the LinkedIn pictures. Everything is counted from the finished report page.
const SITE='https://visheshvs.github.io/contech-landscape/',LIVE=SITE+'report/?year='+YEAR;
const FULL=document.getElementById('full').content;
const all=(s,r=FULL)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const usd=t=>{const m=/\$([\d.]+)([KMB]?)/.exec(t||'');return m?m[1]*({K:1e3,M:1e6,B:1e9}[m[2]]||1):0};
const need=(v,what)=>{if(v==null||v===''||Number.isNaN(v))throw Error('Not found in the report: '+what);return v};
const bars=(id,root='')=>all(`#${id} ${root} .bar`).map(b=>{const v=b.querySelector('.t').textContent.trim();return{name:b.firstElementChild.textContent.trim(),money:v.split(' · ')[0],n:parseInt(v.split(' · ')[1])||0,usd:usd(v)}});
const stat=k=>need(all('#y-a4 .stat').find(s=>s.querySelector('.k').textContent===k)?.querySelector('.v').textContent,k);
const total=stat('Disclosed funding'),rounds=stat('Funding rounds'),raised=stat('Companies that raised'),acq=stat('Acquisitions');
// categories in the home page's order, with this year's money and rounds
const money=bars('y-a1'),cats=all('#t-a1 .legend span').map(s=>{const name=s.textContent.trim();return money.find(m=>m.name===name)||{name,money:'',n:0,usd:0}});
const grew=all('#y-a7 .drow').filter(r=>r.querySelector('.r i')).map(r=>r.firstElementChild.textContent.trim());
const mainCats=grew.length&&+YEAR>2024?grew:money.map(m=>m.name);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647; // same fixed stars as the home page

// a tower crane like the ones on the home page; dir -1 points the arm left
function crane(x,base,top,arm,drop,ink,dir=-1,w=9){let d=`M${x},${base}V${top}M${x+w},${base}V${top}`;for(let y=base;y>top+w;y-=w*1.4)d+=`M${x},${y}L${x+w},${y-w*1.4}`;
  const m=x+w/2,tip=m+dir*arm,back=m-dir*arm*.42,hook=m+dir*arm*.72,peak=top-w*2;
  return `<g fill="none" stroke="${ink}" stroke-width="${w/6}" stroke-linejoin="round"><path d="${d}M${tip},${top}H${back}M${tip},${top}L${m},${peak}L${back},${top}M${m},${peak}V${top}M${hook},${top}V${top+drop}"/></g><rect x="${Math.min(back,back+dir*w*1.8)}" y="${top}" width="${w*1.8}" height="${w}" fill="${ink}"/><rect x="${hook-w*.45}" y="${top+drop}" width="${w*.9}" height="${w*.6}" fill="${ink}"/>`}
const stars=(n,W,H,c)=>Array.from({length:n},()=>{const s=rnd()<.2?3:2;return `<rect x="${(rnd()*W).toFixed(1)}" y="${(rnd()*H).toFixed(1)}" width="${s}" height="${s}" fill="${c}" opacity="${(.5+rnd()*.5).toFixed(2)}"/>`}).join('');

// the skyline: one building per category, one floor per funding round, cranes over the categories that grew most
function skyline({x,w,base,h,ink,label,sky,num=12,name=11}){const max=Math.max(...cats.map(c=>c.n)),gap=w*.014,bw=(w-gap*(cats.length-1))/cats.length,fh=h/max;let back='',s='',used=[];
  mainCats.forEach(n=>{const i=cats.findIndex(c=>c.name===n);if(i>0&&cats[i].n&&used.length<2&&used.every(j=>Math.abs(i-j)>2))used.push(i)});
  used.forEach(i=>{back+=crane(x+i*(bw+gap)-gap/2-4.5,base,base-Math.max(...cats.slice(Math.max(0,i-2),i+1).map(c=>c.n))*fh-62,92,26,ink)});
  cats.forEach((c,i)=>{const X=x+i*(bw+gap);for(let f=0;f<c.n;f++)s+=`<rect x="${X}" y="${base-(f+1)*fh}" width="${bw}" height="${fh-1.6}" fill="${ink}"/>`;
    if(c.n)s+=`<rect x="${X-2}" y="${base-c.n*fh-3}" width="${bw+4}" height="2.5" fill="${ink}"/>`;else s+=`<rect x="${X+1}" y="${base-fh}" width="${bw-2}" height="${fh}" fill="none" stroke="${ink}" stroke-dasharray="3 3"/>`;
    s+=`<text x="${X+bw/2}" y="${base-Math.max(c.n,1)*fh-10}" text-anchor="middle" font-size="${num}" fill="${ink}" stroke="${sky}" stroke-width="4" paint-order="stroke" class="m">${c.n}</text>`+
      `<text transform="translate(${X+bw/2+name*.36} ${base+name*1.6}) rotate(-90)" text-anchor="end" font-size="${name}" fill="${label}" class="m">${esc(c.name)}</text>`});
  return back+s}

// the year as four buildings; one window is lit for every funding round
function yearBuildings({x,base,size,ink,lit,dim,lift}){const cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});const font=`600 ${size}px "Roboto Slab"`;
  g.font=font;const ds=[...YEAR],ws=ds.map(d=>g.measureText(d).width),W=ws.reduce((a,b)=>a+b),pad=size*.2;cv.width=W+20;cv.height=size*1.3;g.font=font;
  const by=size;let cx=0;ds.forEach((d,i)=>{g.fillText(d,cx,by);cx+=ws[i]});
  const px=g.getImageData(0,0,cv.width,cv.height).data,inside=(a,b)=>px[(Math.round(b)*cv.width+Math.round(a))*4+3]>200;
  const cell=size/27,win=cell*.56,last=ws.slice(0,3).reduce((a,b)=>a+b),W2=[];
  for(let yy=by-size*.74;yy<by-cell*.4;yy+=cell)for(let xx=2;xx<W;xx+=cell){const m=cell*.18;if([[xx-m,yy-m],[xx+win+m,yy-m],[xx-m,yy+win+m],[xx+win+m,yy+win+m]].every(p=>inside(...p)))W2.push([xx,yy])}
  const N=+rounds;if(W2.length<N)throw Error('Not enough windows for '+N+' rounds');
  const order=W2.map((_,i)=>i).sort((a,b)=>(a*7919%W2.length)-(b*7919%W2.length)),on=new Set(order.slice(0,N));
  let out='',xx=x;ds.forEach((d,i)=>{const up=i===3?lift:0;out+=`<text x="${xx}" y="${base-up}" font-size="${size}" font-weight="600" fill="${ink}" class="s">${d}</text>`;xx+=ws[i]});
  W2.forEach(([a,b],i)=>{out+=`<rect x="${(x+a).toFixed(1)}" y="${(base-by+b-(a>=last?lift:0)).toFixed(1)}" width="${win.toFixed(1)}" height="${win.toFixed(1)}" fill="${on.has(i)?lit:dim}"/>`});
  return{svg:out,width:W,lastX:x+last,lastW:ws[3],top:base-size*.72}}
