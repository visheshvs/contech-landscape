/* Google Analytics 4 with a consent banner, shared by every page. Nothing is loaded from Google until the visitor
   clicks Accept. It only runs on the published site, so local previews are not counted. */
(function(){
  var ID='G-5NPNM98BTL',KEY='contech-consent';
  if(!ID||location.hostname!=='visheshvs.github.io')return;
  var choice=null,loaded=false,box=null;
  try{choice=localStorage.getItem(KEY)}catch(e){}

  function load(){
    if(loaded)return;loaded=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){dataLayer.push(arguments)};
    gtag('js',new Date());
    gtag('config',ID);
    var s=document.createElement('script');
    s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;
    document.head.appendChild(s);
  }
  function choose(v){
    try{localStorage.setItem(KEY,v)}catch(e){}
    box.remove();box=null;
    if(v==='granted'){window['ga-disable-'+ID]=false;load();return}
    /* withdrawn after accepting: stop sending and remove Google's cookies */
    window['ga-disable-'+ID]=true;
    document.cookie.split(';').forEach(function(c){
      var n=c.split('=')[0].trim();
      if(n.indexOf('_ga')!==0)return;
      ['',';domain='+location.hostname,';domain=.'+location.hostname].forEach(function(d){
        document.cookie=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'+d;
      });
    });
  }
  function ask(){
    if(box)return;
    box=document.createElement('div');
    box.className='consent';box.setAttribute('role','dialog');box.setAttribute('aria-label','Cookies');
    box.innerHTML='<div class="h">Cookies</div><p>We don\u2019t ask for your name or email, or sell your data. With your OK, Google Analytics uses cookies to count visits, only to improve this site.</p><div class="row"><button type="button">Decline</button><button type="button">Accept</button></div>';
    var b=box.querySelectorAll('button');
    b[0].onclick=function(){choose('denied')};
    b[1].onclick=function(){choose('granted')};
    document.body.appendChild(box);
  }

  var css=document.createElement('style');
  css.textContent='.consent{position:fixed;left:24px;bottom:24px;z-index:45;width:360px;background:var(--paper);color:var(--ink);border:1.5px solid var(--ink);border-top:6px solid var(--ground);box-shadow:0 12px 32px rgba(0,0,0,.14);padding:16px 20px 20px;box-sizing:border-box}'
    +'.consent .h{font:400 11px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--ink-2)}'
    +'.consent p{margin:8px 0 14px;font:300 14px/1.55 var(--slab)}'
    +'.consent .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}'
    +'.consent button{font:400 12px var(--mono);letter-spacing:.12em;text-transform:uppercase;padding:11px 0;border:1.5px solid var(--ink);background:transparent;color:var(--ink);cursor:pointer}'
    +'.consent button:hover{border-color:var(--accent)}'
    +'.consent-link{font:inherit;color:var(--accent);background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
    +'@media (max-width:640px){.consent{left:0;right:0;bottom:0;width:auto;border-width:6px 0 0;border-top-color:var(--ground);padding:14px 16px 18px}}'
    +'@media print{.consent{display:none}}';
  document.head.appendChild(css);

  if(choice==='granted')load();
  addEventListener('DOMContentLoaded',function(){
    var f=document.querySelector('footer span');
    if(f){
      var a=document.createElement('button');
      a.type='button';a.className='consent-link';a.textContent='Cookie settings';a.onclick=ask;
      f.append('. ',a);
    }
    if(choice!=='granted'&&choice!=='denied')ask();
  });
})();
