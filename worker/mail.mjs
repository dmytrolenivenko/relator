/**
 * worker/mail.mjs — relator.pt
 *
 * Sending, in one place (docs/ToDo/plano-seguir-email.md §6): one HTTP call to Resend (domain avisos.relator.pt, EU region), so a later
 * switch of provider changes this file only. Every email is HTML + a plain text part, no images, system fonts, no pixel, no link
 * wrapping, no utm_ (open and click tracking stay off in the provider's domain settings). The texts are pt-PT and say only facts.
 */

export const SITE = 'https://relator.pt';
// Resend sends only from the verified domain (avisos.relator.pt, F0); the plan's «avisos@relator.pt» would need relator.pt itself verified.
export const FROM = 'Relator <avisos@avisos.relator.pt>';
const API = 'https://api.resend.com/emails';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** One short email: paragraphs, one button, a quiet footer. Light and dark mode both read it (no background images, plain colours). */
function page({ lede, paras, button, href, after }) {
  const p = t => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${esc(t)}</p>`;
  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d211e">
<div style="max-width:520px;margin:0 auto">
<p style="margin:0 0 18px;font-size:14px;font-weight:700;letter-spacing:.02em">Relator</p>
<p style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:700">${esc(lede)}</p>
${paras.map(p).join('\n')}
<p style="margin:22px 0"><a href="${esc(href)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#03552D;color:#ffffff;font-weight:700;text-decoration:none">${esc(button)}</a></p>
${after.map(p).join('\n')}
<p style="margin:26px 0 0;font-size:13px;color:#6b706c">Relator · relator.pt · dados oficiais do Parlamento</p>
</div></body></html>`;
  const text = [lede, '', ...paras, '', `${button}: ${href}`, '', ...after, '', 'Relator · relator.pt'].join('\n');
  return { html, text };
}

/** «Confirma o teu email»: until the button is pressed (and «Confirmar» tapped on the page), nothing else is sent. */
export function confirmEmail(token) {
  return {
    subject: 'Confirma o teu email · Relator',
    ...page({
      lede: 'Confirma o teu email',
      paras: ['Pediste para receber por email as novidades do que segues no Relator.', 'Até confirmares, não te enviamos mais nada.'],
      button: 'Confirmar o email',
      href: `${SITE}/confirmar?t=${token}`,
      after: ['Se não foste tu, ignora este email: sem confirmação, o pedido apaga-se em 48 horas.']
    })
  };
}

/** The private link again («Enviar o link outra vez», or a subscribe with an address already confirmed). */
export function linkEmail(token) {
  return {
    subject: 'O link da tua página · Relator',
    ...page({
      lede: 'O link da tua página',
      paras: ['Este link abre a tua página no Relator, com as novidades do que segues.', 'Quem tiver este link vê a tua página: não o reencaminhes.'],
      button: 'Abrir a minha página',
      href: `${SITE}/eu/${token}`,
      after: ['Se não pediste este email, podes ignorá-lo: nada muda.']
    })
  };
}

/**
 * The alert (plan §1.6, D4): «N novidades no teu feed», at most EMAIL_LINES lines (each: the followed thing in bold, what it is, the fact),
 * «e mais N na tua página», one button to the page, «Gerir · Deixar de receber». The mail apps' own unsubscribe button comes from the
 * List-Unsubscribe headers (one-click POST, RFC 8058). Every link is relator.pt; no tracking.
 */
export function alertEmail({ lines, subject, token, max = 5, weekly = false }) {
  const shown = lines.slice(0, max), more = lines.length - shown.length;
  const page = `${SITE}/eu/${token}`;
  const lede = `${lines.length} ${lines.length === 1 ? 'novidade' : 'novidades'} no teu feed${weekly ? ' esta semana' : ''}`;
  const line = l => `<p style="margin:0 0 12px;font-size:16px;line-height:1.5"><b>${esc(l.label)}</b> <span style="color:#6b706c">(${esc(l.role)})</span> ${esc(l.text)}</p>`;
  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d211e">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 18px;font-size:14px;font-weight:700;letter-spacing:.02em">Relator · ${esc(lede)}</p>
${shown.map(line).join('\n')}
${more ? `<p style="margin:0 0 12px;font-size:15px;color:#6b706c">e mais ${more} na tua página.</p>` : ''}
<p style="margin:22px 0"><a href="${esc(page)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#03552D;color:#ffffff;font-weight:700;text-decoration:none">Ver a tua página →</a></p>
<p style="margin:26px 0 0;font-size:13px;color:#6b706c">Factos dos dados oficiais do Parlamento e do Portal BASE, gerados sem opinião. <a href="${esc(page)}#gerir" style="color:#03552D">Gerir</a> · <a href="${esc(page)}?parar=1" style="color:#03552D">Deixar de receber</a></p>
</div></body></html>`;
  const text = [`Relator · ${lede}`, '', ...shown.map(l => `${l.label} (${l.role}) ${l.text}`), ...(more ? [`e mais ${more} na tua página.`] : []), '',
    `Ver a tua página: ${page}`, '', `Gerir: ${page}#gerir`, `Deixar de receber: ${page}?parar=1`].join('\n');
  return {
    subject, html, text,
    headers: { 'List-Unsubscribe': `<${SITE}/api/unsubscribe?t=${token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

/** Sends one email. Returns the provider's id; throws when it is refused (no key, a bad answer). */
export async function send(env, to, { subject, html, text, headers }) {
  if (!env.RESEND_API_KEY) throw new Error('mail: no RESEND_API_KEY');
  const res = await fetch(API, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text, ...(headers ? { headers } : {}) })
  });
  if (!res.ok) throw new Error(`mail: ${res.status}`);
  return (await res.json().catch(() => ({}))).id ?? null;
}
