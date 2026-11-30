const { readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { version } = require('./package.json');

function buildHtml() {
  const html = readFileSync(join(__dirname, 'index.html'), 'utf8');
  const stylesheet = /<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*\bhref=["'](css\/[^"'?]+\.css)(?:\?[^"']*)?["'][^>]*>/gi;
  const script = /<script\s+src=["'](js\/[^"'?]+\.js)(?:\?[^"']*)?["']\s*>\s*<\/script>/gi;
  const inline = (tag, file) =>
    '<' + tag + '>\n' + readFileSync(join(__dirname, file), 'utf8') + '\n</' + tag + '>';

  return html
    .replace(stylesheet, (_, file) => inline('style', file))
    .replace(script, (_, file) => inline('script', file));
}

if (require.main === module) {
  const defaultOutput = join(__dirname, '..', 'Wizard_Crawler_v' + version.replaceAll('.', '') + '.html');
  const output = process.argv[2] ? resolve(process.argv[2]) : defaultOutput;
  writeFileSync(output, buildHtml(), 'utf8');
  console.log('HTML autocontido gerado em ' + output);
}

module.exports = { buildHtml };
