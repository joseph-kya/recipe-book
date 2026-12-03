import { scaleAmount, spoonTotal } from './scale.js';
import { amountsFor } from './units.js';
import { matchRecipeSteps } from './step-match.js';

// "divided: 1 cup in the batter, the rest on top" (EN/DE/FR)
const DIVIDED_RE = /\b(?:divided|aufgeteilt|en deux fois)\b/i;
const PORTION_RE = /(\d+(?:[.,]\d+)?|[½⅓⅔¼¾])\s*[½⅓⅔¼¾]?\s*(?:cups?|Tassen?|tasses?)\b/i;
const REST_RE = /\b(?:remaining|rest|restlichen?|reste)\b/i;

// Share of a divided item used in this step: a ratio, or null when unsure.
export function splitRatio(item, stepText) {
  if (!item.note || !DIVIDED_RE.test(item.note)) return null;
  const portion = item.note.match(PORTION_RE)?.[0];
  const total = spoonTotal(item.amount);
  const part = portion ? spoonTotal(portion) : null;
  if (!total || !part || part >= total) return null;
  const text = String(stepText).toLowerCase();
  if (text.includes(portion.toLowerCase())) return part / total;
  if (REST_RE.test(text)) return (total - part) / total;
  return null;
}

// Per step: [{ id, name, primary, secondary, note? }] scaled and in the chosen units.
export function stepAmounts(r, factor = 1, units = 'cups', lang = 'en', custom = false) {
  const matches = matchRecipeSteps(r.groups, r.steps, lang);
  return r.steps.map((step, si) =>
    matches[si].map((id) => {
      const [gi, ii] = id.split(':').map(Number);
      const item = r.groups[gi].items[ii];
      const ratio = splitRatio(item, `${step.title} ${step.text}`);
      const f = factor * (ratio ?? 1);
      const scaled = {
        amount: scaleAmount(item.amount, f, lang, custom),
        metric: item.metric ? scaleAmount(item.metric, f, lang, custom) : item.metric,
      };
      const { primary, secondary } = amountsFor(scaled, units);
      const out = { id, name: item.name, primary, secondary };
      if (ratio == null && item.note && DIVIDED_RE.test(item.note)) out.note = item.note;
      return out;
    }),
  );
}
