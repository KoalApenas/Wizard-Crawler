const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const { extname, join } = require('node:path');

const host = '127.0.0.1';
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8'
};

function createAppServer() {
  return createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://' + host);
    const asset = /^\/(?:css\/[\w-]+(?:\/[\w-]+)*\.css|js\/[\w-]+(?:\/[\w-]+)*\.js)$/;
    const file = pathname === '/' ? '/index.html' : pathname;

    if (file !== '/index.html' && !asset.test(file)) {
      response.writeHead(404).end();
      return;
    }

    try {
      const content = await readFile(join(__dirname, file));
      response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] });
      response.end(content);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
}

if (require.main === module) {
  const port = 8000;
  createAppServer().listen(port, host, () => console.log('Wizard Crawler em http://' + host + ':' + port));
}

module.exports = { createAppServer, host };
