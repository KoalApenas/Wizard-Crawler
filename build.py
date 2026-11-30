from pathlib import Path
r=Path(__file__).resolve().parent
s=(r/'index.html').read_text();s=s.replace('<link rel="stylesheet" href="css/style.css">','<style>\n'+(r/'css/style.css').read_text()+'\n</style>')
for f in ['data','engine','icons','glossary','combat-ui','main']:s=s.replace(f'<script src="js/{f}.js"></script>','<script>\n'+(r/'js'/f'{f}.js').read_text()+'\n</script>')
(r.parent/'Wizard_Crawler_v021.html').write_text(s)
