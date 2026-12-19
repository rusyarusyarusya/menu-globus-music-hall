from shutil import which
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect, sync_playwright


origin = 'http://127.0.0.1:3172/'
start = datetime(2026, 11, 30, 19, tzinfo=timezone.utc)
end = datetime(2027, 1, 14, 19, tzinfo=timezone.utc)


def check_art(page, active):
    theme = 'winter' if active else 'live'
    expect(page.locator('#feature-link img')).to_have_attribute('src', f'assets/{theme}-burger.webp')
    expect(page.locator('.ev-art img')).to_have_attribute('src', f'assets/{theme}-mic.webp')


def check_state(page, active, available):
    assert page.locator('html').evaluate("el => el.classList.contains('winter')") == active
    assert (page.locator('#present').get_attribute('hidden') is None) == active
    assert (page.locator('#season-switch').get_attribute('hidden') is None) == available
    expect(page.locator('#season-switch')).to_have_attribute('aria-checked', str(active).lower())
    check_art(page, active)


def new_page(context, time, reduced=True):
    page = context.new_page()
    page.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
    page.clock.set_fixed_time(time)
    page.set_default_timeout(4000)
    return page


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=which('chromium'))
    ctx = browser.new_context(timezone_id='Pacific/Honolulu', viewport={'width': 390, 'height': 844},
                              is_mobile=True, has_touch=True)
    page_errors = []
    ctx.on('weberror', lambda error: page_errors.append(str(error.error)))
    page = new_page(ctx, datetime(2026, 12, 25, 7, tzinfo=timezone.utc))
    page.goto(origin, wait_until='load')
    check_state(page, active=True, available=True)
    page.wait_for_function("document.querySelector('#feature-link img').naturalWidth > 0")
    assert page.locator('#present').evaluate('el => getComputedStyle(el).animationName') == 'none'
    gift = page.get_by_role('button', name='Открыть новогоднее предсказание')
    gift.focus()
    gift.press('Enter')
    dialog = page.get_by_role('dialog', name='Ваш 2027')
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role('button', name='Закрыть')).to_be_focused()
    expect(page.locator('#fortune')).to_have_attribute('aria-live', 'polite')
    fortune = page.locator('#fortune').text_content()
    assert fortune
    for _ in range(15):
        page.locator('#spin').press('Enter')
        new_fortune = page.locator('#fortune').text_content()
        assert new_fortune and fortune != new_fortune
        fortune = new_fortune
    assert page.locator('.vinyl').evaluate('el => el.getAnimations().length') == 0
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    print('keyboard Escape focus:', page.evaluate('document.activeElement.id'))
    gift.press('Enter')
    expect(dialog).to_be_visible()
    page.locator('#season-off').press('Enter')
    expect(dialog).not_to_be_visible()
    expect(page.locator('#toast')).to_contain_text('можно в разделе «Гостям»')
    check_state(page, active=False, available=True)
    print('keyboard disable focus:', page.evaluate('document.activeElement.id || document.activeElement.tagName'))
    assert page.evaluate("localStorage.getItem('globus.ny-2027')") == 'off'
    page.reload(wait_until='load')
    check_state(page, active=False, available=True)
    page.locator('.primary [data-route=guests]').click()
    toggle = page.get_by_role('switch', name='Новогодняя тема')
    expect(toggle).to_be_visible()
    toggle.press('Space')
    expect(toggle).to_have_attribute('aria-checked', 'true')
    assert page.evaluate("localStorage.getItem('globus.ny-2027')") == 'on'
    page.reload(wait_until='load')
    check_state(page, active=True, available=True)
    page.locator('.primary [data-route=menu]').click()
    expect(gift).to_be_visible()
    print('in-season: keyboard, no immediate fortune duplicates, reduced motion, disable, restore, and reload passed')

    second = new_page(ctx, datetime(2026, 12, 25, 7, tzinfo=timezone.utc), reduced=False)
    second.goto(origin, wait_until='load')
    assert second.locator('#present').evaluate('el => getComputedStyle(el).animationName') == 'rock'
    second.locator('#present').click()
    animation_count = second.locator('#spin').evaluate("el => { el.click(); return document.querySelector('.vinyl').getAnimations().length; }")
    assert animation_count, 'normal motion vinyl animation missing'
    second.locator('#season-off').click()
    expect(page.locator('#present')).not_to_be_visible()
    print('normal motion and same-origin tab sync passed')
    second.close()

    for label, time, active in [('before start', start - timedelta(milliseconds=1), False),
                                ('start', start, True),
                                ('last millisecond', end - timedelta(milliseconds=1), True),
                                ('after end', end, False),
                                ('next December', datetime(2027, 12, 10, tzinfo=timezone.utc), False)]:
        boundary = new_page(ctx, time)
        boundary.add_init_script("localStorage.setItem('globus.ny-2027', 'on')")
        boundary.goto(origin + '#surprise', wait_until='load')
        check_state(boundary, active=active, available=active)
        if active:
            expect(boundary.locator('#fortune')).to_be_visible()
        else:
            expect(boundary.locator('#sheet')).not_to_be_visible()
            boundary.goto(origin + '#guests')
            expect(boundary.locator('#guests')).to_be_visible()
            expect(boundary.locator('#season-switch')).not_to_be_visible()
        print(label, time.isoformat(), 'in season:', active)
        boundary.close()

    crossing = ctx.new_page()
    crossing.emulate_media(reduced_motion='reduce')
    crossing.add_init_script("localStorage.setItem('globus.ny-2027', 'on')")
    crossing.clock.install(time=end - timedelta(seconds=70))
    crossing.clock.pause_at(end - timedelta(seconds=60))
    crossing.goto(origin + '#surprise', wait_until='load')
    check_state(crossing, active=True, available=True)
    expect(crossing.locator('#sheet')).to_be_visible()
    crossing.clock.fast_forward(61_000)
    expect(crossing.locator('#sheet')).not_to_be_visible()
    check_state(crossing, active=False, available=False)
    print('open surprise exits on live date rollover, regular design restored')
    assert not page_errors, page_errors
    ctx.close()
    browser.close()
