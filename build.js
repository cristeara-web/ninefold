// Inlines the source files into a single playable index.html
const fs = require('fs');
const read = f => fs.readFileSync(`${__dirname}/src/${f}`, 'utf8');
const html = read('page.html')
  .replace('/*STYLE*/', () => read('style.css'))
  .replace('/*SCRIPT*/', () => read('engine.js') + '\n' + read('ui.js'));
fs.writeFileSync(`${__dirname}/index.html`, html);
