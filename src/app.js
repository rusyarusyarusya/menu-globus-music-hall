'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const norm = text => text.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}%]+/gu, ' ').trim();
const money = value => value.toLocaleString('ru-RU') + ' ₽';
const join = parts => parts.filter(Boolean).join(' · ');
const dateText = date => new Date(date+'T12:00:00Z').toLocaleDateString('ru-RU',
  {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
const photoNotice = 'Фотографии и иллюстрации носят рекламный характер. Внешний вид блюд и напитков, оформление, посуда и подача могут существенно отличаться от изображений в меню.';
const age = '18+ · Продажа алкоголя лицам младше 18 лет запрещена.';
const sheet = $('#sheet');
const venue = PROGRAM.venue;
function icon(name, size=22) {
  if (!ICONS[name]) throw Error('Отсутствует значок ' + name);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}
let toastTimer;
function toast(text) {
  const element = $('#toast');
  const parent = sheet.open ? sheet : document.body;
  if (element.parentElement !== parent) parent.append(element);
  element.textContent = text;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'), 2000);
}
function go(route, replace=false) {
  if (location.hash === '#' + route) {
    if (route === 'menu') scrollTo(0,0);
    return;
  }
  const previous = history.state?.level || 0;
  history[replace ? 'replaceState' : 'pushState']({level:previous+(replace ? 0 : 1)}, '', '#' + route);
  navigate();
}
function back(fallback='menu') {
  if (history.state?.level) history.back();
  else go(fallback, true);
}
window.Globus = {icon, toast, go, back};

const products = [];
const byKey = new Map();
// Keep shared links, favourites and serving counts when the display name changes.
const formerIds = new Map();
const currentId = key => formerIds.get(key) || key;
const groups = new Map();
const departments = [
  {id:'kitchen', name:'Кухня', icon:'chef-hat', groups:['burgers','hotdishes','appetizers','salads','fry','desserts','snacks','sauces']},
  {id:'bar', name:'Бар', icon:'martini', groups:['draft','sidr','bottled','spirits','wines','bar_cocktails']},
  {id:'soft', name:'Без алкоголя', icon:'coffee', groups:[]}
];
const shortTitles = {hotdishes:'Горячее',snacks:'Снеки и сеты', draft:'Разливное', bottled:'Бутылочное', spirits:'Крепкое', wines:'Вина', bar_cocktails:'Коктейли', soft_lemon:'Лимонады', soft_g1:'Б/а пиво', soft_sparkling:'Игристое', soft_juice:'Соки', colddrinks:'Морс и смузи'};
const names = {wines:'Вина', bottled:'Бутылочное и баночное пиво'};
const order = ['strawberry_cheesecake','squid','raznosoly','julienne_shrimp','black_forest','strips','strudel','pollock','smiles','julienne_chicken'];
const savedKey = 'globus.menu.saved.v1';

function register(group, section) {
  const alcohol = group.items[0]?.alcohol;
  const department = alcohol ? 'bar' : section.id;
  const category = alcohol && group.id !== 'bar_cocktails' ? section.id : group.id;
  const title = names[category] || (category === section.id ? section.title : group.g);
  if (!groups.has(category)) groups.set(category, {title, department, blocks:[]});
  if (department === 'soft') departments[2].groups.push(category);
  if (group.id === 'snacks') group.items = [...MENU.sets,...group.items];
  groups.get(category).blocks.push(group);
  for (const item of group.items) {
    // The same name can appear in different categories, e.g. on tap and bottled.
    const slug = norm(item.n).replaceAll(' ', '-');
    const id = group.id + '-' + slug;
    if (byKey.has(id)) throw Error('Повтор позиции ' + id);
    const note = item.subcategory || join([title,group.g === title ? '' : group.g]);
    const pack=item.pack || (category==='bottled' ? ({can:'Банка',bottle:'Бутылка'}[item.ic] || '') : '');
    const taste=[...(item.s||[])].map(x=>({'фильтр.':'фильтрованное','нефильтр.':'нефильтрованное','неосветл.':'неосветлённое','пастериз.':'пастеризованное','непастериз.':'непастеризованное'})[x]||x);
    Object.assign(item,{pack,taste});
    const terms = [pack,...taste,item.n,item.pos,item.d,item.a,item.s?.join(' '),item.li?.join(' '),note,
      item.v?.map(x=>join([x.w,x.pack])).join(' ') || item.w, item.nw ? 'новинка новинки':'',
      group.id==='soft_g1' ? 'б/а пиво безалкогольное' : '',
      category==='draft' || category==='bottled' ? 'пиво' : '',
      department === 'soft' ? 'без алкоголя':'', section.id === 'kitchen' ? 'кухня':''];
    Object.assign(item,{id,department,category,note,terms:norm(terms.join(' '))});
    byKey.set(id,item);
    if (item.oldId) formerIds.set(item.oldId,id);
    products.push(item);
  }
}
for (const section of MENU.sections) for (const group of section.groups) register(group,section);
register({id:'extras',g:'Дополнительно',items:MENU.extras},{id:'extras',title:'Дополнительно'});
const cork = products.find(item=>item.img === 'service_corkage');
cork.w='за ёмкость';
cork.d='За каждую бутылку, банку, пакет или другую ёмкость любого объёма, включая воду. В стоимость входят сервировка стола, посуда и подача.';
cork.terms += ' свои напитки алкоголь вода за емкость';
function readSaved() {
  try {
    return new Set(JSON.parse(localStorage.getItem(savedKey) || '[]').map(currentId).filter(key=>byKey.has(key)));
  } catch { return new Set() }
}
let saved = readSaved();
function keyOf(item) {return esc(item.id)}
function likeLabel(item) {
  return (saved.has(item.id) ? 'Убрать из избранного' : 'В избранное') + ' · ' + item.n;
}
function heart(item) {
  return `<button class="like round" data-like="${keyOf(item)}" aria-label="${esc(likeLabel(item))}" aria-pressed="${saved.has(item.id)}">${icon('heart',20)}</button>`;
}
function syncLikes() {
  for (const button of $$('[data-like]')) {
    const item = byKey.get(button.dataset.like);
    button.setAttribute('aria-pressed',saved.has(item.id));
    button.setAttribute('aria-label',likeLabel(item));
  }
  if (!$('#saved').hidden) renderSaved();
  cardView.count();
  bill.refresh();
}
function toggleItem(key) {
  if (saved.has(key)) saved.delete(key);
  else saved.add(key);
  try {
    localStorage.setItem(savedKey,JSON.stringify([...saved]));
  } catch {
    toast('Избранное доступно до закрытия страницы');
  }
  syncLikes();
}
window.addEventListener('storage',event=>{
  if (event.key===savedKey || event.key===null) saved=readSaved();
  syncLikes();
});
function picture(item,full=false) {
  if (!item.img) return vessel(item.tone,VESSELS[item.ic]);
  const key = item.img;
  const src = full ? IMG[key] : (THUMBS[key] || IMG[key]);
  return `<img class="photo-${item.img}" alt="${esc(item.n)}" src="${src}" loading="${full?'eager':'lazy'}" decoding="async">`;
}
function priceDetails(item,showPack=false) {
  if (item.v) return item.v.map(option=>`<span class="cost"><span>${esc(join([option.w,showPack && option.pack]))}</span><b>${money(option.p)}</b></span>`).join('');
  return `<span class="cost"><span>${esc(item.w)}</span><b>${money(item.p)}</b></span>`;
}
// Keep Russian one-letter prepositions and conjunctions with the next word when space allows.
function titleText(name) {
  return esc(name).replace(/(^|\s)([сиквуо]) (?=[а-яё]{1,10}(?:\s|$))/gi,'$1$2 ');
}
function card(item) {
  return `<article class="product" data-media="${item.img || item.ic}" data-grouping="${item.department}">
    <button class="product-link" data-item="${keyOf(item)}" aria-haspopup="dialog">
      <span class="tile">${picture(item)}</span>
      <span class="product-name">${titleText(item.n)}</span>
      <span class="product-cost">${priceDetails(item)}</span>
    </button>${heart(item)}</article>`;
}
function row(item,context=false) {
  const more = join([item.pack,...item.taste,item.a]);
  return `<article class="line-item" data-media="${item.img||item.ic}">
    <button class="row-link" data-item="${keyOf(item)}" aria-haspopup="dialog">
      <span class="thumb">${picture(item)}</span>
      <span class="row-body"><b>${esc(item.n)}</b>
      ${context ? `<small>${esc(join([item.note,item.nw?'Новинка':'']))}</small>` : ''}
      ${more ? `<small>${esc(more)}</small>` : ''}</span>
      <span class="variants">${priceDetails(item)}</span>
    </button>${heart(item)}</article>`;
}
function cards(items) {
  if (cardView.compact()) return rows(items);
  return `<div class="grid">${items.map(card).join('')}</div>`;
}
function rows(items, context=false) {
  return `<div class="rows">${items.map(item=>row(item,context)).join('')}</div>`;
}
function showFeature() {
  const item=products.find(p=>p.img==='burger13');
  const hero=$('#feature-link');
  hero.dataset.item=item.id;
  hero.setAttribute('aria-label',join([item.n,money(item.p),item.w]));
  const artwork=winter.cover();
  hero.innerHTML=`<img ${THUMBS[artwork] ? `srcset="${THUMBS[artwork]} 960w, ${IMG[artwork]} 1400w" sizes="(min-width:780px) 62vw, 100vw"`:''} src="${IMG[artwork]}" fetchpriority="high" alt="">
    <span class="headline">
      <span class="feature-name">Бургер<em>13 Rules</em></span>
      <span class="feature-price"><b>${money(item.p)}</b> <span>${item.w}</span>${icon('arrow-up-right',18)}</span>
    </span>`;
}
function onSwipe(element,action) {
  let start;
  element.addEventListener('touchstart',e=>{start=e.touches.length===1 ? e.touches[0] : null},{passive:true});
  element.addEventListener('touchend',e=>{
    if (!start || e.touches.length || e.changedTouches[0].identifier!==start.identifier) {start=null;return;}
    const end=e.changedTouches[0];
    const dx=end.clientX-start.clientX;
    if (Math.abs(dx)>48 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.7) action(dx<0?1:-1);
    start=null;
  },{passive:true});
  element.addEventListener('touchcancel',()=>{start=null},{passive:true});
}
const menuState = {department:'kitchen',group:'all',filter:''};
const filterLabels=['Все','Светлое','Тёмное','Нефильтрованное','От 6%'];
function styleMatches(item,filter) {
  if (filter==='От 6%') return parseFloat((item.a||'').replace(',','.'))>=6;
  return !filter || filter==='Все' || norm((item.s||[]).join(' ')).includes(norm(filter).slice(0,7));
}
function groupChip(id,label,selected,attr='group') {
  return `<button class="chip" data-${attr}="${esc(id)}" aria-pressed="${selected}">${esc(label)}</button>`;
}
function renderNav() {
  const {department,group}=menuState;
  cardView.sync();
  const dept=departments.find(d=>d.id===department);
  $('#depts').innerHTML=departments.map(d=>`<button data-dept="${d.id}" aria-pressed="${d.id===department}">${icon(d.icon,21)}${d.name}</button>`).join('');
  const keys=['all',...dept.groups,'new'];
  $('#groups').innerHTML=keys.map(key=>groupChip(key,({all:'Все',new:'Новинки'})[key] || shortTitles[key] || groups.get(key).title,group===key)).join('');
  const rail=$('#groups');
  const active=rail.querySelector('[aria-pressed=true]');
  rail.scrollLeft=active.offsetLeft - (rail.clientWidth-active.offsetWidth)/2;
  cardView.edges();
}
function catalogBlock(key) {
  const group=groups.get(key);
  const filterable=['draft','bottled'].includes(key);
  const filter=filterable && menuState.group===key ? menuState.filter : '';
  const action=filterable && menuState.group==='all' ? `<button class="plain" data-group="${key}">${icon('sliders-horizontal',17)} Фильтры</button>` : '';
  let markup=`<div class="section-title"><h2>${esc(group.title)}</h2>${action}</div>`;
  if (filterable && menuState.group===key) {
    markup+=`<div class="chips styles">${filterLabels.map(label=>groupChip(label,label,label===(filter||'Все'),'filter')).join('')}</div>`;
  }
  let count=0;
  for (const block of group.blocks) {
    const matches=block.items.filter(it=>styleMatches(it,filter));
    if (!matches.length) continue;
    count+=matches.length;
    if (block.g && block.g!==group.title) markup+=`<h3 class="subhead" data-subgroup="${esc(block.id)}">${esc(block.g)}</h3>`;
    markup+=group.department==='bar' ? rows(matches) : cards(matches);
  }
  return markup+(count ? '' : '<p class="empty">Нет совпадений. Выберите другой фильтр.</p>');
}
function eventLine(event,savedList=false,searchList=false) {
  const stamp=new Date(event.date+'T12:00:00Z');
  const month=stamp.toLocaleString('ru-RU',{month:'short',timeZone:'UTC'}).replace('.','');
  return `<div class="event-line" data-kind="${esc(event.style)}"><button data-route="event=${esc(event.id)}">
    <span class="day"><b>${stamp.getUTCDate()}</b>${month}</span>
    <span class="event-info"><small>${esc((savedList||searchList)?dateText(event.date):'Ближайшее событие')}</small><b>${esc(join([event.title,event.edition]))}</b><span>${esc(join([event.startTime,event.organizer||event.format||event.group]))}</span></span>
    ${icon('chevron-right')}</button>${savedList ? `<button class="like round" aria-pressed="true" aria-label="Убрать из избранного · ${esc(event.title)}" data-unsave="${esc(event.id)}">${icon('heart',20)}</button>`:''}</div>`;
}
function updateTeaser() {
  const target=$('#playbill');
  if (!target) return;
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:venue.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
  const p=Object.fromEntries(parts.map(t=>[t.type,t.value]));
  const now=`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  const next=PROGRAM.events.filter(e=>e.date+'T'+(e.startTime||'23:59')>=now).sort((a,b)=>(a.date+(a.startTime||'23:59')).localeCompare(b.date+(b.startTime||'23:59')))[0];
  if (target.dataset.next===(next?.id||'')) return;
  target.dataset.next=next?.id||'';
  const date=next?new Date(next.date+'T12:00:00Z'):null;
  const month=date?.toLocaleDateString('ru-RU',{month:'short',timeZone:'UTC'}).replace('.','');
  target.innerHTML=`
     <button class="live-art" data-route="afisha">
       <img loading="lazy" src="${IMG[winter.poster()]}" alt="">
       <span>Афиша</span>
     </button>
     <div class="ticket">
       ${next ? `<button class="live-next" data-route="event=${esc(next.id)}">
         <span class="date-stamp"><strong>${date.getUTCDate()}</strong> ${month}</span>
         <span><b>${esc(next.title)}</b><small>${esc(join([next.startTime,next.organizer||next.format||next.group]))}</small></span>
       </button>` : `<span class="ticket-empty">${icon("calendar-days")} Афиша Globus</span>`}
       <button class="live-program" data-route="afisha">Вся афиша ${icon('arrow-up-right',16)}</button>
     </div>`;
}
function renderCatalog() {
  const {department,group}=menuState;
  const dept=departments.find(d=>d.id===department);
  const fresh=products.filter(item=>item.nw && item.department===department)
    .sort((a,b)=>order.indexOf(a.img)-order.indexOf(b.img));
  let markup=department==='bar'?`<div class="age">${age}</div>`:'';
  if ((group==='all'||group==='new') && fresh.length) {
    const more=group==='all'&&fresh.length>4 ? `<button data-group="new" class="plain">Все ${fresh.length} ${icon('arrow-right',18)}</button>`:'';
    const items=group==='all' ? fresh.slice(0,4):fresh;
    markup+=`<div class="section-title"><h2>Новинки</h2>${more}</div>${department==='bar'?rows(items,true):cards(items)}`;
  }
  if (group==='all') {

    markup+=dept.groups.map(catalogBlock).join('');
  } else if (group!=='new') markup+=catalogBlock(group);
  markup+=`<button class="rules-link" data-route="rules">${icon('book-open',20)} Правила посещения и пробковый сбор ${icon('chevron-right',18)}</button>`;
  $('#catalog').innerHTML=markup;
  updateTeaser();
}
function selectGroup(department,group='all') {
  const oldFocus=document.activeElement;
  const focusKey=oldFocus?.dataset.dept?'dept':oldFocus?.dataset.group?'group':'';
  const focusValue=oldFocus?.dataset[focusKey];
  menuState.department=department;
  menuState.group=group;
  menuState.filter='';
  renderNav();
  renderCatalog();
  const offset=$('#catalog-nav').previousElementSibling.getBoundingClientRect().bottom+scrollY-$('.mast').offsetHeight;
  scrollTo(0,Math.max(0,offset));
  if(focusKey) document.querySelector(`#catalog-nav [data-${focusKey}="${focusValue}"]`)?.focus({preventScroll:true});
  cardView.reveal();
}
function categorySheet() {
  return `<div class="drawer"><div class="section-title"><h2 id="sheet-name">Разделы меню</h2>
    <button data-back="menu" class="round" aria-label="Закрыть">${icon('x')}</button></div>
    ${departments.map(d=>`<div class="subhead">${icon(d.icon,20)} ${d.name}</div><div class="choices">
    ${['new',...d.groups].map(k=>`<button data-pick="${d.id}" data-key="${k}">${k==='new'?'Новинки':esc(groups.get(k).title)}</button>`).join('')}</div>`).join('')}
    <button class="rules-link" data-route="services">Дополнительные услуги ${icon('chevron-right',18)}</button></div>`;
}
