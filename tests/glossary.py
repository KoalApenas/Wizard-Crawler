from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':850},reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_content((r.parent/'Wizard_Crawler_v021.html').read_text())
    texts=page.evaluate('''()=>CARDS.map((d,i)=>[cardText({i,level:0}),cardText({i,level:1}),d.nome])''')
    assert len(texts)==126
    import re
    for a,b,n in texts:
        assert a and b and not re.search(r'\d+\s*\(\s*\d+\s*\)|versão aprimorada|Aprimorada:',a,re.I),(n,a)
        assert not re.search(r'\d+\s*\(\s*\d+\s*\)|versão aprimorada|Aprimorada:',b,re.I),(n,b)
    assert texts[1][0]=='Causa 16 de dano e aplica 2 turnos de Vulnerável ao alvo.'
    assert texts[1][1]=='Causa 20 de dano e aplica 3 turnos de Vulnerável ao alvo.'
    assert '6x' in texts[7][0] and '10x' in texts[7][1]
    assert 'Exaure' in texts[39][0] and 'Exaure' not in texts[39][1]
    assert 'Exaure' in texts[53][0] and 'Exaure' not in texts[53][1]
    assert page.evaluate('cardText({i:22,level:4})').startswith('Causa 68')
    page.get_by_role('button',name='Grimório',exact=True).click()
    page.locator('#searchCards').fill('Pulso de Ruptura')
    key=page.locator('#catalogGrid .carddesc [data-keyword=vulnerable]')
    key.hover();assert page.locator('#keyword-tooltip').is_visible()
    assert '50%' in page.locator('#keyword-tooltip').inner_text()
    page.screenshot(path=str(r/'tests'/'glossary.png'))
    page.locator('#plusFilter').check();assert '20 de dano' in page.locator('#catalogGrid .carddesc').inner_text()
    key.focus();assert page.locator('#keyword-tooltip').is_visible();page.keyboard.press('Escape');assert page.locator('#keyword-tooltip').count()==0
    page.get_by_role('button',name='Fechar').click()
    page.get_by_role('button',name='Nova expedição').click();page.get_by_role('button',name='Iniciar expedição').click();page.locator('.node.available').first.click()
    page.evaluate('''()=>{let b=run.room.battle;b.hand=[inst(run,1)];b.energy=0;b.p.flame=3;b.p.vulnerable=2;b.enemies[0].weak=1;render()}''')
    c=page.locator('.hand .card');assert c.get_attribute('aria-disabled')=='true'
    c.locator('.carddesc [data-keyword=vulnerable]').hover();assert page.locator('#keyword-tooltip').is_visible()
    c.locator('.carddesc [data-keyword=vulnerable]').click(force=True);assert c.count()==1
    page.locator('.entity .statuses [data-keyword=flame]').hover();assert 'Próximo dano: 6' in page.locator('#keyword-tooltip').inner_text()
    page.locator('.entity.enemy .statuses [data-keyword=weak]').hover();assert '25%' in page.locator('#keyword-tooltip').inner_text()
    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce');mobile.set_default_timeout(5000)
    mobile.set_content((r.parent/'Wizard_Crawler_v021.html').read_text());mobile.get_by_role('button',name='Grimório',exact=True).tap();mobile.locator('#searchCards').fill('Pulso de Ruptura');mobile.locator('#catalogGrid .carddesc [data-keyword=vulnerable]').tap();assert mobile.locator('#keyword-tooltip').is_visible()
    assert mobile.locator('#keyword-tooltip').evaluate('(el)=>{let r=el.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight}')
    assert not errors,errors
    print('OK 252 descrições isoladas; casos especiais; hover, teclado, status inimigo, dano de Chama, carta indisponível, toque mobile e limite da viewport.')
    browser.close()
