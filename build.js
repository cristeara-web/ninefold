// Inlines the source files into a single playable index.html
const fs = require('fs');
const read = f => fs.readFileSync(`${__dirname}/src/${f}`, 'utf8');
const html = read('page.html')
  .replace('/*STYLE*/', () => read('style.css'))
  .replace('/*SCRIPT*/', () => ['engine.js', 'classic.js', 'modes.js', 'online.js', 'tutorial.js', 'pixel.js', 'scene.js', 'fx.js', 'ui.js'].map(read).join('\n').replace('/*MODES*/', () => read('modes-ui.js')));
fs.writeFileSync(`${__dirname}/index.html`, html);
