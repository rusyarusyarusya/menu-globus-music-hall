document.documentElement.style.setProperty('--posters', `url("${IMG.posters}")`);
document.documentElement.style.setProperty('--microphone', `url("${IMG[winter.poster()]}")`);
const navigation=[
  ['menu','Меню','utensils'],['afisha','Афиша','calendar-days'],
  ['saved','Избранное','heart'],['guests','Гостям','info']
];
$('.primary').innerHTML=navigation.map(([id,name,symbol])=>
  `<a href="#${id}" data-route="${id}">${icon(symbol)}<span>${name}</span></a>`).join('');
$('.call').href=venue.reservation;
$('.community').href=venue.community;
$$('[data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon));
$('.photo-notice').textContent=photoNotice;
$('#stamp').textContent='Globus Music Hall · Меню от '+dateText(MENU.updated);
$('#services').innerHTML=`<div class="section-title"><h2>Дополнительно</h2></div>${rows([cork,...MENU.extras.filter(item=>item!==cork)])}`;
winter.init();
cardView.init();
showFeature();

renderNav();
renderCatalog();
setInterval(updateTeaser,60000);

function renderSaved() {
  const items=[...saved].map(id=>byKey.get(id));
  const events=Afisha.favorites();
  let html='<h1>Избранное</h1>';
  if (!items.length&&!events.length) {
    html+=`<div class="empty">${icon('heart',46)}
      <h2>Что запомнить на вечер?</h2><p>Нажмите на сердце рядом с блюдом или событием. Они появятся здесь на этом устройстве.</p>
      <div class="choices"><button data-route="menu">Открыть меню</button><button data-route="afisha">Афиша</button></div></div>`;
  }
  if (items.length) html+=`<div class="section-title"><h2>Меню</h2>${items.some(bill.eligible)?`<button class="plain bill-open" data-route="estimate" aria-haspopup="dialog">${icon('calculator',19)} Посчитать</button>`:''}</div>${rows(items,true)}`;
  if (events.length) html+=`<div class="section-title"><h2>События</h2><button class="plain" id="export-dates">${icon('calendar-plus',18)} В календарь</button></div>
    ${events.map(event=>eventLine(event,true)).join('')}`;
  $('#saved').innerHTML=html;
  if ($('#export-dates')) $('#export-dates').onclick=()=>Afisha.exportSaved();
}

function correctLayout(value) {
  const from="`qwertyuiop[]asdfghjkl;'zxcvbnm,./";
  const to="ёйцукенгшщзхъфывапролджэячсмитьбю.";
  return [...value.toLowerCase()].map(c=>to[from.indexOf(c)] ?? c).join('');
}
function find(query) {
  // Match serving types against the product. A shared section title contains both
  // "бутылочное" and "баночное", and "б/а" otherwise becomes two single letters.
  const words=query
    .replace(/(^| )(?:б а|без алкоголя|безалко)(?= |$)/g,'$1безалкогольное')
    .replace(/(^| )на р[ао]злив(?:е)?(?= |$)/g,'$1разлив')
    .replace(/(^| )в ((?:бан|бутыл)к(?:е|ах))(?= |$)/g,'$1$2')
    .split(' ');
  const rank=item=>norm(item.n).startsWith(query)?0:norm(item.n).includes(query)?1:2;
  return products.filter(item=>words.every(word=>{
    if (word==='безалкогольное') return item.department==='soft';
    if (word==='пиво') return ['draft','bottled','soft_g1'].includes(item.category);
    if (/^р[ао]злив(ное|ной|ные)?$/.test(word)) {
      return item.category==='draft'||item.id.startsWith('cider_draft-')||item.terms.includes('розлив');
    }
    if (item.department==='soft'||item.category==='bottled'||item.category==='sidr') {
      if (/^(банк(а|е|ах|и)|баночн(ое|ый|ые))$/.test(word)) return item.pack==='Банка';
      if (/^бутыл(к(а|е|ах|и)|очн(ое|ый|ые))$/.test(word)) {
        return item.pack==='Бутылка'||item.id.startsWith('sidr_g0-')||item.v?.some(v=>v.pack==='Бутылка');
      }
    }
    if (word==='рич'||word==='rich') return /(^| )(рич|rich)( |$)/.test(item.terms);
    if (word==='апа'||word==='apa') return /(^| )(апа|apa)( |$)/.test(item.terms);
    if (word==='ипа'||word==='ipa') return /(^| )(ипа|ipa)( |$)/.test(item.terms);
    if (item.terms.includes(word)) return true;
    const stem=word.replace(/(ыми|ами|ого|ая|ой|ые|ыи|ый|ий|ом|ами|ей|ов|ка|а|и|ы|у|я|о)$/, '');
    return stem.length>=4 && item.terms.split(' ').some(token=>token.startsWith(stem));
  })).sort((a,b)=>rank(a)-rank(b));
}
function renderSearch() {
  const input=$('#query');
  const raw=input.value.trim();
  let query=norm(raw);
  $('#erase').hidden=!input.value;
  const suggestions=['Бургер','Морс','Жульен','Сидр','Чизкейк','Новинки','Пробковый сбор'];
  const help=`<h2>Попробуйте найти</h2><div class="choices">${suggestions.map(s=>`<button data-suggest="${s}">${s}</button>`).join('')}</div>`;
  let found=query ? find(query) : [];
  const matchingEvents=query?PROGRAM.events.filter(event=>{
    const terms=norm(join([event.title,event.organizer,event.edition,event.format,event.group,dateText(event.date)]));
    return query.split(' ').every(word=>terms.includes(word));
  }):[];
  let correction='';
  if (!found.length && !matchingEvents.length && /[a-z]/i.test(raw)) {
    const converted=norm(correctLayout(raw));
    if (converted && converted!==query) {
      found=find(converted);
      if (found.length) correction=`По запросу «${converted}» · `;
    }
  }
  const total=found.length+matchingEvents.length;
  $('#matches').textContent=!raw ? '' : total ? correction+'Найдено: '+total : 'Ничего не нашли. Попробуйте другое название или ингредиент.';
  const events=matchingEvents.length ? '<h2>Афиша</h2>'+matchingEvents.map(event=>eventLine(event,false,true)).join(''):'';
  const items=found.length ? (events?'<h2>Меню</h2>':'')+rows(found,true):'';
  $('#results').innerHTML=total ? events+items : help;
  scrollTo(0,0);
}
let timer;
$('#query').oninput=()=>{clearTimeout(timer);timer=setTimeout(renderSearch,90)};
$('#query').onkeydown=e=>{if (e.key==='Enter') e.target.blur()};
$('#erase').onclick=()=>{$('#query').value='';renderSearch();$('#query').focus()};

function detail(item) {
  const ageNote=item.alcohol?`<p class="age">${age} Чрезмерное употребление алкоголя вредит вашему здоровью.</p>`:'';
  const contents=item.li ? `<ul>${item.li.map(line=>`<li>${esc(line)}</li>`).join('')}</ul>` : `<p>${esc(item.d)}</p>`;
  const policy=item===cork ? `<div class="conditions"><p>До проноса напитков в зал согласуйте их подачу с администратором, письменно подтвердите заказ и оплатите его. За напитки в личных вещах сбор не взимается.</p>
    <p><b>В общедоступном зале пить свой алкоголь запрещено даже после оплаты сбора.</b></p>
    <button data-route="rules" class="plain">Все условия и ограничения ${icon('arrow-right',18)}</button></div>`:'';
  const label=join([item.note,item.nw?"Новинка":"",item.pack,...item.taste,item.a]);
  const allergy=item.department!=='extras' ? '<p class="caution">Если у вас аллергия, уточните состав у официанта до заказа.</p>' : '';
  const disclaimer=item.img && (item.department!=='extras'||item.img==='lemon_wedges')
    ? `<p class="disclaimer">${icon('camera',17)}<span><strong>Изображение носит рекламный характер.</strong> Внешний вид блюда или напитка, посуда и подача могут существенно отличаться.</span></p>`:'';
  const counter=sequence.indexOf(item.id)+1;
  return `<div class="detail" data-type="${item.department}" data-media="${item.img||item.ic}">
    <div class="detail-photo">${item.img?`<div class="photo-window">${picture(item,true)}</div>`:picture(item,true)}
      <button class="round dismiss" data-back="menu" aria-label="Закрыть" autofocus>${icon('x')}</button>${heart(item)}
      ${item.img?`<button class="zoom" aria-label="Рассмотреть фото" aria-expanded="false">${icon('maximize-2',17)}</button>`:''}
    </div>
    <div class="detail-body">
      <div class="kicker">${esc(label)}</div>
      <h2 id="sheet-name">${esc(item.n)}</h2>
      <div class="detail-prices">${priceDetails(item,true)}</div>
      ${contents}${policy}${disclaimer}${allergy}${ageNote}
    </div>
    <div class="detail-controls">
      <button class="plain" data-share="${keyOf(item)}">${icon('share-2',18)} Поделиться</button>
      <span><button class="round" data-step="-1" aria-label="Предыдущая позиция">${icon('chevron-left')}</button>
      <small aria-live="polite" aria-atomic="true">${counter} / ${sequence.length}</small>
      <button class="round" data-step="1" aria-label="Следующая позиция">${icon('chevron-right')}</button></span>
    </div></div>`;
}
let stepDirection=0;
let sequence=[];
let currentItem;
function showSheet(html) {
  const focused=document.activeElement?.dataset.step;
  if (sheet.contains($('#toast'))) document.body.append($('#toast'));
  sheet.innerHTML=html;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop=0;
  const target=focused ? sheet.querySelector(`[data-step="${focused}"]`) : sheet.querySelector('[data-back]');
  target?.focus({preventScroll:true});
}
function showItem(item) {
  currentItem=item;
  if (!sequence.includes(item.id)) {
    sequence=products.filter(it=>it.category===item.category).map(it=>it.id);
  }
  const replacing=sheet.open;
  showSheet(detail(item));
  cardView.open(item,replacing,stepDirection);
  stepDirection=0;
  if (sequence.length<2) $('.detail-controls > span').hidden=true;
}
function step(delta) {
  if (!currentItem||sequence.length<2) return;
  stepDirection=delta;
  const index=sequence.indexOf(currentItem.id);
  go('item='+encodeURIComponent(sequence[(index+delta+sequence.length)%sequence.length]),true);
}
onSwipe(sheet,delta=>{if(!sheet.querySelector('.is-zoomed')) step(delta)});
sheet.oncancel=event=>{event.preventDefault(); if(!cardView.collapse()) back()};
sheet.onclick=event=>{if(event.target===sheet)back()};

async function share(key) {
  const item=byKey.get(key);
  const text=item?join([venue.name,item.n,...(item.v||[item]).map(v=>join([v.w,money(v.p)]))]) : 'Меню '+venue.name+' · '+venue.city;
  const payload={title:venue.name,text};
  if (location.hostname.endsWith('.github.io')) payload.url=venue.menu+(item?'#item='+encodeURIComponent(key):'#menu');
  try {
    if (navigator.share) await navigator.share(payload);
    else {
      await navigator.clipboard.writeText([text,payload.url].filter(Boolean).join('\n'));
      toast('Скопировано');
    }
  } catch(error) {
    if (error.name!=='AbortError') window.prompt('Скопируйте текст',payload.url||text);
  }
}

let currentPage='menu';
let pendingGroup;
const offsets={};
const pageMap={afisha:'events',rules:'guests','guest-rules':'guests',services:'guests'};
// Keep bookmarks created before several bar sections were combined.
function selectLegacyGroup(route) {
  if (groups.has(route)) return false;
  for (const [id, group] of groups) {
    if (!group.blocks.some(block => block.id === route)) continue;
    selectGroup(group.department, id);
    const heading = $$('#catalog [data-subgroup]').find(node => node.dataset.subgroup === route);
    if (heading) {
      const bar = $('#catalog-nav').getBoundingClientRect().bottom;
      scrollBy(0, heading.getBoundingClientRect().top - bar - 12);
    }
    history.replaceState(history.state, '', '#menu');
    return true;
  }
  return false;
}
function navigate() {
  let route;
  try {route=decodeURIComponent(location.hash.slice(1))||'menu'} catch {route='menu'}
  if (route==='main') {$('#main').focus();return}
  const item=route.startsWith('item=') && byKey.get(currentId(route.slice(5)));
  const surprise=route==='surprise' && winter.active();
  const estimate=route==='estimate';
  const overlay=item || surprise || estimate || route==='categories';
  const fromSheet=sheet.open&&!overlay;
  const eventId=route.startsWith('event=')?route.slice(6):route.startsWith('day=')?route:null;
  const category=groups.get(route);
  const target=eventId?'events':pageMap[route] || route;
  const page=overlay ? currentPage : ['events','saved','guests','search'].includes(target) ? target : 'menu';
  const changed=currentPage!==page;
  if (changed) offsets[currentPage]=window.scrollY;
  if (sheet.open && !overlay) {
    if (sheet.contains($('#toast'))) document.body.append($('#toast'));
    const closingItem=currentItem;
    sheet.close();
    if(closingItem)cardView.restore();
    currentItem=null;
  }
  if (page!=='events') Afisha.hide();
  currentPage=page;
  $$('#main > section').forEach(part=>part.hidden=part.id!==page);
  $('.foot').hidden=page==='search' || page==='events';
  const active=page==='events'?'afisha':page==='search'?'menu':page;
  for (const a of $$('.primary a')) {
    if (a.dataset.route===active) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  const title=page==='search'?'Поиск':navigation.find(n=>n[0]===active)[1];
  document.title=`${item?item.n:title} · Globus Music Hall`;
  if (estimate) return bill.open();
  if (surprise) return winter.surprise();
  if (item) {
    if (!sheet.open || item!==currentItem) showItem(item);
    cardView.syncZoom();
    return;
  }
  if (route==='categories') return showSheet(categorySheet());
  if (page==='events') Afisha.show(eventId);
  if (page==='saved' && (changed||!fromSheet)) renderSaved();
  if (page==='search' && changed) {
    renderSearch();
    $('#query').focus({preventScroll:true});
  }
  if (changed) {
    if(page==='menu') cardView.edges();
    cardView.arrive(page);
    scrollTo(0,offsets[page]||0);
    if (!eventId && page!=='search') $('#main').focus({preventScroll:true});
  }
  if (route==='rules'||route==='guest-rules') $('#guest-rules').scrollIntoView();
  if (route==='services') $('#services').scrollIntoView();
  if (fromSheet && !pendingGroup && !changed) return;
  if (pendingGroup) {
    selectGroup(...pendingGroup);
    pendingGroup=null;
  } else if (selectLegacyGroup(route)) return;
  else if (category && route!=='extras') selectGroup(category.department,route);
  else if (route==='kitchen'||route==='soft'||route==='bar') selectGroup(route);
  else if (route==='new') selectGroup('kitchen','new');
  else if (route==='extras') go('services',true);
  if (category || ['new','kitchen','bar','soft'].includes(route)) {
    if (route!=='extras') history.replaceState(history.state,'','#menu');
  }
}
if ('scrollRestoration' in history) history.scrollRestoration='manual';
window.addEventListener('popstate',navigate);
document.addEventListener('click',event=>{
  const b=event.target.closest('a,button');
  if (!b||event.metaKey||event.ctrlKey||event.shiftKey) return;
  const d=b.dataset;
  if (d.route) {
    event.preventDefault();
    if (b.closest('.primary,.mast') && d.route!=='search') offsets[pageMap[d.route]||d.route]=0;
    if (d.route==='menu' && currentPage==='menu' && !sheet.open) {
      selectGroup('kitchen');
      scrollTo(0,0);
    }
    if (location.hash==='#'+d.route) {
      if (d.route==='rules') $('#guest-rules').scrollIntoView();
      else scrollTo(0,0);
    } else go(d.route);
  } else if (d.back) {
    if(!cardView.collapse()) back(d.back);
  }
  else if (d.item) {
    cardView.origin(b);
    const list=b.closest('.grid,.rows');
    sequence=list?[...list.querySelectorAll('[data-item]')].map(btn=>btn.dataset.item):[];
    go('item='+encodeURIComponent(d.item));
  } else if (d.step) step(Number(d.step));
  else if (d.like) { toggleItem(d.like); cardView.pulse(b) }
  else if (d.unsave) {Afisha.toggle(d.unsave);renderSaved()}
  else if (d.dept) selectGroup(d.dept);
  else if (d.group) selectGroup(menuState.department,d.group);
  else if (d.pick) {pendingGroup=[d.pick,d.key];back()}
  else if (d.filter) {
    menuState.filter=d.filter;
    renderCatalog();
    cardView.reveal();
    const selected=$('.styles [aria-pressed=true]');
    selected.focus({preventScroll:true});
    selected.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  else if (d.share!==undefined) share(d.share);
  else if (d.suggest) {$('#query').value=d.suggest;renderSearch()}
});
document.addEventListener('keydown',event=>{
  if (sheet.open && currentItem && !sheet.querySelector('.is-zoomed') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    step(event.key==='ArrowLeft'?-1:1);
  } else if (!sheet.open && currentPage==='search' && event.key==='Escape') {
    event.preventDefault();
    back();
  } else if (!document.querySelector('dialog[open]') && event.key==='/' && !event.target.matches('input,select,textarea')) {
    event.preventDefault();
    go('search');
  }
});
navigate();
