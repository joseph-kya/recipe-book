import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepAmounts } from '../src/step-amounts.js';
import { ui } from '../src/i18n.js';

const muffins = JSON.parse(readFileSync(new URL('../content/recipes/best-double-chocolate-muffins.json', import.meta.url), 'utf8'));
const show = (u) => `${u.primary} ${u.name}${u.secondary ? ` / ${u.secondary}` : ''}`;

test('muffins step 2 matches flour, milk and the batter share of the chips (EN, cups)', () => {
  const steps = stepAmounts(muffins.en, 1, 'cups', 'en');
  assert.deepEqual(steps[1].map(show), [
    '2 cups all-purpose flour / 284 g',
    '1 cup whole milk / 237 ml',
    '1 cup mini dark chocolate chips / 170 g',
  ]);
  assert.deepEqual(steps[3].map(show), ['⅓ cup mini dark chocolate chips / 57 g']);
  assert.equal(steps[2].length, 0);
});

test('scaling and grams-first apply to step amounts (DE 2×, FR metric)', () => {
  const de = stepAmounts(muffins.de, 2, 'cups', 'de');
  assert.equal(show(de[1][0]), '4 Tassen glattes Weizenmehl / 570 g');
  assert.equal(de[1][2].primary, '2 Tassen');
  const fr = stepAmounts(muffins.fr, 1, 'metric', 'fr');
  assert.equal(show(fr[1][0]), '284 g farine T55 / 2 tasses');
  assert.ok(fr[0].some((u) => u.name === 'huile de tournesol'));
  assert.ok(fr[3].some((u) => u.primary === '57 g'));
});

test('cook step label exists in EN, DE and FR', () => {
  for (const l of ['en', 'de', 'fr']) assert.ok(ui[l].cookStepUses);
});
