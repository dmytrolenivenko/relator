/* local art (p2-*): the PM pill, its dashed "em gestão" twin, the phase icons. Pontos: fills only, ink for marks. */
(() => {
  const INK = '#1C2621', F = 'font-family="Schibsted Grotesk,system-ui,sans-serif"';
  const pill = (bg, fg) => `<path d="M-4 6L0 11.5L4 6Z" fill="${bg}"/><rect x="-15" y="-9" width="30" height="16" rx="8" fill="${bg}"/><text y="3.4" text-anchor="middle" font-size="11" font-weight="800" fill="${fg}" letter-spacing=".5" ${F}>PM</text>`;
  document.getElementById('defs').insertAdjacentHTML('beforeend',
    `<symbol id="p2-badge" viewBox="-16 -12 32 24" overflow="visible">${pill(INK, '#FFD500')}</symbol>` +
    // em gestão: a dashed pill, "only half a Government" (grey is reserved for abstention)
    `<symbol id="p2-badge-ghost" viewBox="-16 -12 32 24" overflow="visible"><path d="M-4 6L0 11.5L4 6Z" fill="${INK}" opacity=".5"/><rect x="-15" y="-9" width="30" height="16" rx="8" fill="#fff" stroke="${INK}" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 2.2"/><text y="3.4" text-anchor="middle" font-size="11" font-weight="800" fill="${INK}" opacity=".7" ${F}>PM</text></symbol>` +
    `<symbol id="p2-ic116" viewBox="0 0 48 48"><rect x="3" y="20" width="42" height="10" rx="5" fill="${INK}" opacity=".1"/><rect x="3" y="20" width="22" height="10" rx="5" fill="#4C7DAE"/>` +
      `<rect x="30" y="11" width="3.4" height="28" rx="1.7" fill="${INK}"/><path d="M30 15h3.4v4H30zM30 23h3.4v4H30zM30 31h3.4v4H30z" fill="#fff"/><circle cx="31.7" cy="10" r="3" fill="${INK}"/><circle cx="31.7" cy="40" r="3" fill="${INK}"/></symbol>` +
    `<symbol id="p2-ic-fall" viewBox="0 0 48 48"><g transform="rotate(28 24 26)"><path d="M20 31L24 37L28 31Z" fill="${INK}"/><rect x="9" y="17" width="30" height="16" rx="8" fill="${INK}"/><text x="24" y="29.4" text-anchor="middle" font-size="11" font-weight="800" fill="#FFD500" ${F}>PM</text></g>` +
      `<path d="M6 10l5 4M4 20h6M13 4l2 6" stroke="#56625B" stroke-width="2.4" stroke-linecap="round"/></symbol>` +
    `<symbol id="p2-ic-oe" viewBox="0 0 48 48"><rect x="12" y="9" width="28" height="34" rx="4" fill="#E2DED3"/><rect x="9" y="6" width="28" height="34" rx="4" fill="#fff"/>` +
      `<path d="M9 10a4 4 0 0 1 4 -4h20a4 4 0 0 1 4 4v5H9z" fill="#046A38"/><text x="23" y="34" text-anchor="middle" font-size="15" font-weight="800" fill="#046A38" ${F}>€</text></symbol>`);
})();
