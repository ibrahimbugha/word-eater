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
const WORDS = lines.map(l => { const [en, ar, pic, u, pos, g] = l.split('|'); return { en, ar, pic, u, pos, g }; });
const sentenceBlock = cut('const SENTENCE = {', '\n};');
const SENTENCE = JSON.parse(sentenceBlock.slice(sentenceBlock.indexOf('{'), -1));

const clean = s => String(s).toLowerCase().replace(/[^a-z]/g, '');
const rules = cut('function distance(a, b) {', 'const isRight = (text, w) => match(text) === w;');
const match = new Function('WORDS', 'clean', rules + '\nreturn match;')(WORDS, clean);

// the free demo is the first words of the list
const DEMO_WORDS = 5;
const DEMO_GRADE = '9';
// People only ever get the grades they bought; with none, they get the first demo words of Grade 9.
function pageFor(access) {
  let out = page;
  const owned = access.full ? access.grades || [DEMO_GRADE] : [];
  const mine = lines.filter((l, i) => owned.includes(WORDS[i].g));
  const demoIdx = WORDS.map((w, i) => i).filter(i => WORDS[i].g === DEMO_GRADE).slice(0, DEMO_WORDS);
  const keep = access.full ? mine : demoIdx.map(i => lines[i]);
  const keepWords = access.full ? WORDS.filter(w => owned.includes(w.g)) : demoIdx.map(i => WORDS[i]);
  if (keep.length !== lines.length) {
    const sentences = Object.fromEntries(keepWords.map(w => [w.en, SENTENCE[w.en]]));
    out = out.replace(wordBlock, () => 'const WORDS = `' + keep.join('\n') + "`.split('\\n')")
      .replace(sentenceBlock, () => 'const SENTENCE = ' + JSON.stringify(sentences) + ';');
  }
  const total = access.full ? keepWords.length : WORDS.filter(w => w.g === DEMO_GRADE).length;
  const json = JSON.stringify({ ...access, total }).replace(/</g, '\\u003c');
  return out
    // the paid version needs internet, so no offline copy is saved
    .replace("if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');", '')
    .replace('<script>', () => `<script>window.ACCESS=${json};</script>\n<script>`)
    .replace('</body>', '<script src="/shop.js"></script>\n</body>');
}

const GRADES = ['7', '8', '9'];
// accounts made before grades existed bought the only list there was, Grade 9
const gradesOf = u => {
  if (!u || !u.full_game) return [];
  const g = String(u.grades || '').split(',').filter(x => GRADES.includes(x)).sort();
  return g.length ? g : ['9'];
};

module.exports = { ROOT, WORDS, match, pageFor, GRADES, gradesOf };
