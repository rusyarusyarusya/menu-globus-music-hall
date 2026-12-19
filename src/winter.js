// One local season. The regular design is the permanent fallback.
const winter = (() => {
  const key = 'globus.ny-2027';
  const zoneClock = new Intl.DateTimeFormat('en-GB', {
    timeZone:venue.zone,year:'numeric',month:'2-digit',day:'2-digit'
  });
  function inSeason() {
    const p = Object.fromEntries(zoneClock.formatToParts(new Date()).map(t=>[t.type,t.value]));
    const day = p.year + p.month + p.day;
    return day >= '20261201' && day <= '20270114';
  }
  let available=inSeason(), enabled=true;
  try { enabled=localStorage.getItem(key)!=='off' } catch {}
  const active=()=>available && enabled;
  const cover=()=>active() ? 'winter-burger' : 'live-burger';
  const poster=()=>active() ? 'winter-mic' : 'live-mic';
  const lines=[
    'В этом году кто-то услышит любимую песню и сразу вспомнит вас.',
    'Однажды вы скажете «давайте ещё одну» и споёте до самого утра.',
    'У вашей компании появится новый тост. И придумать его предстоит вам.',
    'Дорога, в которую вы давно собирались, наконец-то попадёт в календарь.',
    'Вы откроете для себя новую группу. А через месяц будете знать все слова.',
    'Вас ждёт встреча с человеком, с которым можно и помолчать, и спеть дуэтом.',
    'На одном из снимков этого года вы будете смеяться так, что закроете глаза.',
    'Именно в тот вечер, когда захочется остаться дома, друзья позовут вас в самое классное место.',
    'Один спонтанный танец станет началом вашей любимой истории этого года.',
    'Кто-то из друзей наконец-то соберёт всех за одним столом. И все придут.',
    'У вас появится песня, которая за три минуты вернёт вас в этот вечер.',
    'Простой вопрос «А почему бы и нет?» приведёт вас к большому приключению.',
    'В этом году у вас будет повод заказать десерт на весь стол.'
  ];
  let last=-1;
  function spin() {
    const next=Math.floor(Math.random()*(lines.length-(last<0?0:1)));
    last=last>=0 && next>=last ? next+1 : next;
    $('#fortune').textContent=lines[last];
    $('#track-num').textContent=String(last+1).padStart(2,'0');
    const disc=$('.vinyl');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && disc.animate) {
      disc.getAnimations().forEach(animation=>animation.cancel());
      disc.animate([{transform:'rotate(-320deg)'},{transform:'rotate(0deg)'}],{duration:850,easing:'cubic-bezier(.18,.64,.32,1)'});
    }
  }
  function surprise() {
    currentItem=null;
    showSheet(`<div class="surprise">
      <button class="round dismiss" data-back="menu" aria-label="Закрыть" autofocus>${icon('x')}</button>
      <div class="sleeve" aria-hidden="true"><i>✦</i><div class="vinyl"><b>${icon('snowflake',28)}</b></div><i>✦</i></div>
      <div class="fortune-ticket">
        <div class="track"><span>Globus Music Hall</span><span>Трек <b id="track-num"></b> / 13</span></div>
        <h2 id="sheet-name">Ваш 2027</h2>
        <p id="fortune" aria-live="polite"></p>
        <button id="spin">${icon('disc-3',20)} Крутить ещё</button>
      </div>
      <button id="season-off">Выключить новогоднюю тему</button>
    </div>`);
    spin();
    $('#spin').onclick=spin;
    $('#season-off').onclick=()=>setEnabled(false);
  }
  function paint() {
    document.documentElement.classList.toggle('winter',active());
    const toggle=$('#season-switch');
    toggle.hidden=!available;
    toggle.setAttribute('aria-checked',active());
    $('#present').hidden=!active();
    $('#present').innerHTML=icon('gift',24);
    if (!active() && sheet.open && $('#fortune')) {
      sheet.addEventListener('close',()=>$('#feature-link').focus({preventScroll:true}),{once:true});
      back('menu');
    }
  }
  function refresh() {
    const allowed=inSeason();
    if (allowed===available && document.documentElement.classList.contains('winter')===active()) return;
    available=allowed;
    paint();
    showFeature();
    const image=IMG[poster()];
    for (const target of $$('.live-art img,.ev-art img')) target.src=image;
    document.documentElement.style.setProperty('--microphone',`url("${image}")`);
  }
  function setEnabled(value) {
    enabled=value;
    try {localStorage.setItem(key,value?'on':'off')} catch {}
    const opening=sheet.open;
    refresh();
    const notify=()=>toast(value?'Новогодняя тема включена':'Включить снова можно в разделе «Гостям»');
    if (opening) setTimeout(notify,160); else notify();
  }
  function init() {
    $('#season-switch').innerHTML=icon('snowflake',21)+'Новогодняя тема<span></span>';
    $('#season-switch').onclick=()=>setEnabled(!enabled);
    paint();
    window.addEventListener('storage',e=>{
      if(e.key===key || e.key===null) {enabled=e.newValue!=='off';refresh()}
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
    window.addEventListener('pageshow',refresh);
    setInterval(refresh,30000);
  }
  return {active,cover,poster,init,surprise};
})();
