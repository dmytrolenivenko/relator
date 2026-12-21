import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/* Laws whose own period is over leave the Vota tu pool (deadline.ts). Titles below are shaped like the real ones, shortened. */
const D = await importTs('src/app/features/vota-tu/deadline.ts');

test('deadlineOf: «até» and the end of «entre … e …»; month-only and year-only ends run to the last day', () => {
  assert.equal(D.deadlineOf('Remove os limites mínimos de ISP até dezembro de 2027'), '2027-12-31');
  assert.equal(D.deadlineOf('Prorroga o regime até 2026'), '2026-12-31');
  assert.equal(D.deadlineOf('Reposição do IVA Zero entre os dias 18 de maio e 15 de novembro de 2026, alterando a Lei n.º 17/2023, de 14 de Abril'), '2026-11-15');
  assert.equal(D.deadlineOf('Apoio até 31 de fevereiro de 2026'), '2026-02-28');
});

test('deadlineOf: references to other acts, events and plain years set no end', () => {
  for (const t of [
    'Promoção de rendas moderadas (Altera o Decreto-Lei n.º 97/2026, de 30 de maio de 2026)',
    'Apoio às famílias afetadas pelas tempestades de janeiro e de fevereiro de 2026',
    'Orçamento do Estado para 2026',
    'Aumento intercalar das reformas e pensões no ano de 2026',
    'Aprova as Grandes Opções para 2025-2029'
  ]) assert.equal(D.deadlineOf(t), null, t);
});

test('pastDeadline: over only after the last day', () => {
  const t = 'IVA Zero entre os dias 18 de maio e 15 de novembro de 2026';
  assert.equal(D.pastDeadline(t, '2026-11-15'), false);
  assert.equal(D.pastDeadline(t, '2026-11-16'), true);
  assert.equal(D.pastDeadline('Orçamento do Estado para 2026', '2030-01-01'), false);
});
