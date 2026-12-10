'use strict';
// Automatikus teszt a Munkapulthoz: az app minden szkriptje lefordul-e (szintaktikai hiba = piros).
// Nem fut bongeszo es nem kell Google-belepes; csak a kod ervenyesseget nezi.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const gyoker = path.join(__dirname, '..');
const olvas = (f) => fs.readFileSync(path.join(gyoker, f), 'utf8');

test('index.html beagyazott szkriptjei leforditathatok', () => {
  const html = olvas('index.html');
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m, n = 0;
  while ((m = re.exec(html))) {
    const tipus = /type\s*=\s*["']([^"']+)/i.exec(m[0].slice(0, m[0].indexOf('>')));
    if (tipus && !/javascript|module/i.test(tipus[1])) continue; // pl. application/json
    n++;
    const sor = html.slice(0, m.index).split('\n').length;
    assert.doesNotThrow(() => new vm.Script(m[1], { filename: `index.html:${sor}` }), `szintaktikai hiba az index.html ${sor}. soranal kezdodo szkriptben`);
  }
  assert.ok(n >= 5, `tul keves beagyazott szkript (${n}) -- serult az index.html?`);
});

for (const f of ['endb.js', 'config.js', 'sw.js']) {
  test(`${f} leforditathato`, () => {
    assert.doesNotThrow(() => new vm.Script(olvas(f), { filename: f }));
  });
}

test('nincs titok vagy egeszsegadat-minta a forrasban', () => {
  const minden = ['index.html', 'endb.js', 'config.js', 'sw.js'].map(olvas).join('\n');
  assert.doesNotMatch(minden, /client_secret|refresh_token"\s*:|AIza[0-9A-Za-z_-]{30,}/, 'titoknak latszo szoveg a forrasban');
});
