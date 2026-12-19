const cardView = (() => {
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const enabled=()=> !media.matches && !navigator.connection?.saveData && !!Element.prototype.animate;
  const ease='cubic-bezier(.16,.83,.22,1)';
  const pref='globus.catalog.layout';
  let layout='tiles';
  let source=null;
  try { if (localStorage.getItem(pref)==='list') layout='list' } catch {}
  const compact=()=>layout==='list';
  function sync() {
    const key=$('#switch-view');
    key.hidden=menuState.department==='bar';
    key.innerHTML=icon(compact()?'layout-grid':'layout-list',21);
    key.setAttribute('aria-pressed',String(compact()));
    key.title=compact()?'Показать крупные фотографии':'Показать компактный список';
    $('#catalog').classList.toggle('compact',compact());
  }
  function reveal(){
    if (!enabled()) return;
    const nodes=$$('#catalog .product,#catalog .line-item').slice(0,8);
    nodes.forEach((node,i)=>{
      node.animate([{opacity:.4,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:260,delay:i*24,easing:ease,fill:'backwards'});
    });
  }
  function switchView(){
    const top=$('#catalog-nav').getBoundingClientRect().bottom;
    const selected=$$('#catalog [data-item]').find(node=>node.getBoundingClientRect().bottom>top+16);
    const key=selected?.dataset.item;
    const section=selected?.closest('.grid,.rows');
    const index=section?[...$('#catalog').querySelectorAll('.grid,.rows')].indexOf(section):0;
    const deep=scrollY>$('.bill').offsetHeight+10;
    layout=compact()?'tiles':'list';
    try {localStorage.setItem(pref,layout)} catch {}
    sync();renderCatalog();
    if (deep) {
      const block=$$('#catalog .grid,#catalog .rows')[index];
      const next=[...block?.querySelectorAll('[data-item]')||[]].find(btn=>btn.dataset.item===key);
      if(next) scrollBy(0,next.getBoundingClientRect().top-top-8);
    }
    if (enabled()) $('#catalog').animate([{opacity:.5},{opacity:1}],{duration:175});
  }
  function count(){
    const target=$('.primary [data-route=saved]');
    const n=saved.size+Afisha.favorites().length;
    const badge=target.querySelector('.count');
    if (badge) {
      badge.hidden=!n;
      badge.textContent=n>99?'99+':String(n);
      target.setAttribute('aria-label',n?'Избранное, позиций и событий '+n:'Избранное');
    }
  }
  function pulse(btn){
    count();
    if(!enabled()||!btn.isConnected)return;
    const glyph=btn.querySelector('svg');
    glyph?.animate([
      {transform:'scale(.68) rotate(-9deg)'},{transform:'scale(1.36) rotate(6deg)',offset:.37},
      {transform:'scale(.96)',offset:.75},{transform:'scale(1)'}
    ],{duration:360,easing:'ease-out'});
    if (btn.getAttribute('aria-pressed')!=='true') return;
    for (let i=0;i<6;i++) {
      const dot=document.createElement('i');
      dot.className='heart-glint';btn.append(dot);
      const a=i*Math.PI/3+.24;
      dot.animate([
        {transform:'scale(.9)',opacity:.94},
        {transform:`translate(${Math.cos(a)*21}px,${Math.sin(a)*21}px) scale(0)`,opacity:.2}
      ],{duration:420,easing:'cubic-bezier(.12,.6,.4,1)'}).onfinish=()=>dot.remove();
    }
  }
  function open(item,replacing,direction) {
    const detail=sheet.querySelector('.detail');
    const photo=detail.querySelector('.detail-photo');
    const img=photo.querySelector('img');
    if(item.img) dragToClose(detail,photo);
    if (img) {
      const small=source?.querySelector('img');
      if (small&&source.dataset.item===item.id && !source.closest('.feature') && small.src!==img.src) {
        photo.style.backgroundImage=`url("${small.src}")`;
      }
      const apply=()=>{
        if(img.naturalWidth/img.naturalHeight<1.15) {
          photo.classList.add('square');
          photo.style.setProperty('--back-image',`url("${img.currentSrc||img.src}")`);
        }
        if(img.naturalWidth/img.naturalHeight>1.73)photo.classList.add('wide');
      };
      if(img.complete)apply();
      else img.addEventListener('load',apply,{once:true});
      const zoom=photo.querySelector('.zoom');
      zoom.onclick=()=>{toggleZoom(detail);};
      img.onclick=()=>toggleZoom(detail);
    }
    if(!enabled())return;
    if (replacing) {
      detail.animate([{transform:`translateX(${(direction||1)*38}px)`,opacity:.5},{opacity:1,transform:'none'}],{duration:230,easing:ease});
      return;
    }
    const rect=source?.getBoundingClientRect();
    const dest=sheet.getBoundingClientRect();
    const inside=rect && rect.bottom>0 && rect.top<innerHeight;
    const x=inside?rect.left+rect.width/2-(dest.left+dest.width/2):0;
    const y=inside?rect.top+rect.height/2-(dest.top+dest.height/2):100;
    sheet.animate([{opacity:.24,transform:`translate(${x*.65}px,${y*.6}px) scale(.75)`},{opacity:1,transform:'none'}],
      {duration:300,easing:ease});
    if (img)img.animate([{transform:'scale(1.08)'},{transform:'none'}],{duration:500,easing:ease});
  }
  function dragToClose(detail,photo) {
    let touch=null;
    let dragged=0;
    const reset=()=>{
      if(dragged && enabled()) sheet.animate([{transform:`translateY(${dragged}px)`},{transform:'none'}],{duration:190,easing:ease});
      sheet.style.transform='';
      touch=null;
      dragged=0;
    };
    photo.addEventListener('touchstart',e=>{
      if (e.touches.length!==1 || detail.classList.contains('is-zoomed') || sheet.scrollTop>0 || e.target.closest('button')) return reset();
      touch=e.touches[0];
    },{passive:true});
    photo.addEventListener('touchmove',e=>{
      if(!touch||e.touches.length!==1)return;
      const dx=Math.abs(e.touches[0].clientX-touch.clientX);
      const dy=e.touches[0].clientY-touch.clientY;
      if(dx>15 && dx>dy||dy < -6) return reset();
      if(dy>10 && dy>dx*1.5 && e.cancelable){
        e.preventDefault();
        dragged=Math.min(165,dy*.8);
        if(enabled())sheet.style.transform=`translateY(${dragged}px)`;
      }
    },{passive:false});
    photo.addEventListener('touchcancel', reset,{passive:true});
    photo.addEventListener('touchend',()=>{
      if (dragged>=68) {
        dragged=0;
        back();
      }
      reset();
    },{passive:true});
  }
  function toggleZoom(detail){
    if (detail.classList.contains('is-zoomed')) return back();
    history.pushState({level:(history.state?.level||0)+1, zoom:true},'');
    syncZoom();
  }
  function syncZoom(){
    const detail=sheet.querySelector('.detail');
    if (!detail?.querySelector('.zoom'))return;
    const zoomed=history.state?.zoom===true;
    if (detail.classList.contains('is-zoomed')===zoomed)return;
    detail.classList.toggle('is-zoomed',zoomed);
    const button=detail.querySelector('.zoom');
    button.setAttribute('aria-expanded',String(zoomed));
    button.setAttribute('aria-label',zoomed?'Свернуть фото':'Рассмотреть фото');
    button.innerHTML=icon(zoomed?'minimize-2':'maximize-2',18);
    sheet.scrollTop=0;
    const frame=detail.querySelector('.photo-window');
    if (zoomed) {
      frame.tabIndex=0;
      frame.setAttribute('role','region');
      frame.setAttribute('aria-label','Увеличенное фото. Для перемещения используйте стрелки.');
      frame.focus({preventScroll:true});
    } else {
      frame.removeAttribute('tabindex');
      frame.removeAttribute('role');
      frame.removeAttribute('aria-label');
      button.focus({preventScroll:true});
    }
    frame.scrollLeft=zoomed?(frame.scrollWidth-frame.clientWidth)/2:0;
    frame.scrollTop=zoomed?(frame.scrollHeight-frame.clientHeight)/2:0;
    const dismiss=detail.querySelector('.dismiss');
    dismiss.setAttribute('aria-label',zoomed?'Вернуться к блюду':'Закрыть');
    if (enabled())detail.querySelector('.detail-photo img').animate([{opacity:.6},{opacity:1}],{duration:190});
  }
  function collapse(){
    const large=sheet.querySelector('.is-zoomed');
    if(large)toggleZoom(large);
    return !!large;
  }
  function keepVisible(node){
    if(!node?.isConnected||!node.getClientRects().length) return;
    const bar=node.closest('#menu')&&!node.closest('.feature')?$('#catalog-nav'):node.closest('#search')?$('.querybar'):$('.mast');
    const top=Math.max($('.mast').offsetHeight,Math.min(bar.getBoundingClientRect().bottom,innerHeight*.5));
    const bottom=innerHeight-(getComputedStyle($('.primary')).position==='fixed'?$('.primary').offsetHeight:0);
    const rect=node.getBoundingClientRect();
    if(rect.bottom<=top+8||rect.top>=bottom-8)scrollBy(0,(rect.top+rect.bottom-bottom-top)/2);
  }
  function restore(){
    if(source?.isConnected) {
      source.focus({preventScroll:true});
      keepVisible(source);
      if(enabled()) source.animate([{transform:'scale(.975)'},{transform:'none'}],{duration:180,easing:ease});
    }
    source=null;
  }
  function arrive(page){
    if (!enabled()||page==='search'||page==='events')return;
    document.getElementById(page).animate([{opacity:.5},{opacity:1}],{duration:170,easing:ease});
  }
  function snow(){
    for(const target of $$('.feature,.live-art,.ev-hero')){
      const layer=document.createElement('span');
      layer.className='snowfall';
      layer.setAttribute('aria-hidden','true');
      for(const [x,y,size,duration] of [[4,30,12,3.6],[17,0,9,3.8],[43,22,13,4.6],[50,2,8,4],[64,8,9,3.1],[79,1,12,3.4],[93,14,14,4.1],[98,1,9,3.9]]){
        const flake=document.createElement('i');
        flake.innerHTML=icon('snowflake',size);
        flake.style.cssText=`left:${x}%;top:${y}%;--duration:${duration}s`;
        layer.append(flake);
      }
      target.append(layer);
    }
  }
  function edges(){
    const rail=$('#groups');
    rail.classList.toggle('off-start',rail.scrollLeft>2);
    rail.classList.toggle('off-end',rail.scrollWidth-rail.scrollLeft-rail.clientWidth>2);
  }
  function init(){
    $('#groups').addEventListener('scroll',edges,{passive:true});
    if('ResizeObserver' in window) new ResizeObserver(edges).observe($('#groups'));
    $('.primary [data-route=saved]').insertAdjacentHTML('beforeend','<b class="count" aria-hidden="true" hidden></b>');
    $('#switch-view').onclick=switchView;
    count();
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-ev-like],[data-unsave]');
      if(b) pulse(b);
    });
    window.addEventListener('storage',count);
    let wait;
    window.addEventListener('resize',()=>{
      clearTimeout(wait);
      const active=document.activeElement;
      if(active?.matches('[data-item]')) wait=setTimeout(()=>{if(document.activeElement===active)keepVisible(active)},150);
    });
    queueMicrotask(snow);
  }
  return {init,compact,sync,edges,open,syncZoom,pulse,restore,collapse,arrive,count,reveal,origin:b=>{source=b}};
})();
