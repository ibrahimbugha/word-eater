// Reads the game page and shares its word list and typo rules with the server.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function cut(from, to) {
  const a = page.indexOf(from), b = page.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('index.html changed: cannot find ' + from);
  return page.slice(a, b + to.length);
}
const wordBlock = cut('const WORDS = `', "`.split('\\n')");
const lines = wordBlock.slice(wordBlock.indexOf('`') + 1, wordBlock.lastIndexOf('`')).split('\n');
const WORDS = lines.map(l => { const [en, ar, pic, u] = l.split('|'); return { en, ar, pic, u }; });
const sentenceBlock = cut('const SENTENCE = {', '\n};');
const SENTENCE = JSON.parse(sentenceBlock.slice(sentenceBlock.indexOf('{'), -1));

const clean = s => String(s).toLowerCase().replace(/[^a-z]/g, '');
const rules = cut('function distance(a, b) {', 'const isRight = (text, w) => match(text) === w;');
const match = new Function('WORDS', 'clean', rules + '\nreturn match;')(WORDS, clean);

// the free demo is the first words of the list
const DEMO_WORDS = 5;
// People who have not paid are only ever sent the demo words.
function pageFor(access) {
  let out = page;
  if (!access.full) {
    const demo = lines.slice(0, DEMO_WORDS);
    const sentences = Object.fromEntries(WORDS.slice(0, DEMO_WORDS).map(w => [w.en, SENTENCE[w.en]]));
    out = out.replace(wordBlock, () => 'const WORDS = `' + demo.join('\n') + "`.split('\\n')")
      .replace(sentenceBlock, () => 'const SENTENCE = ' + JSON.stringify(sentences) + ';');
  }
  // the demo word list has no empty units
  out = out.replace("['4', '5', '6'].map(u =>", "['4', '5', '6'].filter(u => WORDS.some(w => w.u === u)).map(u =>");
  const json = JSON.stringify({ ...access, total: WORDS.length }).replace(/</g, '\\u003c');
  return out
    // the paid version needs internet, so no offline copy is saved
    .replace("if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');", '')
    .replace('<script>', () => `<script>window.ACCESS=${json};</script>\n<script>`)
    .replace('</body>', '<script src="/shop.js"></script>\n</body>');
}

module.exports = { ROOT, WORDS, match, pageFor };
