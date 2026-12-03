/** Moneda de oro (SVG) para la tienda, la cabecera y la lluvia de monedas. El emoji 🪙 sale plateado en algunos sistemas. */
export const COIN_SVG = `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style="display:block">
<defs>
<radialGradient id="coin-face" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff4b0"/><stop offset=".45" stop-color="#ffcd2e"/><stop offset="1" stop-color="#e09a00"/></radialGradient>
<linearGradient id="coin-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b400"/><stop offset="1" stop-color="#a86800"/></linearGradient>
</defs>
<circle cx="12" cy="12" r="11.2" fill="url(#coin-rim)"/>
<circle cx="12" cy="12" r="9.3" fill="url(#coin-face)"/>
<circle cx="12" cy="12" r="7" fill="none" stroke="#c68400" stroke-opacity=".5" stroke-width=".9"/>
<path d="M12 7.6 13.1 10.5 16.2 10.7 13.8 12.6 14.6 15.6 12 13.9 9.4 15.6 10.2 12.6 7.8 10.7 10.9 10.5Z" fill="#e39e00" stroke="#b97800" stroke-width=".4" stroke-linejoin="round"/>
<ellipse cx="8.6" cy="7.4" rx="3.2" ry="1.5" fill="#fff" opacity=".5" transform="rotate(-35 8.6 7.4)"/>
</svg>`;
