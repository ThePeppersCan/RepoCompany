'use strict';

// Generate the two repeats once per build. Stable positions keep their
// content-addressed names unchanged across unrelated portal releases.
function render(width, height, count, near) {
  let seed = near ? 20261225 : 20261201;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const dots = [], flakes = [];
  for (let i = 0; i < count; i++) {
    const x = (10 + random() * (width - 20)).toFixed(1);
    const y = (10 + random() * (height - 20)).toFixed(1);
    const opacity = ((near ? .37 : .22) + random() * .38).toFixed(2);
    if (near && i < 8) {
      const angle = (random() * 180).toFixed(1), r = (4 + random() * 3).toFixed(2);
      flakes.push(`<use href="#flake" transform="translate(${x} ${y}) rotate(${angle}) scale(${r})" stroke-width="${(1/r).toFixed(3)}" opacity="${opacity}"/>`);
    } else {
      const r = ((near ? 2.1 : 1.05) * (1 + random())).toFixed(2);
      dots.push(`<circle cx="${x}" cy="${y}" r="${r}" opacity="${opacity}"/>`);
    }
  }
  const arms = near ? Array.from({length: 6}, (_, i) =>
    `<path transform="rotate(${60*i})" d="M0 0V1M-.24 .8 0 .56 .24 .8"/>`).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>
<radialGradient id="glow"><stop stop-color="#fff"/><stop offset=".42" stop-color="#e2f3ff" stop-opacity=".855"/><stop offset="1" stop-color="#d4eaff" stop-opacity="0"/></radialGradient>
${near ? '<g id="flake" fill="none" stroke="#eefaff" stroke-linecap="round">' + arms + '</g>' : ''}
</defs>
<g fill="url(#glow)">${dots.join('')}</g>
${flakes.join('')}
</svg>`;
}

module.exports = function snowTiles({hash, write}) {
  function publish(name, width, height, count) {
    const svg = render(width, height, count, name === 'near');
    const url = '/rc041-' + hash(svg).slice(0,16) + '-shelf-snow-' + name + '.svg';
    write('portal/shelf' + url, svg);
    return {url, width, height};
  }
  return [publish('far', 1360, 496, 95), publish('near', 1496, 648, 46)];
};
