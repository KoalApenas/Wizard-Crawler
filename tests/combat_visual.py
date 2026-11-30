from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1]
html=(r.parent/'Wizard_Crawler_v021.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    page=browser.new_page(viewport={'width':1366,'height':850},reduced_motion='no-preference');page.set_default_timeout(6000);page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html)
    page.evaluate('''()=>{profile.reduced=false;profile.mute=true;run=newRun('Tesla',123);screen='run';enter(run,available(run)[0]);let b=run.room.battle;b.enemies=[{...entity('Sentinela',80),kind:0,slot:0,step:0,phase:0},{...entity('Rastejante',80),kind:1,slot:1,step:0,phase:0}];b.enemies[1].vulnerable=2;b.enemies[1].barrier=5;b.hand=[inst(run,0),inst(run,1),inst(run,12),inst(run,0)];b.energy=5;previewSlot=null;render();}''')
    a=page.locator('.hand .card').first; atk=page.locator('.hand .card').nth(1); e0=page.locator('.enemy[data-value="0"]');e1=page.locator('.enemy[data-value="1"]');player=page.locator('.player')
    page.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='12'")
    assert '12 de dano' in a.locator('.carddesc').inner_text()
    e1.hover();page.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='18'")
    assert '18 de dano' in a.locator('.carddesc').inner_text();assert 'Vida −13' in a.locator('.damage-preview').inner_text();assert 'Barreira −5' in a.locator('.damage-preview').inner_text()
    assert e1.evaluate("el=>el.classList.contains('previewed')")
    page.screenshot(path=str(r/'tests'/'damage-preview.png'),full_page=True)
    a.hover();page.wait_for_timeout(280);assert a.evaluate("el=>getComputedStyle(el).transform !== 'none'")
    e0.hover();page.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='12'")
    atk.click();assert e0.get_attribute('aria-disabled') is None
    e0.click();page.wait_for_selector('.hand .card-playing',state='attached');assert page.evaluate('locked')
    assert page.locator('[data-action=end]').is_disabled()
    page.wait_for_selector('.enemy[data-value="0"] .portrait.fx-hit',state='attached');assert '64/80' in e0.locator('small').inner_text();assert '−16 Vida' in e0.locator('.combat-float').first.inner_text()
    page.screenshot(path=str(r/'tests'/'impact.png'),full_page=True)
    page.wait_for_selector('.enemy[data-value="0"] .portrait.fx-status',state='attached');assert e0.locator('.statuses').get_by_text('Vulnerável 2').count()==1
    assert e0.locator('.portrait').evaluate("el=>el.style.getPropertyValue('--fx-color')")=='#e7a2ef'
    page.screenshot(path=str(r/'tests'/'status-flash.png'),full_page=True)
    page.wait_for_function('!locked');assert page.locator('.hand .card').count()==3
    e0.hover();page.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='18'")
    page.get_by_role('button',name='Encerrar turno').click();page.wait_for_selector('.turn-banner',state='attached');assert 'inimigos' in page.locator('.turn-banner').inner_text()
    page.wait_for_selector('.player .portrait.fx-hit',state='attached');assert page.evaluate('locked');page.wait_for_function('!locked');assert page.locator('.energyOrb').inner_text().startswith('3')
    assert page.locator('.battle .sectionhead .pill').inner_text()=='Turno 2'
    assert page.locator('.hand .card-drawn').count()>0
    page.wait_for_timeout(650);assert page.locator('.hand .card-drawn').count()==0
    # Confirm reduced motion skips pauses, doesn't change rules.
    page.evaluate('profile.reduced=true;render()');assert page.locator('body').evaluate("el=>el.classList.contains('reduced')")
    page.get_by_role('button',name='Encerrar turno').click();page.wait_for_function('!locked');assert page.locator('.turn-banner').count()==0
    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce');mobile.on('pageerror',lambda e:errors.append(str(e)));mobile.set_content(html)
    mobile.evaluate('''()=>{run=newRun('Tesla',123);screen='run';enter(run,available(run)[0]);let b=run.room.battle;b.enemies=[{...entity('A',80),kind:0,slot:0,step:0,phase:0},{...entity('B',80),kind:0,slot:1,step:0,phase:0}];b.enemies[1].vulnerable=2;b.hand=[inst(run,0),inst(run,1)];render()}''')
    mobile.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='12'");mobile.locator('.enemy[data-value="1"]').tap(force=True);mobile.wait_for_function("document.querySelector('.hand .damage-preview').dataset.total==='18'");assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    mobile.screenshot(path=str(r/'tests'/'preview-mobile.png'),full_page=True)
    assert not errors,errors
    print('OK hover/touch, dano 12/18, Barreira, elevação de carta, impacto, brilho de Vulnerável, bloqueio de ações, sequência inimiga, nova mão, modo reduzido e zero erros JS.')
    browser.close()
