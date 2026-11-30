from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1366,'height':850},reduced_motion='reduce')
 page.set_default_timeout(4000)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.set_content((root.parent/'Wizard_Crawler_v021.html').read_text())
 page.get_by_role('button',name='Nova expedição').click()
 assert page.get_by_role('button',name='Vença com Tesla').is_disabled()
 page.get_by_role('button',name='Iniciar expedição').click()
 assert page.locator('.node.available').count()==3
 page.locator('.node.available').first.click()
 assert page.locator('.card[data-action="play"]').count()==5
 page.screenshot(path=str(root/'tests'/'desktop.png'),full_page=True)
 page.locator('.card[data-action="play"]:not(:disabled)').first.click()
 if page.locator('.enemy.selected:not(:disabled)').count():page.locator('.enemy.selected:not(:disabled)').first.click()
 assert page.locator('.energyOrb').inner_text().startswith(('1','2'))
 page.get_by_role('button',name='Encerrar turno').click()
 if page.locator('.energyOrb').count() and not page.get_by_role('button',name='Receber recompensa').count(): assert page.locator('.energyOrb').inner_text().startswith('3')
 page.get_by_role('button',name='Grimório',exact=True).click()
 assert page.locator('#catalogGrid .card').count()==126
 page.locator('#schoolFilter').select_option('Netuno')
 assert page.locator('#catalogGrid .card').count()==42
 page.get_by_role('button',name='Fechar').click()
 page.get_by_role('button',name='Menu',exact=True).click();page.get_by_role('button',name='Continuar expedição').click()
 assert page.locator('.arena').count()==1
 mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 mobile.set_default_timeout(4000)
 mobile.on('pageerror',lambda err:errors.append(str(err)))
 mobile.set_content((root.parent/'Wizard_Crawler_v021.html').read_text());mobile.get_by_role('button',name='Nova expedição').click();mobile.get_by_role('button',name='Iniciar expedição').click();mobile.locator('.node.available').first.click()
 mobile.screenshot(path=str(root/'tests'/'mobile.png'),full_page=True)
 assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 assert not errors,errors
 print('OK Chromium desktop/mobile: menu, desbloqueios, mapa, combate, catálogo, retorno à partida (sem teste de persistência após recarga) e sem erros JS no fluxo exercitado.')
 browser.close()
