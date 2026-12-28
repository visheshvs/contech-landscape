/* Google Analytics 4, shared by every page. Paste the measurement ID (G-XXXXXXXXXX) below; while it is empty
   nothing loads. It only runs on the published site, so local previews are not counted. */
(function(){
  var ID='';
  if(!ID||location.hostname!=='visheshvs.github.io')return;
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){dataLayer.push(arguments)};
  gtag('js',new Date());
  gtag('config',ID);
  var s=document.createElement('script');
  s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;
  document.head.appendChild(s);
  /* Google's terms ask sites to say they use it */
  addEventListener('DOMContentLoaded',function(){
    var f=document.querySelector('footer span');
    if(f)f.append('. This site uses Google Analytics, which sets cookies');
  });
})();
