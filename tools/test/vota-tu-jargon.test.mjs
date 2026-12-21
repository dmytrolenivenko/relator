import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/* Everyday policy words explained with a tap (jargon.ts): the first time each appears, whole words only, never inside a tag. */
const J = await importTs('src/app/features/vota-tu/jargon.ts');

test('a known word gets a tap line, once per text, whole words only', () => {
  const h = J.explainHtml('Baixa o IMT e o IMI; o IMT outra vez.');
  assert.equal((h.match(/class="jg"/g) ?? []).length, 2);
  assert.match(h, /<abbr class="jg" tabindex="0" data-d="Imposto que se paga ao comprar[^"]*">IMT<\/abbr>/);
  assert.equal(J.explainHtml('IMTX e AIMAR e reIVA'), 'IMTX e AIMAR e reIVA');
});

test('words with accents and any case; text inside tags untouched', () => {
  assert.match(J.explainHtml('Estatuto do Apátrida'), />Apátrida<\/abbr>/);
  assert.match(J.explainHtml('em caso de reduflação'), />reduflação<\/abbr>/);
  assert.equal(J.explainHtml('<b title="IRS">x</b>'), '<b title="IRS">x</b>');
});

test('a gloss is never wrapped inside another gloss (round 19: «pensões.">IAS)» printed on a card)', () => {
  const h = J.explainHtml('Três salários mínimos (e não ao IAS) e o indexante dos apoios sociais; USF tipo C e USF.');
  assert.equal((h.match(/<abbr/g) ?? []).length, 3); // «USF» alone sits inside «USF tipo C», already explained
  assert.doesNotMatch(h.replace(/<abbr[^>]*>|<\/abbr>/g, ''), /[<>"]/);
  assert.match(h, />USF tipo C<\/abbr>/);
});
