import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFiles, answersByRecipient, deadline, fileDate, isGovernment } from '../lib/respostas.mjs';

const to = (nomeEntidade, dataEnvio, extra = {}) => ({ nomeEntidade, dataEnvio, prorrogado: null, prazoProrrogacao: null, retirado: null, devolvido: null, respostas: [], ...extra });
const answer = (dataResposta, files = []) => ({ dataResposta, ficheiroComTipo: files });

test('deadline: 30 days after sending, plus an extension in days; unknown without a send date or the extension days', () => {
  assert.equal(deadline(to('A', '2026-01-01')), '2026-01-31');
  assert.equal(deadline(to('A', '2026-01-01', { prorrogado: 'S', prazoProrrogacao: '30' })), '2026-03-02');
  assert.equal(deadline(to('A', '2026-01-01', { prorrogado: 'S', prazoProrrogacao: null })), null);
  assert.equal(deadline(to('A', null)), null);
});

test('file date: the newest DtEntrada', () => {
  assert.equal(fileDate([{ DtEntrada: '2026-10-01' }, { DtEntrada: '2026-10-08T00:00:00' }, { DtEntrada: null }]), '2026-10-08');
});

test('government: by the title at the start of the name only', () => {
  assert.ok(isGovernment('Ministra da Saúde'));
  assert.ok(isGovernment('Secretário de Estado do Trabalho'));
  assert.ok(isGovernment('Primeiro-Ministro'));
  assert.ok(!isGovernment('Câmara Municipal de Lisboa'));
  assert.ok(!isGovernment('Gabinete do Ministro'));
});

test('answers by recipient: exact names, deadline against the file date, withdrawn and returned left out', () => {
  const qs = [
    { DtEntrada: '2026-03-01', Destinatarios: [to('Ministra da Saúde', '2026-01-01', { respostas: [answer('2026-01-21')] }), to('Câmara Municipal de Lisboa ', '2026-01-01')] },
    { DtEntrada: '2026-03-01', Destinatarios: [to('Ministra da Saúde', '2026-01-10')] },                     // due 2026-02-09: open
    { DtEntrada: '2026-03-01', Destinatarios: [to('Ministra da Saúde', '2026-02-20', { respostas: [answer('2026-02-25')] })] }, // due after the file date: not judged
    { DtEntrada: '2026-03-01', Destinatarios: [to('Ministra da Saúde', '2026-01-02', { retirado: 'S' })] },
    { DtEntrada: '2026-03-01', Destinatarios: [to('Ministro da Saúde', '2026-01-02', { respostas: [answer('2026-03-01'), answer('2026-02-01')] })] },
    { DtEntrada: '2026-03-15', Destinatarios: [to('Ministra da Saúde', '2026-01-05', { devolvido: 'S' })] }
  ];
  const rows = answersByRecipient(qs);
  assert.deepEqual(rows.map(r => r.name), ['Ministra da Saúde', 'Ministro da Saúde', 'Câmara Municipal de Lisboa']);
  assert.deepEqual(rows[0], { name: 'Ministra da Saúde', gov: true, sent: 3, due: 2, answered: 1, open: 1, median: 20 });
  assert.deepEqual(rows[1], { name: 'Ministro da Saúde', gov: true, sent: 1, due: 1, answered: 1, open: 0, median: 30 }); // the first answer
  assert.deepEqual(rows[2], { name: 'Câmara Municipal de Lisboa', gov: false, sent: 1, due: 1, answered: 0, open: 1, median: null });
});

test('answers by recipient: an empty file stops the run', () => {
  assert.throws(() => answersByRecipient([]), /empty/);
});

test('answer files: date, type and official link, http(s) only', () => {
  const d = to('Ministra da Saúde', '2026-01-01', { respostas: [
    answer('2026-01-21', [{ tipo: 'Resposta', url: 'http://app.parlamento.pt/doc.pdf?fich=a.pdf' }, { tipo: 'Anexo', url: 'javascript:alert(1)' }]),
    answer(null, [{ tipo: 'Anexo', url: 'https://app.parlamento.pt/doc.pdf?fich=b.pdf' }])
  ] });
  assert.deepEqual(answerFiles(d), [
    { date: '2026-01-21', type: 'Resposta', url: 'http://app.parlamento.pt/doc.pdf?fich=a.pdf' },
    { date: null, type: 'Anexo', url: 'https://app.parlamento.pt/doc.pdf?fich=b.pdf' }
  ]);
  assert.deepEqual(answerFiles(to('X', '2026-01-01')), []);
});
