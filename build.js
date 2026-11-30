const { readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { version } = require('./package.json');

function inlineAudio(source) {
  return source.replace(/'(audios\/[^'\r\n]+\.(wav|mp3))'/g, (_, file, extension) => {
    const mime = extension === 'wav' ? 'audio/wav' : 'audio/mpeg';
    const data = readFileSync(join(__dirname, file)).toString('base64');
    return "'data:" + mime + ';base64,' + data + "'";
  });
}

function buildHtml() {
  const html = readFileSync(join(__dirname, 'index.html'), 'utf8');
  const stylesheet = /<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*\bhref=["'](css\/[^"'?]+\.css)(?:\?[^"']*)?["'][^>]*>/gi;
  const script = /<script\s+src=["'](js\/[^"'?]+\.js)(?:\?[^"']*)?["']\s*>\s*<\/script>/gi;
  const inline = (tag, file) => {
    const source = readFileSync(join(__dirname, file), 'utf8');
    const content = file === 'js/audio.js' ? inlineAudio(source) : source;
    return '<' + tag + '>\n' + content + '\n</' + tag + '>';
  };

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
