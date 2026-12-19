;(() => {
  'use strict';

  const { venue, hosts = {}, events } = PROGRAM;
  const { icon, go, back, toast } = window.Globus;
  const root = document.getElementById('events');
  const el = id => root.querySelector('#ev-' + id);
  const ordered = [...events].sort((a, b) =>
    (a.date + (a.startTime || '23:59')).localeCompare(b.date + (b.startTime || '23:59'))
  );
  const byId = new Map(ordered.map(event => [event.id, event]));
  const months = [...new Set(ordered.map(event => event.date.slice(0, 7)))];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const join = values => values.filter(Boolean).join(' · ');
  const cap = value => value[0].toUpperCase() + value.slice(1);
  const dateObject = date => new Date(date + 'T12:00:00Z');
  const shift = (date, count) => {
    const d = dateObject(date);
    d.setUTCDate(d.getUTCDate() + count);
    return d.toISOString().slice(0, 10);
  };
  const formatDate = options => {
    const fmt = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', ...options });
    return date => fmt.format(dateObject(date));
  };
  const fullDate = formatDate({ year: 'numeric', day: 'numeric', month: 'long' });
  const shortDate = formatDate({ day: 'numeric', month: 'long' });
  const monthTitle = formatDate({ month: 'long' });
  const monthAbbr = formatDate({ month: 'short' });
  const weekday = formatDate({ weekday: 'long' });
  const venueClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: venue.zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  function localParts(instant) {
    return Object.fromEntries(venueClock.formatToParts(instant).map(part => [part.type, part.value]));
  }
  function today() {
    const { year, month, day } = localParts(Date.now());
    return [year, month, day].join('-');
  }
  // Calendar downloads use UTC even when the visitor's phone is in another time zone.
  function utc(date, time) {
    const target = Date.parse(date + 'T' + time + ':00Z');
    let instant = target;
    for (let i = 0; i < 3; i++) {
      const p = localParts(instant);
      const diff = target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      if (!diff) break;
      instant += diff;
    }
    return instant;
  }
  function timing(event) {
    const start = utc(event.date, event.startTime || '00:00');
    let endDate = event.endDate || event.date;
    if (!event.endTime || (!event.endDate && event.endTime < event.startTime)) {
      endDate = shift(endDate, 1);
    }
    return { start, end: utc(endDate, event.endTime || '00:00') };
  }
  const times = new Map(ordered.map(event => [event.id, timing(event)]));
  const past = event => times.get(event.id).end <= Date.now();
  function status(event) {
    if (past(event)) return 'Прошло';
    if (event.startTime && event.endTime && times.get(event.id).start <= Date.now()) return 'Идёт сейчас';
    if (event.date === today()) return 'Сегодня';
    return '';
  }
  const price = event => event.price == null ? '' :
    new Intl.NumberFormat('ru-RU').format(event.price) + ' ₽' + (event.perPerson ? ' / чел.' : '');
  const timeLabel = event => [event.startTime, event.endTime].filter(Boolean).join('–');
  const phoneText = phone => phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 $1 $2-$3-$4');
  function contacts(event) {
    const host = hosts[event.host] || event.contacts?.find(entry => entry.phone);
    const archived = past(event);
    const phones = [];
    if (host?.phone) {
      const label = event.phoneLabel || (event.isQuiz ? 'Запись на квиз' : 'Запись на мероприятие');
      phones.push({ ...host, organizer: true, label: archived ? 'Контакт организатора' : label });
    }
    if (!event.isQuiz && !archived) {
      phones.push({
        label: 'Бронь по телефону', phone: venue.booking, name: venue.administrator + ' · администратор бара'
      });
    }
    phones.push({ label: 'Дополнительная информация', phone: venue.information });
    const links = (event.contacts || []).map(item => ({
      url: archived && item.archiveUrl || item.url,
      label: archived && item.archiveLabel || item.label,
      registration: !archived && item.kind === 'registration'
    })).filter(item => /^https:\/\//i.test(item.url));
    return { phones, links };
  }

  const storageKey = 'globus.afisha.saved.v1';
  function readSaved() {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(ids)) return new Set(ids.filter(id => byId.has(id)));
    } catch {}
    return new Set();
  }
  let saved = readSaved();
  const favorites = () => ordered.filter(event => saved.has(event.id));
  const savedLabel = id => saved.has(id) ? 'Убрать из избранного' : 'В избранное';
  function toggle(id) {
    if (!byId.has(id)) return;
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
    } catch {
      notify('Избранное сохранено до закрытия страницы');
    }
    syncHearts();
    if (el('saved').checked && mode === 'search' && !dialog.open) render();
    return saved.has(id);
  }
  function syncHearts() {
    for (const button of root.querySelectorAll('[data-ev-like]')) {
      const id = button.dataset.evLike;
      button.setAttribute('aria-pressed', saved.has(id));
      button.setAttribute('aria-label', savedLabel(id) + ' · ' + byId.get(id).title + ', ' + fullDate(byId.get(id).date));
    }
    if (mode === 'calendar') markSavedDates();
  }
  function heart(item) {
    return `<button type="button" class="ev-icon ev-like" data-ev-like="${esc(item.id)}"
      aria-pressed="${saved.has(item.id)}" aria-label="${esc(savedLabel(item.id) + ' · ' + item.title + ', ' + fullDate(item.date))}">
      ${icon('heart', 20)}</button>`;
  }
  const normalize = text => text.toLocaleLowerCase('ru').replace(/ё/g, 'е')
    .replace(/[«»„“”"]/g, '').replace(/[‐‑–—-]/g, ' ').replace(/\s+/g, ' ').trim();
  function searchable(item) {
    const values = [item.title, item.edition, item.group, item.organizer, fullDate(item.date), weekday(item.date),
      monthTitle(item.date), item.format, item.note, item.age, item.price, timeLabel(item)];
    const { phones, links } = contacts(item);
    for (const phone of phones) values.push(phone.label, phone.name, phone.phone, phone.phone.slice(-10));
    for (const link of links) values.push(link.label, link.url);
    return normalize(values.filter(Boolean).join(' '));
  }
  function filterEvents() {
    const query = el('query').value.trim();
    const category = el('category').value;
    const period = el('period').value;
    const savedOnly = el('saved').checked;
    const date = query.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2}|\d{4}))?\.?$/);
    const iso = query.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const digits = query.replace(/\D/g, '');
    const phone = /^[+\d ().–—-]+$/.test(query) && digits.length >= 7;
    const terms = phone ? [digits.slice(-10)] : normalize(query).split(' ');
    return ordered.filter(item => {
      if (savedOnly && !saved.has(item.id)) return false;
      if (category && (category === 'Квизы' ? !item.isQuiz : category !== item.group)) return false;
      if (period === 'past' && !past(item) || period === 'next' && past(item)) return false;
      if (date || iso) {
        const [year, monthNumber, day] = item.date.split('-');
        if (iso) return year === iso[1] && +monthNumber === +iso[2] && +day === +iso[3];
        return +date[1] === +day && +date[2] === +monthNumber && (!date[3] || year.endsWith(date[3]));
      }
      const record = searchable(item);
      return terms.every(term => record.includes(term));
    });
  }

  const categories = new Set(ordered.some(item => item.isQuiz) ? ['Квизы'] : []);
  for (const item of ordered) if (item.group) categories.add(item.group);
  const monthName = key => cap(monthTitle(key + '-01')) + ' ' + key.slice(0, 4);
  let mode = 'next';
  let activeDay = '';
  let activeMonth = months.find(key => key >= today().slice(0, 7)) || months.at(-1) || today().slice(0, 7);
  let previousMode = 'next';
  let currentEvent = null;
  let clockKey = '';

  root.innerHTML = `
    <div class="ev-hero">
      <div class="ev-art"><img alt="" decoding="async" loading="lazy" src="${IMG[winter.poster()]}"></div>
      <h1>Афиша</h1>
      <div class="ev-location">${icon('map-pin', 16)}${esc(venue.city)}</div>
    </div>
    <div class="ev-wrap">
      <div class="ev-toolbar" role="group" aria-label="Показать события">
        <div class="ev-modes">
          <button type="button" data-ev-mode="next">Ближайшие</button>
          <button type="button" data-ev-mode="calendar">Календарь</button>
          <button type="button" data-ev-mode="past">Архив</button>
        </div>
        <button type="button" class="ev-icon" id="ev-find" aria-label="Поиск и фильтры" aria-controls="ev-filters" aria-expanded="false">${icon('sliders-horizontal', 21)}</button>
      </div>
      <form id="ev-filters" hidden role="search" aria-label="Поиск по всей афише">
        <label class="ev-input">${icon('search', 19)}<input type="search" id="ev-query" aria-label="Поиск по всей афише" placeholder="Название, дата, организатор…" autocomplete="off"></label>
        <div class="ev-selects">
          <select id="ev-category" aria-label="Формат события"><option value="">Все форматы</option>${[...categories].map(name => `<option>${esc(name)}</option>`).join('')}</select>
          <select id="ev-period" aria-label="Период"><option value="">Все даты</option><option value="next">Ближайшие</option><option value="past">Архив</option></select>
        </div>
        <div class="ev-choice"><label><input type="checkbox" id="ev-saved"> В избранном</label><button type="reset">Сбросить</button></div>
      </form>
      <div id="ev-calendar" hidden>
        <div class="ev-month-nav">
          <button type="button" class="ev-icon" id="ev-prev" aria-label="Предыдущий месяц">${icon('chevron-left')}</button>
          <select id="ev-month" aria-label="Месяц">${months.map(m => `<option value="${m}">${monthName(m)}</option>`).join('')}</select>
          <button type="button" class="ev-icon" id="ev-next" aria-label="Следующий месяц">${icon('chevron-right')}</button>
        </div>
        <div id="ev-days"></div>
        <div class="ev-legend"><span>Впереди</span><span>Прошло</span><span id="ev-mark">${icon('heart', 13)}Избранное</span><button type="button" id="ev-today">Сегодня</button></div>
      </div>
      <div id="ev-status" class="ev-sr" role="status"></div>
      <div id="ev-agenda"></div>
      <a class="ev-info" href="tel:${esc(venue.information)}">${icon('phone', 18)}<span>Вопросы об афише<strong>${phoneText(venue.information)}</strong></span></a>
    </div>
    <dialog id="ev-dialog" aria-labelledby="ev-title">
      <div class="ev-sheet">
        <div class="ev-sheet-top">
          <span class="ev-artwork" aria-hidden="true"></span>
          <div id="ev-heading"></div>
          <button type="button" class="ev-icon" id="ev-close" aria-label="Закрыть" autofocus>${icon('x', 22)}</button>
        </div>
        <div id="ev-detail"></div>
        <div role="status" id="ev-feedback"></div>
      </div>
    </dialog>`;
  const dialog = el('dialog');

  function eventCard(event) {
    const stamp = status(event);
    const description = event.edition || event.organizer || event.format || event.group;
    const time = join([stamp || weekday(event.date), timeLabel(event)]);
    const details = join([description, price(event), event.age]);
    return `<article class="ev-card" data-kind="${esc(event.style)}" data-past="${past(event)}">
      <span class="ev-artwork" aria-hidden="true"></span>
      <button type="button" class="ev-open" data-ev-id="${esc(event.id)}" aria-haspopup="dialog">
        <time datetime="${event.date}" aria-label="${fullDate(event.date)}">
          <b>${event.date.slice(-2)}</b><span>${monthAbbr(event.date).replace('.', '')}</span>
        </time>
        <span class="ev-name"><small>${esc(time)}</small><strong>${esc(event.title)}</strong>
          <span>${esc(details)}</span></span>
      </button>${heart(event)}
    </article>`;
  }
  function agenda(items, reverse) {
    let group = '';
    let output = '';
    for (const event of reverse ? [...items].reverse() : items) {
      const key = event.date.slice(0, 7);
      if (group !== key) {
        if (group) output += '</div></section>';
        group = key;
        const heading = mode === 'calendar'
          ? `<h2 class="ev-sr">${monthName(key)}</h2>`
          : `<h2>${cap(monthTitle(event.date))} <span>${key.slice(0, 4)}</span></h2>`;
        output += `<section class="ev-month">${heading}<div class="ev-cards">`;
      }
      output += eventCard(event);
    }
    return output ? output + '</div></section>' : '';
  }
  function markSavedDates() {
    const dates = new Set(favorites().map(item => item.date));
    el('mark').hidden = true;
    for (const day of el('days').querySelectorAll('[data-ev-day]')) {
      const marked = dates.has(day.dataset.evDay);
      if (marked) el('mark').hidden = false;
      day.toggleAttribute('data-marked', marked);
      day.setAttribute('aria-label', join([day.dataset.label, marked && 'В избранном']));
    }
  }
  function renderCalendar() {
    const first = activeMonth + '-01';
    const monthIndex = months.indexOf(activeMonth);
    el('prev').disabled = monthIndex <= 0;
    el('next').disabled = monthIndex >= months.length - 1;
    el('month').value = activeMonth;
    const current = today();
    el('today').hidden = !months.includes(current.slice(0, 7));
    let days = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(day => `<span>${day}</span>`).join('');
    days += '<span></span>'.repeat((dateObject(first).getUTCDay() + 6) % 7);
    for (let day = first; day.startsWith(activeMonth); day = shift(day, 1)) {
      const items = ordered.filter(event => event.date === day);
      const state = !items.length ? '' : items.every(past) ? 'past' : 'next';
      const label = join([weekday(day), fullDate(day), items.map(item => item.title).join(', ') || 'Нет событий',
        state === 'past' && 'Прошло']);
      days += `<button type="button" data-ev-day="${day}" data-state="${state}" data-label="${esc(label)}"
        ${items.length ? '' : 'disabled'} ${day === current ? 'aria-current="date"' : ''}
        ${items.length === 1 ? 'aria-haspopup="dialog"' : 'aria-pressed="' + (day === activeDay) + '"'}>${Number(day.slice(-2))}</button>`;
    }
    el('days').innerHTML = days;
    markSavedDates();
  }
  function emptyState() {
    if (mode === 'next') {
      const archive = ordered.filter(past).slice(-3);
      const recent = archive.length
        ? '<h2 class="ev-archive">Недавние события</h2>' + agenda(archive, true)
        : '';
      return `<div class="ev-empty"><h2>Новых дат пока нет</h2><a href="${esc(venue.community)}">Globus ВКонтакте ${icon('arrow-up-right', 18)}</a></div>${recent}`;
    }
    if (mode === 'search') {
      const message = el('saved').checked && !saved.size ? 'В избранном пока нет событий' : 'Ничего не найдено';
      return `<div class="ev-empty"><h2>${message}</h2><button type="button" data-ev-clear>Сбросить фильтры</button></div>`;
    }
    if (mode === 'calendar') return '<div class="ev-empty">На эту дату событий нет</div>';
    return '<div class="ev-empty">В архиве пока нет событий</div>';
  }
  function render() {
    root.querySelectorAll('[data-ev-mode]').forEach(button => {
      button.setAttribute('aria-pressed', mode === button.dataset.evMode);
    });
    const searching = mode === 'search';
    el('filters').hidden = !searching;
    el('find').setAttribute('aria-expanded', searching);
    el('find').setAttribute('aria-label', searching ? 'Закрыть поиск' : 'Поиск и фильтры');
    el('find').innerHTML = icon(searching ? 'x' : 'sliders-horizontal', 21);
    el('calendar').hidden = mode !== 'calendar' || !months.length;
    let items;
    let output = '';
    if (mode === 'calendar' && months.length) {
      renderCalendar();
      items = ordered.filter(event => activeDay ? event.date === activeDay : event.date.startsWith(activeMonth));
      if (activeDay) output += `<button type="button" class="ev-clear" data-ev-clear>${shortDate(activeDay)} ${icon('x', 15)}</button>`;
    } else if (searching) {
      items = filterEvents();
      if (el('saved').checked && items.some(item => !past(item))) {
        output += `<button type="button" id="ev-export">${icon('calendar-plus', 19)} Добавить даты в календарь</button>`;
      }
    } else {
      items = ordered.filter(event => past(event) === (mode === 'past'));
    }
    const upcoming = items.filter(event => !past(event));
    const previous = items.filter(past);
    if (!items.length) output += emptyState();
    else {
      output += agenda(upcoming, false);
      if (upcoming.length && previous.length) output += '<h2 class="ev-archive">Архив</h2>';
      output += agenda(previous, true);
    }
    el('agenda').innerHTML = output;
    el('status').textContent = 'Событий в списке: ' + items.length;
  }

  function phoneRow(phone) {
    return `<div class="ev-contact">
      <a href="tel:${esc(phone.phone)}">${icon('phone', 18)}<span>
        ${esc(phone.label)}<strong>${phoneText(phone.phone)}</strong>
        ${esc(join([phone.name, phone.note]))}
      </span></a>
      <button type="button" class="ev-icon" data-ev-copy="${esc(phone.phone)}" aria-label="Скопировать номер · ${esc(phone.label)}">${icon('copy', 18)}</button>
    </div>`;
  }
  function contactPanel(event) {
    const { phones, links } = contacts(event);
    const booking = venue.reservation && !past(event) && !event.isQuiz;
    const organizer = phones.find(phone => phone.organizer);
    const venuePhones = phones.filter(phone => !phone.organizer).map(phoneRow).join('');
    const external = links.map(link =>
      `<a class="${link.registration ? 'ev-book' : 'ev-link'}" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">
        ${esc(link.label)} ${icon('arrow-up-right', 18)}</a>`).join('');
    return `<div class="ev-contacts">
      ${booking ? `<a class="ev-book" href="${esc(venue.reservation)}" target="_blank" rel="noopener noreferrer">${icon('calendar-check', 19)} Забронировать стол в VK ${icon('arrow-up-right', 17)}</a>` : ''}
      ${organizer ? phoneRow(organizer) : ''}
      ${external}
      ${organizer || external
        ? `<details><summary>Телефоны Globus ${icon('chevron-down', 18)}</summary>${venuePhones}</details>`
        : venuePhones}
    </div>`;
  }
  function showDetail(event) {
    currentEvent = event;
    const archived = past(event);
    const stamp = status(event);
    const heading = el('heading');
    const hero = heading.parentElement;
    hero.dataset.kind = event.style;
    hero.dataset.past = archived;
    const date = cap(weekday(event.date)) + ', ' + fullDate(event.date);
    heading.innerHTML = `<time datetime="${event.date}">${esc(date)}</time>
      <h2 id="ev-title">${esc(event.title)}</h2>`;
    const facts = [
      stamp, event.edition, event.priceLabel && price(event) ? event.priceLabel + ' ' + price(event) : price(event), event.age
    ].filter(Boolean);
    const when = event.startTime ? timeLabel(event) + ' по Надыму' : 'Время начала уточняйте у организатора';
    el('detail').innerHTML = `
      ${facts.length ? `<div class="ev-facts">${facts.map(fact => `<span>${esc(fact)}</span>`).join('')}</div>` : ''}
      ${event.note ? `<p>${esc(event.note)}</p>` : ''}
      ${event.organizer && !hosts[event.host]?.name ? `<p>Организатор · ${esc(event.organizer)}</p>` : ''}
      ${event.startTime || !archived ? `<p class="ev-address">${icon('clock', 17)}${esc(when)}</p>` : ''}
      <p class="ev-address">${icon('map-pin', 17)}${esc(venue.city + ', ' + venue.address)}</p>
      <div class="ev-actions">
        ${heart(event)}
        ${archived ? '' : `<button type="button" id="ev-add">${icon('calendar-plus', 18)} В календарь</button>`}
        <button type="button" id="ev-share">${icon('share-2', 17)} Поделиться</button>
      </div>
      ${contactPanel(event)}
      <div class="ev-visit"><button data-route="menu">${icon('utensils', 17)} Меню</button>
        <button data-route="rules">${icon('book-open', 17)} Правила посещения</button></div>`;
    el('feedback').textContent = '';
    if (!dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
    }
  }
  function notify(message) {
    if (dialog.open) el('feedback').textContent = message;
    else toast(message);
  }
  function eventUrl(event) {
    if (!location.hostname.endsWith('.github.io')) return '';
    const link = new URL(location.href);
    link.search = '';
    link.hash = 'event=' + encodeURIComponent(event.id);
    return link.href;
  }
  function extraInfo(event) {
    const { phones, links } = contacts(event);
    return [
      event.edition, event.age, event.organizer, price(event), event.note,
      ...phones.map(phone => join([phone.label, phone.name, phoneText(phone.phone), phone.note])),
      ...links.map(link => join([link.label, link.url]))
    ].filter(Boolean).join('\n');
  }
  async function copyText(text, success) {
    try {
      await navigator.clipboard.writeText(text);
      notify(success);
    } catch {
      if (!dialog.open) return;
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.setAttribute('aria-label', 'Скопируйте выделенный текст');
      field.value = text;
      el('feedback').replaceChildren('Скопируйте выделенный текст', field);
      field.focus();
      field.select();
    }
  }
  async function shareEvent(event) {
    const url = eventUrl(event);
    const text = [
      event.title, join([fullDate(event.date), timeLabel(event)]),
      join([venue.name, venue.city, venue.address]), extraInfo(event)
    ].join('\n');
    if (navigator.share) {
      try {
        await navigator.share({ title: event.title, text, ...(url ? { url } : {}) });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    await copyText(url || text, url ? 'Ссылка скопирована' : 'Информация о событии скопирована');
  }

  const icsStamp = instant => new Date(instant).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const icsText = value => String(value || '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, ch => '\\' + ch);
  const dateCode = date => date.replace(/-/g, '');
  // RFC 5545 requires folding by UTF-8 bytes, not by characters.
  function foldLine(line) {
    const encoder = new TextEncoder();
    let output = '';
    let bytes = 0;
    for (const char of line) {
      const size = encoder.encode(char).length;
      if (bytes + size > 75) {
        output += '\r\n ';
        bytes = 1;
      }
      output += char;
      bytes += size;
    }
    return output;
  }
  function downloadCalendar(items) {
    const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Globus Music Hall//Afisha//RU', 'CALSCALE:GREGORIAN'];
    const stamp = icsStamp(Date.now());
    for (const event of items) {
      rows.push('BEGIN:VEVENT', 'UID:' + event.id + '@afisha.globus-nadym', 'DTSTAMP:' + stamp);
      const { start, end } = times.get(event.id);
      if (event.startTime) {
        rows.push('DTSTART:' + icsStamp(start));
        if (event.endTime) rows.push('DTEND:' + icsStamp(end));
      } else {
        rows.push('DTSTART;VALUE=DATE:' + dateCode(event.date),
          'DTEND;VALUE=DATE:' + dateCode(shift(event.endDate || event.date, 1)), 'TRANSP:TRANSPARENT');
      }
      rows.push('SUMMARY:' + icsText(event.title),
        'LOCATION:' + icsText([venue.name, venue.city, venue.address].join(', ')), 'DESCRIPTION:' + icsText(extraInfo(event)));
      const url = eventUrl(event);
      if (url) rows.push('URL:' + url);
      rows.push('END:VEVENT');
    }
    rows.push('END:VCALENDAR');
    const blob = new Blob([rows.map(foldLine).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = (items.length === 1 ? items[0].id : 'globus-izbrannoe') + '.ics';
    (dialog.open ? dialog : root).append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    notify(items.some(item => !item.startTime) ? 'События без времени начала добавлены в файл на весь день.' : 'Файл календаря готов');
  }
  function exportSaved(items = favorites()) {
    const selected = items.filter(event => saved.has(event.id) && !past(event));
    if (!selected.length) return notify('В избранном нет предстоящих событий');
    downloadCalendar(selected);
  }

  function changeMonth(delta) {
    const key = months[months.indexOf(activeMonth) + delta];
    if (!key) return;
    activeMonth = key;
    activeDay = '';
    render();
  }
  function selectDay(date) {
    const eventsOnDay = ordered.filter(event => event.date === date);
    if (eventsOnDay.length === 1) return go('event=' + eventsOnDay[0].id);
    activeDay = date === activeDay ? '' : date;
    render();
    el('agenda').scrollIntoView({ block: 'nearest' });
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.evId) return go('event=' + button.dataset.evId);
    if (button.dataset.evLike) {
      const selected = toggle(button.dataset.evLike);
      if (selected && !matchMedia('(prefers-reduced-motion: reduce)').matches && button.animate) {
        button.querySelector('svg').animate([
          { transform: 'scale(.92)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }
        ], { duration: 270, easing: 'ease-out' });
      }
      return;
    }
    if (button.dataset.evDay) return selectDay(button.dataset.evDay);
    if (button.dataset.evCopy) return copyText(button.dataset.evCopy, 'Номер скопирован');
    if (button.dataset.evMode) {
      mode = button.dataset.evMode;
      activeDay = '';
      render();
    }
    if (button.hasAttribute('data-ev-clear')) {
      if (mode === 'search') el('filters').reset();
      else {
        activeDay = '';
        render();
      }
    }
    if (button.id === 'ev-share') shareEvent(currentEvent);
    if (button.id === 'ev-add') downloadCalendar([currentEvent]);
    if (button.id === 'ev-export') exportSaved(filterEvents());
  });
  el('find').onclick = () => {
    if (mode === 'search') mode = previousMode;
    else {
      previousMode = mode;
      mode = 'search';
    }
    render();
    if (mode === 'search') el('query').focus();
  };
  el('filters').oninput = render;
  el('filters').onreset = () => requestAnimationFrame(render);
  el('filters').onsubmit = event => {
    event.preventDefault();
    el('query').blur();
  };
  el('prev').onclick = () => changeMonth(-1);
  el('next').onclick = () => changeMonth(1);
  el('month').onchange = event => {
    activeDay = '';
    activeMonth = event.target.value;
    render();
  };
  el('today').onclick = () => {
    activeDay = today();
    activeMonth = activeDay.slice(0, 7);
    render();
    el('agenda').scrollIntoView({ block: 'nearest' });
  };
  el('days').onkeydown = event => {
    const date = event.target.dataset.evDay;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!date || !step) return;
    event.preventDefault();
    const direction = Math.sign(step);
    const target = shift(date, step);
    const match = direction > 0 ? ordered.find(item => item.date >= target) :
      [...ordered].reverse().find(item => item.date <= target);
    if (match) {
      activeDay = '';
      activeMonth = match.date.slice(0, 7);
      render();
      el('days').querySelector('[data-ev-day="' + match.date + '"]').focus();
    }
  };
  let startTouch;
  el('days').addEventListener('touchstart', event => {
    startTouch = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  el('days').addEventListener('touchend', event => {
    if (!startTouch || event.touches.length > 0) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - startTouch.clientX;
    const dy = end.clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) changeMonth(dx < 0 ? 1 : -1);
  }, { passive: true });
  const close = () => back('afisha');
  el('close').onclick = close;
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onclick = event => {
    if (event.target === dialog) close();
  };
  function hide() {
    if (dialog.open) dialog.close();
    currentEvent = null;
  }
  function show(id = null) {
    refresh();
    if (byId.has(id)) {
      showDetail(byId.get(id));
      return;
    }
    hide();
    const date = /^day=\d{4}-\d{2}-\d{2}$/.test(id) ? id.slice(4) : '';
    if (date && Number.isFinite(+dateObject(date)) && shift(date, 0) === date) {
      mode = 'calendar';
      activeDay = date;
      activeMonth = date.slice(0, 7);
      if (!months.includes(activeMonth)) {
        months.push(activeMonth);
        months.sort();
        el('month').add(new Option(monthName(activeMonth), activeMonth), months.indexOf(activeMonth));
      }
      render();
      requestAnimationFrame(() => {
        if (mode === 'calendar' && !root.hidden && activeDay === date) {
          el('agenda').scrollIntoView({ block: 'nearest' });
        }
      });
    } else if (id) {
      toast('Событие не найдено');
    }
    syncHearts();
    if (mode === 'search' && el('saved').checked) render();
  }
  function refresh() {
    if (root.hidden || document.hidden) return;
    const nowKey = today() + ordered.map(status).join('|');
    if (nowKey === clockKey) return;
    clockKey = nowKey;
    render();
    if (currentEvent) showDetail(currentEvent);
  }
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    saved = readSaved();
    syncHearts();
    if (!document.getElementById('saved').hidden) renderSaved();
    if (mode === 'search' && el('saved').checked) render();
  });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  setInterval(refresh, 30000);
  window.Afisha = { show, hide, favorites, toggle, exportSaved };
})();
