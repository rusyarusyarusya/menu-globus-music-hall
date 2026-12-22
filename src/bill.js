// Local estimate from favourites. Nothing is sent to the venue.
const bill=(()=>{
  const quantities=new Map();
  const sessionKey='globus.calculator.v1';
  try {
    const cached=JSON.parse(sessionStorage.getItem(sessionKey)||'[]');
    for (const [key,qty] of cached) {
      if (typeof key!=='string' || !Number.isInteger(qty) || qty<0 || qty>99) continue;
      const [oldId,...variant]=key.split('@');
      const id=currentId(oldId);
      if (saved.has(id)) quantities.set([id,...variant].join('@'),qty);
    }
  } catch {}
  function persist(){
    try {sessionStorage.setItem(sessionKey,JSON.stringify(Array.from(quantities)))} catch {}
  }
  const eligible=item=>item && (item.department!=='extras'||item.img==='lemon_wedges');
  const selection=()=>[...saved].map(id=>byKey.get(id)).filter(eligible);
  function open(){
    currentItem=null;
    const items=selection();
    if(!items.length) {go('saved',true);return}
    const lines=[];
    const blocks=items.map(item=>{
      const variants=item.v||[item];
      const choices=variants.map((v,j)=>{
        const key=item.id+'@'+j+'@'+(v.w||'');
        if(!quantities.has(key))quantities.set(key,j?0:1);
        const index=lines.push({key,price:v.p})-1;
        const desc=esc(join([item.n,v.w]));
        return `<div class="qty-row" data-index="${index}">
          <span class="qty-price"><strong>${money(v.p)}</strong> ${esc(v.w)}</span>
          <div class="stepper">
            <button data-delta="-1" aria-label="Убрать одну порцию · ${desc}">${icon('minus',18)}</button>
            <b class="qty-value"></b>
            <button data-delta="1" aria-label="Добавить одну порцию · ${desc}">${icon('plus',18)}</button>
          </div>
        </div>`;
      }).join('');
      return `<article><div class="qty-top"><span class="thumb">${picture(item)}</span><div><h3>${esc(item.n)}</h3><small>${esc(item.note)}</small></div></div>${choices}</article>`;
    }).join('');
    showSheet(`<div class="estimate">
      <header><h2 id="sheet-name">Мой расчёт</h2><button class="round dismiss" data-back="saved" aria-label="Закрыть" autofocus>${icon('x')}</button></header>
      <p>Укажите количество порций. Заказ принимает официант.</p>
      ${items.some(i=>i.v?.length>1)?`<small class="qty-hint">Для позиций с разными объёмами по умолчанию выбран первый вариант.</small>`:''}<div class="qty-list">${blocks}</div>
      <div class="estimate-total"><span>Итого по меню</span><output aria-live="polite" aria-atomic="true"></output></div>
    </div>`);
    const update=()=>{
      let total=0;
      for (const row of $$('.qty-row')) {
        const {key,price}=lines[Number(row.dataset.index)];
        const n=quantities.get(key);
        total+=n*price;
        row.querySelector('.qty-value').textContent=n;
        for (const button of row.querySelectorAll('[data-delta]')) {
          const next=n+Number(button.dataset.delta);
          button.setAttribute('aria-disabled',String(next<0||next>99));
        }
      }
      $('.estimate-total output').textContent=money(total);
      persist();
    };
    update();
    $('.qty-list').onclick=e=>{
      const button=e.target.closest('button[data-delta]');
      if(!button||button.getAttribute('aria-disabled')==='true')return;
      const {key}=lines[Number(button.closest('.qty-row').dataset.index)];
      quantities.set(key,quantities.get(key)+Number(button.dataset.delta));
      update();
    };
  }
  function refresh(){
    for(const k of quantities.keys()) if(!saved.has(k.split('@')[0]))quantities.delete(k);
    persist();
    if(sheet.open && sheet.querySelector('.estimate'))open();
  }
  return {eligible,open,refresh};
})();
