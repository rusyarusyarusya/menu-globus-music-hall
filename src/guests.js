(() => {
  'use strict';

  const root = document.getElementById('guests');
  const { icon, go } = window.Globus;
  const venue = PROGRAM.venue;
  const address = [venue.city, venue.address].join(', ');
  const map = 'https://yandex.ru/maps/?text=' + encodeURIComponent(address);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const phoneText = number => number.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 $1 $2-$3-$4');

  root.setAttribute('aria-labelledby', 'guest-title');
  root.innerHTML = `
    <header class="guest-hero">
      <img loading="lazy" class="table-art" src="${IMG.table}" alt="">
      <div class="guest-hero-copy">
        <h1 id="guest-title">Гостям</h1>
        <a class="guest-location" href="${escape(map)}" target="_blank" rel="noopener noreferrer">
          ${icon('map-pin', 17)}
          <span>${escape(address)}</span>
        </a>
      </div>
      <div class="guest-actions">
        <a class="guest-action guest-action-primary" rel="noopener noreferrer" target="_blank" href="${escape(venue.reservation)}">
          ${icon('calendar-check', 18)} Забронировать стол
        </a>
        <a class="guest-action guest-action-secondary" href="${escape(venue.community)}" target="_blank" rel="noopener noreferrer">
          Мы ВКонтакте ${icon('arrow-up-right', 17)}
        </a>
        <a class="guest-action guest-action-secondary" href="#guest-rules">
          Правила посещения ${icon('chevron-down', 17)}
        </a>
      </div>
    </header>
    <button id="season-switch" role="switch" aria-checked="false" hidden></button>

    <section class="guest-section" id="guest-rules" aria-labelledby="guest-rules-heading">
      <h2 id="guest-rules-heading" tabindex="-1">Правила посещения</h2>
      <article class="guest-card guest-corkage">
        <div class="guest-corkage-head">
          <div>
            <h3>Пробковый сбор</h3>
            <p>За подачу своих напитков, включая воду</p>
          </div>
          <div class="guest-price">
            <strong>500 <span>₽</span></strong>
            <span>за каждую ёмкость</span>
          </div>
        </div>
        <p>Бутылки, банки, пакеты и другие ёмкости считаются отдельно независимо от объёма. В услугу входят сервировка, посуда и подача.</p>
        <ol class="guest-steps">
          <li>Заранее согласуйте подачу с администратором.</li>
          <li>Подтвердите письменно список напитков, количество ёмкостей и стоимость.</li>
          <li>Оплатите услугу до того, как пронесёте напитки в зал.</li>
        </ol>
        <div class="guest-notice">
          ${icon('wine-off', 21)}
          <p><strong>В общедоступном зале пить свой алкоголь нельзя даже после оплаты сбора.</strong> Подача своего алкоголя возможна только в случаях, разрешённых законом. За само наличие напитков в личных вещах сбор не взимается.</p>
        </div>
        <p class="guest-fine"><strong>Штраф 5 000 ₽</strong> за пронос своего алкоголя в зал без оплаты пробкового сбора применяется только по отдельному предварительному письменному соглашению с гостем. Заказ подачи напитков такого согласия не заменяет. Штраф в счёт не включается.</p>
      </article>

      <div class="guest-card-grid">
        <article class="guest-card guest-info-card">
          <span class="guest-card-icon">${icon('utensils-crossed', 22)}</span>
          <div>
            <h3>Свою еду приносить нельзя</h3>
            <p>Запрет действует и на банкетах. Это касается тортов, закусок и заказов из сторонней доставки.</p>
          </div>
        </article>
        <article class="guest-card guest-info-card">
          <span class="guest-card-icon">${icon('shield-check', 22)}</span>
          <div>
            <h3>Безопасность и порядок</h3>
            <p>Запрещены драки, угрозы, домогательства, оружие, пиротехника, другие опасные предметы и запрещённые вещества. Нельзя мешать работе персонала или трогать оборудование без разрешения. При грубом или повторном нарушении администрация может прекратить обслуживание и попросить гостя уйти.</p>
          </div>
        </article>
      </div>

      <details class="guest-card guest-rules-list">
        <summary>
          <span class="guest-card-icon">${icon('book-open-text', 21)}</span>
          <span>Все 13 правил</span>
          <span class="guest-disclosure">${icon('chevron-down', 20)}</span>
        </summary>
        <div class="guest-rules-content">
          <ol>
            ${RULES.map(rule => `<li>${escape(rule)}</li>`).join('')}
          </ol>
          <p>Редакция от 19 декабря 2026 года</p>
        </div>
      </details>
    </section>

    <section class="guest-section" aria-labelledby="guest-info-heading">
      <h2 id="guest-info-heading">Перед визитом</h2>
      <div class="guest-card-grid">
        <article class="guest-card guest-info-card">
          <span class="guest-card-icon">${icon('info', 22)}</span>
          <div>
            <h3>Аллергии и состав</h3>
            <p>При аллергии или непереносимости предупредите официанта и уточните состав блюда до заказа.</p>
          </div>
        </article>
        <article class="guest-card guest-info-card">
          <span class="guest-card-icon">${icon('camera', 22)}</span>
          <div>
            <h3>Фото и видео</h3>
            <p>Спрашивайте разрешения у людей, которых хотите снять. Съёмка в зале допустима, если она не мешает гостям и работе команды.</p>
          </div>
        </article>
      </div>
    </section>

    <section class="guest-section" aria-labelledby="guest-contacts-heading">
      <h2 id="guest-contacts-heading">Как нас найти</h2>
      <div class="guest-contact-grid">
        <a class="guest-card guest-contact" href="${escape(map)}" target="_blank" rel="noopener noreferrer">
          <span class="guest-card-icon">${icon('map-pin', 21)}</span>
          <span><strong>Открыть карту</strong><small>${escape(address)}</small></span>
          ${icon('arrow-up-right', 17)}
        </a>
        <a class="guest-card guest-contact" href="tel:${escape(venue.booking)}">
          <span class="guest-card-icon">${icon('phone', 21)}</span>
          <span><strong>Бронь по телефону</strong><small>${escape(venue.administrator)} · ${escape(phoneText(venue.booking))}</small></span>
          ${icon('chevron-right', 17)}
        </a>
        <a class="guest-card guest-contact" href="tel:${escape(venue.information)}">
          <span class="guest-card-icon">${icon('phone-call', 21)}</span>
          <span><strong>Дополнительная информация</strong><small>${escape(phoneText(venue.information))}</small></span>
          ${icon('chevron-right', 17)}
        </a>
        <a class="guest-card guest-contact" href="${escape(venue.community)}" target="_blank" rel="noopener noreferrer">
          <span class="guest-card-icon">${icon('send', 21)}</span>
          <span><strong>Группа ВКонтакте</strong><small>${escape(venue.name)}</small></span>
          ${icon('arrow-up-right', 17)}
        </a>
      </div>
      <div class="guest-elsewhere">
        <a href="#menu" data-guest-route="menu">${icon('utensils', 17)} Посмотреть меню</a>
        <a href="#afisha" data-guest-route="afisha">${icon('calendar-days', 17)} Открыть афишу</a>
      </div>
    </section>

    <div id="services"></div>`;

  root.querySelector('a[href="#guest-rules"]').addEventListener('click', event => {
    event.preventDefault();
    root.querySelector('#guest-rules').scrollIntoView();
    root.querySelector('#guest-rules-heading').focus({ preventScroll: true });
  });

  root.querySelectorAll('[data-guest-route]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(link.dataset.guestRoute);
    });
  });
})();
