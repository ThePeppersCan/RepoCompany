// repo-brand-art.js
// Shared source silhouette used by the Repo Company opening transitions.
(() => {
  const outline = {"outer":[[476.0,105.0],[465.56,96.0],[455.13,87.0],[444.0,78.69],[432.26,71.0],[420.0,63.82],[407.38,57.0],[394.0,50.95],[380.0,45.51],[365.08,41.0],[349.64,37.0],[333.21,34.0],[315.77,32.0],[298.0,30.33],[279.9,29.0],[262.46,31.0],[244.03,32.0],[227.0,34.41],[211.15,38.0],[196.72,43.0],[182.28,48.0],[168.85,54.0],[156.41,61.0],[144.0,68.03],[132.54,76.0],[121.1,84.0],[110.67,93.0],[100.23,102.0],[90.79,112.0],[82.0,122.64],[73.0,133.08],[65.0,144.51],[58.0,156.95],[51.0,169.38],[45.0,182.82],[40.0,197.26],[36.0,212.69],[33.0,229.13],[31.0,246.56],[30.0,265.0],[31.0,283.44],[34.0,299.87],[37.0,316.31],[41.74,331.0],[47.0,345.18],[54.0,357.62],[61.0,370.05],[69.0,381.49],[77.92,392.0],[86.36,403.0],[95.0,413.79],[105.23,423.0],[115.67,432.0],[127.0,440.1],[138.54,448.0],[150.97,455.0],[163.41,462.0],[177.0,467.85],[191.28,473.0],[206.0,477.72],[222.15,481.0],[238.59,484.0],[257.03,485.0],[275.46,486.0],[292.9,486.0],[311.33,485.0],[328.0,482.23],[344.21,479.0],[359.64,475.0],[375.08,471.0],[389.0,465.49],[402.0,459.05],[415.38,453.0],[427.0,445.18],[439.0,437.74],[450.0,429.31],[461.0,420.87],[471.0,411.44],[479.0,400.0]],"inner":[[416.0,167.0],[408.4,162.0],[402.0,155.79],[395.0,150.19],[387.0,145.59],[378.99,141.0],[370.38,137.0],[362.0,132.78],[353.18,129.0],[343.58,126.0],[333.97,123.0],[324.0,120.37],[312.77,119.0],[301.17,118.0],[289.56,117.0],[277.96,118.0],[266.36,119.0],[254.76,120.0],[244.15,122.0],[234.0,124.45],[224.95,128.0],[215.35,131.0],[206.74,135.0],[198.14,139.0],[190.54,144.0],[182.94,149.0],[176.0,154.67],[169.0,160.27],[163.0,166.87],[157.0,173.47],[151.0,180.08],[146.0,187.68],[141.0,195.28],[137.0,203.88],[133.0,212.49],[129.0,221.09],[126.31,231.0],[124.0,241.29],[123.0,252.9],[123.0,265.5],[123.0,278.1],[125.0,288.71],[127.0,299.31],[130.0,308.91],[134.0,317.51],[138.12,326.0],[143.0,333.72],[148.0,341.32],[153.92,348.0],[159.53,355.0],[166.0,361.13],[172.73,367.0],[179.33,373.0],[186.94,378.0],[195.0,382.54],[204.0,386.14],[212.74,390.0],[223.35,392.0],[232.95,395.0],[243.55,397.0],[255.15,398.0],[266.76,399.0],[278.36,398.0],[290.96,398.0],[302.0,396.44],[312.17,394.0],[322.0,391.23],[332.37,389.0],[341.0,385.03],[350.58,382.0],[359.0,377.82],[366.78,373.0],[374.38,368.0],[381.99,363.0],[389.0,357.41],[396.19,352.0],[402.79,346.0],[409.0,339.6],[416.0,334.0]]};
  const markup = "<svg class=\"brand-motion\" viewBox=\"-100 -100 712 712\" fill=\"#f9f8e6\">\r\n          <defs><clipPath id=\"repo-core\"><path d=\"M187.0 191.0L189.77 185.0L193.54 180.0L199.3 177.0L207.07 176.0L214.84 177.0L223.61 177.0L232.37 177.0L241.14 177.0L249.91 177.0L258.68 177.0L266.0 176.44L273.21 178.0L278.0 181.98L282.0 186.75L283.52 194.0L284.0 202.28L284.0 211.05L283.0 218.82L285.0 224.41L288.0 218.65L291.0 212.88L294.89 208.0L299.0 203.34L303.42 199.0L308.19 195.0L313.0 191.04L318.0 187.27L324.0 184.51L330.0 181.74L336.03 179.0L343.8 178.0L351.57 177.0L359.33 176.0L367.0 177.1L371.0 181.87L373.0 188.64L373.0 197.4L373.0 206.17L373.0 214.94L373.0 223.71L373.0 232.47L373.0 241.24L373.0 250.01L372.0 257.78L370.0 264.55L362.69 266.0L353.92 266.0L346.15 267.0L338.38 268.0L330.62 269.0L324.0 271.15L318.08 274.0L313.0 277.69L308.0 281.45L303.0 285.22L299.0 289.99L294.24 294.0L290.47 299.0L287.0 304.29L284.94 311.0L283.0 317.83L281.0 324.6L280.64 333.0L280.0 341.13L280.0 349.9L280.0 358.67L280.0 367.43L276.8 373.0L268.03 373.0L259.26 373.0L250.49 373.0L241.73 373.0L232.96 373.0L224.19 373.0L215.42 373.0L206.66 373.0L200.0 370.89L195.0 367.12L191.0 362.35L188.0 356.59L187.0 348.82L187.0 340.05L187.0 331.28L187.0 322.52L187.0 313.75L187.0 304.98L187.0 296.21L187.0 287.44L187.0 278.68L187.0 269.91L187.0 261.14L187.0 252.37L187.0 243.61L187.0 234.84L187.0 226.07L187.0 217.3L187.0 208.54L187.0 199.77L187.0 191.0Z\"/></clipPath></defs>\r\n          <g class=\"motion-trails\"><path/><path/><path/></g>\r\n          <g class=\"motion-arcs\"><path/><path/><path/></g>\r\n          <g class=\"motion-core\"><image href=\"/assets/wibs-intro-mark.png\" width=\"512\" height=\"512\" clip-path=\"url(#repo-core)\"/></g>\r\n          <g class=\"motion-sparks\"><ellipse/><ellipse/><ellipse/></g>\r\n          <image class=\"motion-rest\" href=\"/assets/wibs-intro-mark.png\" width=\"512\" height=\"512\"/>\r\n        </svg>";
  window.repoBrandArt = Object.freeze({outline,markup});
})();

;
// repo-wibs-intro.js
// Wibs motion from the approved local preview; isolated from startup and game loaders.
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', duration = 4800;
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const pulse = (t, start, end) => Math.sin(Math.PI * clamp((t - start) / (end - start)));
  const shape = points => 'M' + points.map(p => p.map(n => n.toFixed(2)).join(' ')).join('L') + 'Z';
  const pivot = (x, y, rotation, sx = 1, sy = sx) => `translate(${x} ${y}) rotate(${rotation}) scale(${sx} ${sy}) translate(${-x} ${-y})`;
  // Wibworth's reference silhouette, expressed as smooth paths. The five
  // regions are articulated, but retain the same floppy ears and little feet.
  const art = {
    body: 'M627 386C706 386 760 419 812 473C837 498 852 518 864 546L812 564C829 574 836 612 847 639C860 668 878 686 896 679C922 705 940 738 943 766C951 834 887 856 790 843C796 809 767 783 732 783C695 783 661 806 663 842L581 842C583 808 553 783 517 783C481 783 450 811 454 843C360 856 295 835 302 766C306 732 329 695 356 679C379 686 399 673 411 647C422 623 424 587 442 564L391 546C408 516 423 494 444 472C496 418 552 386 627 386Z',
    leftEar: 'M471 445C432 481 413 508 369 537C328 565 281 589 264 623C248 658 269 685 303 685C352 685 394 650 415 609C425 587 431 571 442 564C453 543 462 487 471 445Z',
    rightEar: 'M782 445C821 481 840 508 884 537C925 565 972 589 989 623C1005 658 984 685 950 685C901 685 859 650 838 609C828 587 822 571 811 564C800 543 791 487 782 445Z',
    leftPaw: 'M466 837C467 811 488 795 517 794C545 795 567 813 569 838C572 858 551 868 520 868C488 869 461 860 466 837Z',
    rightPaw: 'M675 837C676 811 700 795 730 794C757 795 779 813 779 838C781 858 758 868 728 868C697 869 670 860 675 837Z'
  };

  window.repoWibsArt = Object.freeze(art);
  window.createWibsBrandMotion = function (svg, outline) {
    function el(name, attrs, parent) {
      const node = document.createElementNS(NS, name);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      parent.append(node); return node;
    }
    const defs = svg.querySelector('defs'), construction = el('g', {}, defs);
    function sample(d, fromReference = false, count = 180) {
      const node = el('path', { d }, construction), length = node.getTotalLength();
      const points = Array.from({ length: count }, (_, i) => {
        const p = node.getPointAtLength(length * i / count);
        return fromReference ? [256 + (p.x - 627) * .62, 272 + (p.y - 627) * .62] : [p.x, p.y];
      });
      node.remove(); return points;
    }
    function align(source, target) {
      let best = Infinity, result;
      for (const points of [target, [...target].reverse()]) for (let offset = 0; offset < points.length; offset++) {
        let cost = 0;
        for (let i = 0; i < source.length; i += 3) {
          const a = source[i], b = points[(i + offset) % points.length];
          cost += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
        }
        if (cost < best) { best = cost; result = source.map((_, i) => points[(i + offset) % points.length]); }
      }
      return result;
    }
    const group = el('g', { class: 'motion-wibs', opacity: 0, fill: '#f4ecd6' }, svg);
    const shadow = el('ellipse', { cx: 256, cy: 430, rx: 117, ry: 9, fill: '#d8c699', opacity: 0 }, group);
    const actor = el('g', { class: 'wibs-actor' }, group);
    const rest = svg.querySelector('.motion-rest');
    const boundaries = [0, 20, 40, 59, 78];
    const sources = boundaries.slice(0, -1).map((start, i) => sample(shape([
      ...outline.outer.slice(start, boundaries[i + 1] + 1),
      ...outline.inner.slice(start, boundaries[i + 1] + 1).reverse()
    ])));
    sources.push(sample(svg.querySelector('#repo-core path').getAttribute('d')));
    const names = ['rightEar', 'leftEar', 'leftPaw', 'rightPaw', 'body'];
    const pieces = sources.map((source, i) => ({
      source, target: align(source, sample(art[names[i]], true)), name: names[i],
      node: el('path', { class: 'wibs-' + names[i], 'stroke-width': .7, 'stroke-linejoin': 'round' }, actor)
    }));
    // Draw the body below the ears and paws. No tinted seams between pieces.
    actor.prepend(pieces[4].node);
    construction.remove();

    // Facial details are transparent cutouts, so the mascot works on the
    // charcoal sign-in screen and the black game curtain without a dark box.
    const id = 'wibs-face-' + Math.random().toString(36).slice(2);
    const mask = el('mask', { id, maskUnits: 'userSpaceOnUse', x: -100, y: -100, width: 712, height: 712 }, defs);
    el('rect', { x: -100, y: -100, width: 712, height: 712, fill: 'white' }, mask);
    const face = el('g', { fill: 'black' }, mask);
    const eyes = [187.8, 322.3].map(cx => el('ellipse', { cx, cy: 294.3, rx: 18.6, ry: 29.2 }, face));
    const mouth = el('path', { d: 'M244 310Q255 323 266 310', fill: 'none', stroke: 'black', 'stroke-width': 8, 'stroke-linecap': 'round' }, face);
    const pawCut = el('path', { fill: 'black', stroke: 'black', 'stroke-width': 7.4, 'stroke-linejoin': 'round', opacity: 0 }, mask);
    const bodyPaint = el('g', { mask: `url(#${id})` }, actor);
    bodyPaint.append(pieces[4].node);
    const pawSocket = el('path', { d: 'M277 366H359V405H277Z', opacity: 0 }, bodyPaint);
    actor.prepend(bodyPaint);
    const accents = el('g', { fill: '#e9d8ad' }, group);
    const glints = [-1, 1].map(side => el('path', { d: 'M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z', opacity: 0, 'data-side': side }, accents));

    function hide() { group.setAttribute('opacity', '0'); }
    function draw(ms) {
      const t = ((ms % duration) + duration) % duration / 1000;
      const arrive = ease((t - .22) / .94), depart = ease((t - 3.72) / .79);
      const amount = arrive * (1 - depart);
      const visible = t > .20 && t < 4.53;
      group.setAttribute('opacity', visible ? '1' : '0');
      rest.setAttribute('opacity', visible ? '0' : '1');
      // A brief intake of breath, then a soft landing with conserved volume.
      const inhale = pulse(t, .025, .37), land = pulse(t, 1.15, 1.43);
      const hop = pulse(t, 1.58, 2.13), bow = pulse(t, 3.48, 3.86);
      const breath = Math.sin((t - 2.2) * Math.PI * 2 / 2.5) * .009 * amount;
      const squash = -.075 * inhale + .055 * land - .035 * hop + .035 * bow;
      const sx = 1 - squash * .60 - breath, sy = 1 + squash + breath;
      const lift = -19 * pulse(t, .38, 1.25) - 36 * hop * amount + 6 * bow * amount;
      const tilt = -4.2 * pulse(t, .08, .91) + 4 * pulse(t, 2.35, 3.48) * amount;
      const transform = `translate(0 ${lift.toFixed(3)}) ` + pivot(256, 421, tilt, sx, sy);
      actor.setAttribute('transform', transform);
      rest.setAttribute('transform', transform);
      const reveal = ease((amount - .64) / .36);
      const wave = ease((t - 2.45) / .24) * (1 - ease((t - 3.28) / .24));
      const waveAngle = (-16 + Math.sin((t - 2.58) * 18) * 12) * wave;
      const flutterTime = Math.max(0, t - 1.03);
      const flutter = Math.sin(flutterTime * 18) * Math.exp(-flutterTime * 4.8) * 12;
      const earSway = flutter + 9 * hop - 5 * bow;
      const cream = [249, 248, 230].map((c, i) => Math.round(mix(c, [244, 236, 214][i], amount)));
      const color = `rgb(${cream.join(',')})`;
      actor.setAttribute('fill', color);
      for (const piece of pieces) {
        // Each solid region travels from an actual region of the logo; the
        // curved outward bias leaves space for Wibs to unfold in the middle.
        const side = piece.name === 'leftEar' ? -1 : piece.name === 'rightEar' ? 1 : 0;
        const lag = side ? ease((t - .32) / .96) * (1 - ease((t - 3.68) / .83)) : amount;
        const a = side ? lag : amount;
        const arc = Math.sin(Math.PI * a) * 26 * side;
        piece.node.setAttribute('d', shape(piece.source.map((p, i) => {
          const q = piece.target[i]; return [mix(p[0], q[0], a) + arc, mix(p[1], q[1], a) - Math.sin(Math.PI * a) * 13];
        })));
        piece.node.setAttribute('stroke', color);
        let local = '';
        if (side) local = pivot(side < 0 ? 153 : 359, 208, side * earSway * reveal);
        if (piece.name === 'rightPaw') local = `translate(${6 * wave} ${-40 * wave}) ` + pivot(323, 400, waveAngle);
        if (piece.name === 'leftPaw') local = pivot(188, 405, -5 * hop * reveal);
        piece.node.setAttribute('transform', local);
      }
      pawSocket.setAttribute('opacity', (wave * reveal).toFixed(3));
      pawCut.setAttribute('d', pieces[3].node.getAttribute('d'));
      pawCut.setAttribute('transform', pieces[3].node.getAttribute('transform'));
      pawCut.setAttribute('opacity', (wave * reveal).toFixed(3));
      const blink = 1 - .96 * pulse(t, 1.35, 1.51) ** 2;
      const farewell = 1 - .94 * pulse(t, 3.41, 3.59) ** 2;
      const gaze = 3 * pulse(t, 2.12, 2.54);
      face.setAttribute('transform', `translate(${gaze} ${-2 * hop})`);
      eyes.forEach((eye, i) => {
        const wake = ease((t - .90 - i * .065) / .27) * reveal;
        eye.setAttribute('transform', pivot(i ? 322.3 : 187.8, 294.3, 0, Math.max(.001, wake), Math.max(.001, wake * blink * farewell)));
      });
      mouth.setAttribute('transform', pivot(255, 312, 0, Math.max(.001, reveal)));
      shadow.setAttribute('opacity', (.07 * reveal * (1 - .50 * hop)).toFixed(3));
      shadow.setAttribute('rx', (117 - hop * 25).toFixed(2));
      glints.forEach((node, i) => {
        const p = clamp((t - 1.89 - i * .09) / .55), strength = Math.sin(Math.PI * p) * reveal;
        node.setAttribute('opacity', (.65 * strength).toFixed(3));
        node.setAttribute('transform', `translate(${i ? 440 + 10 * p : 68 - 8 * p} ${230 - 25 * p}) rotate(${p * 35}) scale(${strength})`);
      });
    }
    return Object.freeze({ draw, hide, duration });
  };
})();

(() => {
  'use strict';
  const {outline,markup} = window.repoBrandArt;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  window.repoWibsIntro = Object.freeze({
    ...window.repoOpening("wibs","Opening Wibs"),
    attachHover(host,trigger,drawer){
      let motion=null,frame=0,start=0;
      function stop(){cancelAnimationFrame(frame);frame=0;host.classList.remove('is-animating');}
      const visible=()=>drawer.open&&!document.hidden&&document.documentElement.dataset.repoPortalVisible!=='false'&&host.getClientRects().length;
      function tick(now){frame=0;if(reduce.matches||!visible()||now-start>=2400){stop();return;}motion.draw(1200+now-start);frame=requestAnimationFrame(tick);}
      function play(){
        if(frame||reduce.matches||!visible())return;
        if(!motion){const shadow=host.attachShadow({mode:'open'});shadow.innerHTML=`<style>:host{position:relative}svg{display:block;width:100%;height:100%;overflow:visible;opacity:0;fill:#f4ecd6;stroke:none}:host(.is-animating) svg{opacity:1}.motion-core,.motion-arcs,.motion-trails,.motion-sparks{opacity:0}</style>${markup}`;const svg=shadow.querySelector('svg');svg.setAttribute('viewBox','10 100 492 338');svg.setAttribute('aria-hidden','true');motion=window.createWibsBrandMotion(svg,outline);}
        // Reuse the approved hop, blink and paw wave while staying as Wibs.
        motion.draw(1200);host.classList.add('is-animating');start=performance.now();frame=requestAnimationFrame(tick);
      }
      trigger.addEventListener('pointerenter',play);trigger.addEventListener('pointerleave',stop);trigger.addEventListener('focus',play);trigger.addEventListener('blur',stop);
      drawer.addEventListener('close',stop);reduce.addEventListener('change',stop);document.addEventListener('visibilitychange',stop);window.addEventListener('repo-launcher-portal-visibility',stop);
      return {stop};
    },
  });
})();

;
// repo-wibsworth-mascot.js
(()=>{'use strict';const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let mascotId=0;const aiRigs=new Set();
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(a,b,x)=>{const p=clamp((x-a)/(b-a));return p*p*(3-2*p);},env=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
 function createMascot(host){
  const id='face-'+(++mascotId), art=window.repoWibsArt;
  host.innerHTML=`<svg class="mascot-face" viewBox="250 380 750 500" aria-hidden="true"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="180" y="300" width="890" height="650"><rect x="180" y="300" width="890" height="650" fill="white"/><path class="wave" fill="black"/><g class="eyes" fill="black"><g class="normal"><ellipse cx="530" cy="600" rx="28" ry="45"/><ellipse cx="720" cy="600" rx="28" ry="45"/></g><g class="happy" opacity="0" fill="none" stroke="black" stroke-width="14" stroke-linecap="round"><path d="M505 602Q530 566 555 602M695 602Q720 566 745 602"/></g></g></mask><filter id="glow-${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="17"/></filter></defs><g class="glow" opacity="0" fill="currentColor" filter="url(#glow-${id})"><path d="${art.body}"/></g><g class="rig" fill="currentColor"><path d="${art.body}" mask="url(#${id})"/><path class="ear-l" d="${art.leftEar}"/><path class="ear-r" d="${art.rightEar}"/><path d="${art.leftPaw}"/><path d="${art.rightPaw}"/></g><g class="thought" opacity="0" stroke="currentColor" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"></g></svg>`;
  const q=s=>host.querySelector(s), wave=q('.wave'),rig=q('.rig'),eyes=q('.eyes'),normal=q('.normal'),happy=q('.happy'),glow=q('.glow'),thought=q('.thought'),earL=q('.ear-l'),earR=q('.ear-r');
  let hover=false,focus=false,mode='idle',clock=0,phase=0,amount=0,prev=0,frame=0,foundAt=-100,thoughtAt=-100,deck=[],kind='',last='';
  function nextThought(){if(!deck.length){deck=['star','book','sum','constellation','bulb','plane'].sort(()=>Math.random()-.5);if(deck.at(-1)===last)[deck[0],deck[deck.length-1]]=[deck.at(-1),deck[0]];}kind=last=deck.pop();thoughtAt=clock;const content={star:'<path class="tail" d="M-145 30-75 0M-130 65-65 30" opacity=".4"/><path class="star" d="M0-60 16-18 60-18 25 9 36 51 0 26-36 51-25 9-60-18-16-18Z"/>',book:'<g class="book"><path d="M0-45Q-55-75-110-45V65Q-55 35 0 65Q55 35 110 65V-45Q55-75 0-45V65"/><path class="lines" d="M-84-18h48M-84 10h48M35-18h48M35 10h48" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" stroke-width="10"/></g>',sum:'<text class="thought-symbol" x="0" y="27">7 × 3 = 21</text>',constellation:'<path class="lines" d="m-110 45 65-87 83 47 77-62" opacity=".6" pathLength="1" stroke-dasharray="1"/><g fill="currentColor" stroke="none"><circle cx="-110" cy="45" r="10"/><circle cx="-45" cy="-42" r="10"/><circle cx="38" cy="5" r="10"/><circle cx="115" cy="-57" r="10"/></g>',bulb:'<path d="M-27 47V30C-79-12-49-75 0-75S79-12 27 30V47ZM-26 72H26M-15 96H15M0 41V-8M-87-50-109-61M87-50l22-11M0-107v-22"/>',plane:'<g class="plane"><path d="m-95-30 190-42-43 145-60-51Zm87 52 103-94"/><path d="M-137 62q47 30 69-6" opacity=".4" stroke-dasharray="12 18"/></g>'};thought.innerHTML='<circle cx="650" cy="340" r="7" fill="currentColor" stroke="none" opacity=".3"/><circle cx="672" cy="310" r="10" fill="currentColor" stroke="none" opacity=".4"/><g transform="translate(625 196)">'+content[kind]+'</g>';}
  function draw(dt){clock+=dt;const t=clock-foundAt,found=env(t,0,.18,1.45,2.2),thinking=mode==='thinking'||((hover||focus)&&mode!=='found');const active=thinking||found>0;
   amount+=((active?1:0)-amount)*(1-Math.exp(-dt*9));if(amount<.001&&!active)amount=0;phase+=dt*(1.65+6.4*found)*amount;
   const top=[],bottom=[];for(let i=0;i<=48;i++){const u=i/48,a=u*Math.PI*2-.3,y=724-30*u-36*Math.sin(a)*(1-amount)-32*Math.sin(a-phase)*amount,w=25+15*Math.sin(Math.PI*u)**2;top.push(`${275+700*u},${y-w/2}`);bottom.push(`${275+700*u},${y+w/2}`);}wave.setAttribute('d','M'+top.join('L')+'L'+bottom.reverse().join('L')+'Z');
   const blink=env(clock%4.9,3.1,3.18,3.25,3.38)*amount,delight=env(t,.2,.42,1.35,1.8),nod=env(t,0,.2,.3,.62),lift=env(t,.3,.65,1.65,2.25);normal.querySelectorAll('ellipse').forEach(e=>e.setAttribute('ry',45*(1-.94*blink)));normal.setAttribute('opacity',1-delight);happy.setAttribute('opacity',delight);eyes.setAttribute('transform',`translate(${Math.sin(clock*.9)*8*amount*(1-found)} ${-5*amount})`);rig.setAttribute('transform',`translate(0 ${Math.sin(clock*1.4)*2*amount+nod*7-lift*6})`);
   const twitch=env(clock%6.7,4.9,5.02,5.4,5.7)*Math.sin(clock*20)*2.5,perk=amount*.8+lift*4+Math.sin(t*10)*found*1.4;earL.setAttribute('transform',`rotate(${perk+twitch*amount} 471 466)`);earR.setAttribute('transform',`rotate(${-perk*.85+twitch*.2*amount} 782 466)`);glow.setAttribute('opacity',env(t,.1,.5,1.5,2.4)*.23);
   if(thinking&&(clock-thoughtAt>4.5||!kind))nextThought();const age=clock-thoughtAt;thought.setAttribute('opacity',thinking?env(age,0,.3,3.2,3.65)*amount*.75:0);
   if(kind==='book'){q('.book')?.setAttribute('transform',`scale(${.1+.9*env(age,0,.65,2.7,3.4)} 1)`);q('.lines')?.setAttribute('stroke-dashoffset',1-smooth(.7,2.5,age));}if(kind==='constellation')q('.lines')?.setAttribute('stroke-dashoffset',1-smooth(.3,2.6,age));if(kind==='star')q('.star')?.setAttribute('transform',`translate(${-40+80*smooth(.2,3.2,age)} ${10-30*smooth(.2,3.2,age)})`);if(kind==='plane')q('.plane')?.setAttribute('transform',`translate(${Math.sin(age*1.5)*25} ${Math.cos(age*1.5)*9}) rotate(${Math.sin(age)*6})`);
   if(mode==='found'&&t>2.5)mode='idle';return active||amount>.001||mode==='found';
  }
  function tick(now){frame=0;if(document.hidden||document.documentElement.dataset.repoSurfaceHidden==='true'||!host.isConnected||reduced.matches)return;const dt=prev?Math.min((now-prev)/1000,.04):.016;prev=now;if(draw(dt))frame=requestAnimationFrame(tick);}
  function wake(){if(!frame&&!reduced.matches){prev=0;frame=requestAnimationFrame(tick);}}
  const life=new AbortController(),listen=(target,event,handler)=>target.addEventListener(event,handler,{signal:life.signal});const trigger=host.closest('button')||host;listen(trigger,'pointerenter',()=>{hover=true;wake();});listen(trigger,'pointerleave',()=>{hover=false;wake();});listen(trigger,'focus',()=>{focus=trigger.matches(':focus-visible');wake();});listen(trigger,'blur',()=>{focus=false;wake();});
  const controller={set(next){mode=next;if(next==='found')foundAt=clock;if(next==='thinking'){kind='';thoughtAt=-100;}wake();},stop(){mode='idle';hover=focus=false;wake();},destroy(){cancelAnimationFrame(frame);frame=0;life.abort();aiRigs.delete(controller);}};aiRigs.add(controller);draw(0);listen(window,'repo-launcher-surface',()=>{prev=0;if(document.documentElement.dataset.repoSurfaceHidden!=='true'&&(hover||focus||amount>0||mode!=='idle'))wake();});listen(document,'visibilitychange',()=>{prev=0;if(!document.hidden)wake();});listen(reduced,'change',()=>{if(reduced.matches){cancelAnimationFrame(frame);frame=0;mode='idle';amount=0;foundAt=-100;draw(0);}else wake();});return controller;
 }

window.repoWibsworthMascot={mount:createMascot,stop:()=>aiRigs.forEach(r=>r.stop())};})();

;
// repo-header-mascots.js
// Silent, local brand motion. No AI requests or chat interface.
(() => {
  'use strict';
  const art = window.repoWibsArt;
  if (!art) return;
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
  const envelope = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
  const set = (node, key, value) => node.setAttribute(key, typeof value === 'number' ? value.toFixed(3) : value);
  const pivot = (x, y, angle, sx = 1, sy = sx) => `translate(${x} ${y}) rotate(${angle}) scale(${sx} ${sy}) translate(${-x} ${-y})`;

  function rig(host, software) {
    host.style.background = 'none';
    const root = host.attachShadow({mode: 'open'});
    // Shadow roots keep the two masks and styles independent of page SVG rules.
    root.innerHTML = `<style>:host{display:block}svg{display:block;width:100%;height:100%;overflow:visible;fill:none;stroke:none;pointer-events:none}</style>
      <svg viewBox="250 380 750 500" aria-hidden="true">
        <defs><mask id="face" maskUnits="userSpaceOnUse" x="180" y="300" width="890" height="650">
          <rect x="180" y="300" width="890" height="650" fill="white"/>
          <g class="eyes" fill="black"><ellipse class="eye-l" cx="${software ? 530 : 517}" cy="${software ? 600 : 663}" rx="28" ry="45"/><ellipse class="eye-r" cx="${software ? 720 : 734}" cy="${software ? 600 : 663}" rx="28" ry="45"/></g>
          ${software ? '<path class="wave" fill="black"/>' : '<path d="M608 688Q626 709 643 688" fill="none" stroke="black" stroke-width="13" stroke-linecap="round"/>'}
        </mask></defs>
        <g class="actor" fill="#f4ecd6">
          <path d="${art.body}" mask="url(#face)"/>
          <path class="ear-l" d="${art.leftEar}"/><path class="ear-r" d="${art.rightEar}"/>
          <g class="equipment"></g>
          <path class="paw-l" d="${art.leftPaw}"/><path class="paw-r" d="${art.rightPaw}"/>
        </g><g class="thought" opacity="0" stroke="#f4ecd6" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"></g>
      </svg>`;
    const q = s => root.querySelector(s);
    return {root, q, actor:q('.actor'), ears:[q('.ear-l'),q('.ear-r')], eyes:[q('.eye-l'),q('.eye-r')]};
  }

  function hoverMotion(host, trigger, draw) {
    let frame = 0, previous = 0, clock = 0, activity = 0, hovered = false, focused = false, inView = false;
    const visible = () => inView && !document.hidden && document.documentElement.dataset.repoPortalVisible !== 'false' && host.getClientRects().length;
    function reset() {
      cancelAnimationFrame(frame); frame = 0; previous = 0; clock = 0; activity = 0;
      draw(0, 0, false); delete host.dataset.animating;
    }
    function tick(now) {
      frame = 0;
      if (reduced.matches || !visible()) { reset(); return; }
      const dt = previous ? Math.min((now - previous) / 1000, .05) : 0;
      previous = now; clock += dt;
      // A parked pointer or keyboard focus should not animate a logo forever.
      const active = (hovered || focused) && clock < 6.4;
      activity += ((active ? 1 : 0) - activity) * (1 - Math.exp(-dt * 9));
      draw(clock, activity, active);
      if (!active && activity < .002) { reset(); return; }
      host.dataset.animating = 'true';
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (reduced.matches || !visible()) { reset(); return; }
      if (!frame && (hovered || focused || activity)) { previous = 0; frame = requestAnimationFrame(tick); }
    }
    trigger.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { hovered = true; sync(); } });
    trigger.addEventListener('pointerleave', () => { hovered = false; sync(); });
    trigger.addEventListener('focus', () => { focused = trigger.matches(':focus-visible'); sync(); });
    trigger.addEventListener('blur', () => { focused = false; sync(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { hovered = false; reset(); } else sync(); });
    window.addEventListener('repo-launcher-portal-visibility', sync);
    reduced.addEventListener('change', sync);
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; sync(); }).observe(host);
    draw(0, 0, false);
  }

  function attachWibs(host, trigger) {
    if (!host || host.shadowRoot) return;
    const r = rig(host, false);
    r.q('.equipment').innerHTML = `
      <g class="headset" opacity="0" stroke="#f4ecd6" stroke-width="23" stroke-linecap="round" fill="none">
        <path d="M410 570V520C410 325 840 325 840 520V570"/>
        <g fill="#243129"><rect x="384" y="532" width="65" height="128" rx="29"/><rect x="802" y="532" width="65" height="128" rx="29"/></g>
        <path d="M834 647Q832 728 720 726" stroke-width="15"/><rect x="689" y="712" width="46" height="26" rx="13" fill="#f4ecd6" stroke="none"/>
      </g>
      <g class="keyboard" opacity="0" stroke="#f4ecd6" stroke-linejoin="round" stroke-width="14">
        <path d="M456 818H794L827 938H423Z" fill="#1c2921"/>
        <path d="M469 848H782M458 878H794M448 908H805M515 832L502 890M570 832L565 890M625 832V890M680 832L685 890M735 832L748 890" opacity=".65" stroke-width="9"/>
        <path d="M548 912H702" stroke-width="12" stroke-linecap="round"/>
      </g>`;
    const headset = r.q('.headset'), keyboard = r.q('.keyboard'), paws = [r.q('.paw-l'), r.q('.paw-r')];
    hoverMotion(host, trigger, (clock, activity) => {
      // Put it on, type for a moment, pack away, then a quiet rest before repeating.
      const t = clock % 6.4;
      const equipped = envelope(t, .2, 1.05, 4.2, 4.95) * activity;
      const typing = envelope(t, 1.35, 1.75, 3.65, 4.05) * activity;
      const desk = envelope(t, .65, 1.3, 4, 4.65) * activity;
      set(headset, 'opacity', equipped);
      set(headset, 'transform', `translate(0 ${-125 * (1 - equipped)}) ${pivot(625, 520, -5 * (1 - equipped))}`);
      set(keyboard, 'opacity', desk);
      set(keyboard, 'transform', `translate(0 ${70 * (1 - desk)}) ${pivot(625, 870, 0, .8 + .2 * desk)}`);
      const bob = Math.sin(clock * 9) * typing * 3;
      set(r.actor, 'transform', `translate(0 ${-activity * 5 + bob}) ${pivot(625, 842, Math.sin(clock * 2) * typing * .7)}`);
      r.ears.forEach((ear, i) => set(ear, 'transform', pivot(i ? 782 : 471, 466, (i ? -1 : 1) * (equipped * 3 + typing * Math.sin(clock * 7) * 1.2))));
      paws.forEach((paw, i) => {
        const tap = (Math.sin(clock * 15 + i * Math.PI) + 1) * 5 * typing;
        set(paw, 'transform', `translate(${(i ? -8 : 8) * desk} ${-22 * desk + tap})`);
      });
      const blink = envelope(t, 1.05, 1.13, 1.2, 1.32) + envelope(t, 5.1, 5.18, 5.24, 5.37);
      r.eyes.forEach(eye => set(eye, 'ry', 45 * (1 - .94 * blink * activity)));
      set(r.q('.eyes'), 'transform', `translate(${Math.sin(clock * 1.8) * typing * 4} ${typing * 9})`);
    });
  }

  function attachWibsworth(host, trigger) {
    if (!host || host.shadowRoot) return;
    const r = rig(host, true), thought = r.q('.thought');
    const create = (tag, attributes, parent = thought) => {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attributes)) set(node, key, value);
      parent.append(node); return node;
    };
    const starPath = 'M0 -90 24 -28 90 -28 38 12 55 76 0 39-55 76-38 12-90-28-24-28Z';
    const kinds = ['star', 'book', 'sum', 'constellation', 'bulb', 'plane'];
    let deck = [], last = '', current = '', start = 0, next = .5, parts = [], phase = 0, previousClock = 0;
    function choose() {
      if (!deck.length) {
        deck = kinds.slice();
        for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
        if (deck.at(-1) === last) [deck[0], deck[deck.length - 1]] = [deck.at(-1), deck[0]];
      }
      last = deck.pop(); return last;
    }
    function mountThought(name) {
      thought.replaceChildren(); parts = [];
      create('circle', {cx:650, cy:346, r:8, fill:'#f4ecd6', stroke:'none', opacity:.3});
      create('circle', {cx:675, cy:318, r:12, fill:'#f4ecd6', stroke:'none', opacity:.45});
      const group = create('g', {transform:'translate(625 150) scale(1.5)'});
      if (name === 'star') {
        parts.push(create('path', {d:'M-130 45 -10 6M-100 80 -30 50', opacity:.4}, group));
        parts.push(create('path', {d:starPath, transform:'scale(.68)'}, group));
      } else if (name === 'book') {
        parts.push(create('g', {}, group));
        create('path', {d:'M0-64Q-66-101-137-64V76Q-66 40 0 76Q66 40 137 76V-64Q66-101 0-64V76'}, parts[0]);
        for (const [x,y] of [[-105,-30],[-105,4],[34,-30],[34,4]]) parts.push(create('path', {d:`M${x} ${y}h66`, 'stroke-width':11, pathLength:1, 'stroke-dasharray':1, 'stroke-dashoffset':1}, parts[0]));
      } else if (name === 'sum') {
        const sums = [['7 × 3', '21'], ['8 + 5', '13'], ['12 ÷ 3', '4'], ['9 − 2', '7']];
        const sum = sums[Math.floor(Math.random() * sums.length)];
        const text = create('text', {x:0,y:26,'text-anchor':'middle',fill:'#f4ecd6',stroke:'none','font-family':'Segoe UI, sans-serif','font-size':125}, group);
        [sum[0], ' = ', sum[1]].forEach(word => { const span = create('tspan', {}, text); span.textContent = word; parts.push(span); });
      } else if (name === 'constellation') {
        const points = [[-135,45],[-55,-60],[50,10],[145,-75]];
        for (let i = 0; i < 3; i++) parts.push(create('path', {d:`M${points[i]}L${points[i+1]}`,opacity:.45,pathLength:1,'stroke-dasharray':1}, group));
        for (const [cx,cy] of points) create('circle', {cx,cy,r:13,fill:'#f4ecd6',stroke:'none'}, group);
      } else if (name === 'bulb') {
        parts.push(create('circle', {cx:0,cy:-10,r:110,fill:'#efdc9c',stroke:'none',opacity:0}, group));
        create('path', {d:'M-34 63V40C-98-12-61-90 0-90S98-12 34 40V63ZM-31 92H31M-19 118H19M-8 54V0L14-20'}, group);
      } else {
        parts.push(create('g', {}, group));
        create('path', {d:'M-95-45 105-90 55 90-8 24ZM-8 24 105-90'}, parts[0]);
        create('path', {d:'M-145 85Q-80 110-53 65',opacity:.4,'stroke-dasharray':'15 25'}, parts[0]);
      }
    }
    hoverMotion(host, trigger, (clock, activity, active) => {
      const dt = Math.max(0, clock - previousClock); previousClock = clock;
      phase += dt * 1.65 * activity;
      const top = [], bottom = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48, angle = u * Math.PI * 2 - .3;
        const resting = 724 - 36 * Math.sin(angle) - 30 * u;
        const flowing = 724 - 32 * Math.sin(angle - phase) - 30 * u;
        const y = resting + (flowing - resting) * activity, width = 25 + 15 * Math.sin(Math.PI * u) ** 2;
        top.push(`${(275+700*u).toFixed(2)},${(y-width/2).toFixed(2)}`);
        bottom.push(`${(275+700*u).toFixed(2)},${(y+width/2).toFixed(2)}`);
      }
      set(r.q('.wave'), 'd', 'M' + top.join('L') + 'L' + bottom.reverse().join('L') + 'Z');
      const blink = envelope(clock % 4.9, 3.1, 3.18, 3.25, 3.37) * activity;
      r.eyes.forEach(eye => set(eye, 'ry', 45 * (1 - .94 * blink)));
      set(r.q('.eyes'), 'transform', `translate(${Math.sin(clock*.9)*9*activity} ${-5*activity})`);
      set(r.actor, 'transform', `translate(0 ${Math.sin(clock*1.4)*2*activity-3*activity})`);
      const twitch = envelope(clock % 6.7, 4.9, 5.02, 5.4, 5.7) * Math.sin(clock * 20) * 2.5;
      r.ears.forEach((ear, i) => set(ear, 'transform', pivot(i ? 782 : 471, 466, (i ? -.8 : 1) * (1+twitch) * activity)));
      if (!activity) { thought.replaceChildren(); current=''; host.dataset.thought=''; next=.5; phase=0; return; }
      if (active && !current && clock >= next) { current=choose(); start=clock; mountThought(current); }
      const age = clock - start;
      const amount = current ? envelope(age, 0, .35, 3.1, 3.6) * activity : 0;
      set(thought, 'opacity', amount * .84);
      host.dataset.thought = current;
      if (current === 'star') set(parts[1], 'transform', `translate(${-60+120*smooth(.2,3,age)} ${15-40*smooth(.2,3,age)}) scale(.68)`);
      if (current === 'book') {
        const opened = envelope(age, .15, .8, 2.65, 3.35);
        set(parts[0], 'transform', `scale(${.12+.88*opened} 1)`);
        parts.slice(1).forEach((line,i) => set(line,'stroke-dashoffset',1-smooth(.85+i*.27,1.2+i*.27,age)));
      }
      if (current === 'sum') parts.forEach((part,i) => set(part,'opacity',smooth(.1+i*.65,.5+i*.65,age)));
      if (current === 'constellation') parts.forEach((part,i) => set(part,'stroke-dashoffset',1-smooth(.25+i*.6,.9+i*.6,age)));
      if (current === 'bulb') set(parts[0],'opacity',envelope(age,.7,1.4,2.5,3.1)*.12);
      if (current === 'plane') set(parts[0],'transform',`translate(${Math.sin(age*1.5)*45} ${Math.cos(age*1.5)*18}) rotate(${Math.sin(age)*9})`);
      if (age > 3.6 && current) { thought.replaceChildren(); current=''; next=clock+.8+Math.random()*.5; }
    });
  }


  function mountWibsworth(trigger) {
    if (!trigger || trigger.dataset.mascotReady) return;
    trigger.dataset.mascotReady = 'true';
    window.repoWibsworthMascot.mount(trigger.querySelector('.repo-wibsworth-icon'));
    trigger.addEventListener('click', () => window.repoWibsworth?.open());
  }
  window.repoHeaderMascots = Object.freeze({attachWibs, mountWibsworth});
  mountWibsworth(document.getElementById('repo-wibsworth-launch'));
})();

;
// repo-section-header.js
// One navigation layout for Wibs, Reparty and Account. Each owns its controls,
// so opening another section never moves a focused button out of its header.
(() => {
  'use strict';
  const icons = {
    collection: '<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="m17 5 3-1 3 15-3 1Z"/>',
    account: '<circle cx="12" cy="7" r="4"/><path d="M3 22v-3a9 9 0 0 1 18 0v3H3Z"/>',
    mute: '<path d="M3 9h5l6-6v18l-6-6H3Z"/><path class="repo-nav-waves" d="M18 8q5 4 0 8M21 4q9 8 0 16"/>',
    more: '<path d="m6 9 6 6 6-6"/>'
  };
  const muted = document.querySelector('[data-audio]'), muteButtons = [], wibsButtons = [], menus = [];
  const el = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
  let leafReady;
  function sproutMark() {
    const leaf = el('button', 'repo-sprout');
    leaf.type = 'button';
    leaf.title = 'Open Sprout';
    leaf.setAttribute('aria-label', 'Sprout');
    function prepare(event) {
      if (event?.pointerType === 'touch' || !matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
      leaf.removeEventListener('pointerenter', prepare);
      if (!leafReady) {
        const image = new Image();
        image.fetchPriority = event ? 'auto' : 'low';
        image.src = '/rc041-studio-55451db445ec924f-sprout-motion.webp';
        leafReady = image.decode().catch(error => { leafReady = null; throw error; });
      }
      leafReady.then(() => leaf.classList.add('motion-ready'), () => leaf.addEventListener('pointerenter', prepare));
    }
    leaf.addEventListener('pointerenter', prepare);
    if (!navigator.connection?.saveData) window.requestIdleCallback?.(() => {
      if (!document.hidden && leaf.isConnected && !leaf.classList.contains('motion-ready')) prepare();
    });
    return leaf;
  }
  document.querySelector('.repo-header-controls > [data-mascot-divider]')?.after(sproutMark());
  function button(name, kind, action) {
    const b = el('button', 'repo-section-button'); b.type = 'button'; b.dataset.nav = kind;
    b.setAttribute('aria-label', name); b.onclick = action;
    if (icons[kind]) b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[kind] + '</svg>';
    return b;
  }
  function syncMute() {
    const on = muted?.getAttribute('aria-pressed') === 'true';
    for (const b of muteButtons) {
      b.setAttribute('aria-label', on ? 'Unmute audio' : 'Mute audio');
      b.setAttribute('aria-pressed', String(on)); b.querySelector('.repo-nav-waves').style.opacity = on ? '0' : '1';
    }
  }
  function syncUnread(state = window.repoMessaging?.getState()) {
    const total = state?.unread || 0;
    for (const {button, badge} of wibsButtons) {
      const section = button.closest('.repo-section-nav').dataset.section;
      badge.hidden = !total || section === 'wibs'; badge.textContent = total > 99 ? '99+' : String(total);
      button.setAttribute('aria-label', section === 'wibs' ? 'Wibs' : total ? `Wibs, ${total} unread message${total === 1 ? '' : 's'}` : 'Open Wibs');
    }
  }
  function hideMenu(item) { if (item.menu.matches(':popover-open')) item.menu.hidePopover(); }
  window.addEventListener('keydown', event => {
    const item = menus.find(item => item.menu.matches(':popover-open'));
    if (event.key !== 'Escape' || !item) return;
    hideMenu(item); item.trigger.focus({preventScroll:true}); event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  document.addEventListener('close', () => menus.forEach(hideMenu), true);
  addEventListener('resize', () => menus.forEach(hideMenu));
  function create(section) {
    const nav = el('nav', 'repo-section-nav'); nav.setAttribute('aria-label', 'Repo Company'); nav.dataset.section = section;
    nav.append(button('Collection', 'collection', () => window.repoCollection.open()));
    const software = button('Wibsworth', 'wibsworth');
    const softwareIcon = el('span', 'repo-wibsworth-icon'); softwareIcon.setAttribute('aria-hidden', 'true'); software.append(softwareIcon);
    window.repoHeaderMascots.mountWibsworth(software); nav.append(software);
    const wibs = button(section === 'wibs' ? 'Wibs' : 'Open Wibs', 'wibs', () => {
      window.repoMessaging?.open(); window.accountMenu?.close({route:false});
    });
    const mascot = el('span', 'repo-wibs-icon'), badge = el('span', 'repo-section-unread');
    mascot.setAttribute('aria-hidden', 'true'); badge.setAttribute('aria-hidden', 'true'); badge.hidden = true;
    wibs.append(mascot, badge); window.repoHeaderMascots.attachWibs(mascot, wibs);
    wibsButtons.push({button:wibs, badge, section}); nav.append(wibs);
    const divider = el('span', 'repo-section-divider'); divider.setAttribute('aria-hidden', 'true'); nav.append(divider);
    nav.append(sproutMark());
    const reparty = button('Reparty', 'reparty', () => { window.repoReparty?.open(); window.accountMenu?.close({route:false}); });
    const tv = el('img', ''); tv.src = '/rc041-studio-9c009ec9a3ef1868-afterglow.svg'; tv.alt = ''; reparty.append(tv); nav.append(reparty);
    nav.append(button('Account', 'account', () => {
      window.repoMessaging?.close(); window.repoReparty?.close(); window.accountMenu?.open({tab:'profile'});
    }));
    const audio = button('Mute audio', 'mute', () => muted?.click()); muteButtons.push(audio); nav.append(audio);
    nav.querySelector(`[data-nav="${section}"]`)?.setAttribute('aria-current', 'page');
    if (section === 'reparty') {
      const menu = el('div', 'repo-section-menu'); menu.id = 'repo-reparty-header-menu'; menu.setAttribute('popover', 'auto'); menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Reparty options');
      const item = button('Audio & calls', 'audio-settings', () => { menu.hidePopover(); window.repoMedia?.openSettings(); });
      item.textContent = 'Audio & calls'; item.setAttribute('role', 'menuitem'); menu.append(item);
      const trigger = button('More options', 'more', () => {
        if (menu.matches(':popover-open')) { menu.hidePopover(); return; }
        const rect = trigger.getBoundingClientRect(); menu.style.top = rect.bottom + 8 + 'px'; menu.style.right = Math.max(12, innerWidth - rect.right) + 'px';
        menu.showPopover(); item.focus({preventScroll:true});
      });
      trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-controls', menu.id); trigger.setAttribute('aria-expanded', 'false');
      trigger.addEventListener('keydown', event => { if (event.key === 'ArrowDown') { event.preventDefault(); trigger.click(); } });
      menu.addEventListener('toggle', () => trigger.setAttribute('aria-expanded', String(menu.matches(':popover-open'))));
      menus.push({menu, trigger}); nav.append(trigger, menu);
    }
    syncMute(); syncUnread(); return nav;
  }
  if (muted) new MutationObserver(syncMute).observe(muted, {attributes:true, attributeFilter:['aria-pressed']});
  addEventListener('repo-messaging-state', event => syncUnread(event.detail));
  document.addEventListener('repo-workspace-view', () => syncUnread());
  window.repoSectionHeader = Object.freeze({create});
  const account = document.querySelector('#account-menu .account-header');
  if (account) {
    account.classList.add('repo-section-bar');
    const end = account.querySelector('.account-header-end');
    // Keep the original audio element for Account's existing state observer.
    const legacyAudio = end.querySelector('.account-audio'); legacyAudio.hidden = true;
    end.append(create('account'));
    const brand = account.querySelector('.account-back'); brand.classList.add('repo-section-brand');
    brand.replaceChildren(el('span', 'publisher-mark'), el('span', 'publisher-wordmark'));
  }
})();

;
// repo-messaging.js
(() => {
  'use strict';
  const account = window.repoAccount;
  if (!account || window.repoMessaging) return;
  const terminal = new Set(['ended', 'rejected']);
  const icons = {
    mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    message: '<path d="M20 11.5a8 8 0 0 1-8 8H5l-4 3v-11a9 9 0 0 1 18-1Z"/><path d="M6 9h8M6 13h5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    send: '<path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/>',
    phone: '<path d="m8 3 3 5-3 3a15 15 0 0 0 5 5l3-3 5 3-1 4C11 23 1 13 4 4Z"/>',
    video: '<rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 9 7-4v14l-7-4"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>'
  };
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function icon(name) {
    if(name==='mail'){const n=el('span','repo-wibs-icon');n.setAttribute('aria-hidden','true');return n;}
    const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    n.setAttribute('viewBox', '0 0 24 24'); n.setAttribute('aria-hidden', 'true');
    // Only fixed, developer-authored SVG strings reach this sink.
    n.innerHTML = icons[name] || icons.message;
    return n;
  }
  function button(label, glyph, cls, action) {
    const b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label);
    b.title = label; if (glyph) b.append(icon(glyph));
    if (action) b.addEventListener('click', action);
    return b;
  }
  const norm = v => String(v || '').toLowerCase();
  const ownName = () => norm(account.state.social?.username || account.state.character?.username);
  const revoked = new Set();
  const accepted = () => (account.state.social?.friends || []).filter(f => f.status === 'accepted' && !revoked.has(norm(f.username)));
  const friend = name => accepted().find(f => norm(f.username) === norm(name));
  const display = name => friend(name)?.display_name || friend(name)?.username || name;
  const initials = name => String(name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  function paintAvatar(node, username) {
    const name = display(username), avatar = friend(username)?.avatar;
    const key = JSON.stringify([name, avatar || null]);
    if (node.dataset.portraitKey === key) return;
    node.dataset.portraitKey = key; node.textContent = initials(name);
    window.repoProfilePhotos?.paint(node,username);
    if (!avatar || !window.repoAvatar?.draw) return;
    const canvas = el('canvas', 'repo-social-portrait'); canvas.width = canvas.height = 256;
    canvas.setAttribute('aria-hidden', 'true'); node.append(canvas);
    window.repoAvatar.draw(canvas, avatar).catch(() => canvas.remove());
  }
  const timestamp = value => { const n = Number(value); return n && n < 1e12 ? n * 1000 : n; };
  const time = value => new Date(timestamp(value)).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const date = value => new Date(timestamp(value)).toLocaleDateString([], {day: 'numeric', month: 'long'});
  let userId = account.state.user?.id || null, epoch = 0, selection = '', selectionEpoch = 0;
  let inbox = [], messages = [], draftIds = new Map(), drafts = new Map(), gifIds = new Map(), unread = 0, communityUnread = 0, initialized = false;
  let selectedRead = 0, peerRead = 0, hasOlder = false, listSignature = '', sending = false, loading = false;
  let timer, inboxAt = 0, inboxArchiveAt = 0, inboxPageCursor = null, messageAt = 0, signalAt = 0, heartbeatAt = 0, polling = false;
  let call = null, callOwned = false, callEpoch = 0, pc = null, stream = null, remoteStream = null;
  let signalCursor = 0, queuedIce = [], signalQueue = Promise.resolve(), offered = false;
  let connectedAt = 0, lastCallContact = 0, connectionTimer, callBusy = false, callBusyRevision = 0, micMuted = false, cameraOff = false;
  let opener = null, callOpener = null, toastTimer, callEndTimer, previousEvent = '';
  const messageRevisions=new Map();
  let portalVisible = document.documentElement.dataset.repoPortalVisible !== 'false', pageSuspended = false, pollRevision = 0;
  let notificationBuffer = null, notificationBufferLoading = false;
  let notificationAudio = null, audioUnlocked = false, lastChime = 0;
  const soundedMessages=new Set(),seenThreads=new Map();
  let friendRefreshAt = 0, socialSnapshot = account.state.social;
  const requests = new Set();

  const launch = button('Messages', 'mail', 'repo-message-launch', () => open());
  const launchCount = el('span', 'repo-message-count'); launchCount.hidden = true; launchCount.setAttribute('aria-hidden', 'true');
  launch.setAttribute('aria-haspopup', 'dialog'); launch.setAttribute('aria-controls', 'repo-messages');
  launch.append(launchCount); launch.hidden = !userId;
  window.repoHeaderMascots?.attachWibs(launch.querySelector('.repo-wibs-icon'), launch);
  const drawer = el('dialog', 'repo-messages'); drawer.id = 'repo-messages';
  drawer.setAttribute('aria-labelledby', 'repo-messages-title');
  const head = el('header', 'repo-messages-head');
  const heading = el('div');
  const title = el('h2', '', 'Messages'); title.id = 'repo-messages-title'; heading.append(title);
  const closeButton = button('Close messages', 'close', 'repo-social-icon', close);
  head.append(heading, closeButton);
  const body = el('div', 'repo-messages-body'), aside = el('aside', 'repo-message-sidebar');
  const searchLabel = el('label', 'repo-message-search'); searchLabel.append(icon('search'));
  const search = el('input'); search.type = 'search'; search.placeholder = 'Find a friend'; search.setAttribute('aria-label', 'Find a friend');
  searchLabel.append(search);
  const friendList = el('div', 'repo-message-friends'); friendList.setAttribute('aria-label', 'Conversations');
  const onlyFriends = el('p', 'repo-message-private', 'A space for accepted friends.');
  const moreConversations = el('button', 'repo-social-text-button', 'Load older conversations'); moreConversations.type = 'button'; moreConversations.hidden = true;
  moreConversations.onclick = async () => { moreConversations.disabled = true; try { await loadInboxArchive(inboxPageCursor); renderFriends(); } catch (error) { feedback.textContent = safeError(error); } finally { moreConversations.disabled = false; } };
  aside.append(searchLabel, friendList, moreConversations);
  const conversation = el('section', 'repo-message-conversation');
  const conversationHead = el('header', 'repo-conversation-head');
  const back = button('All conversations', 'back', 'repo-social-icon repo-message-back', () => { drawer.classList.remove('has-conversation'); search.focus(); });
  const peerAvatar = el('span', 'repo-social-avatar'), peerInfo = el('div', 'repo-peer-info');
  const peerName = el('h3'), peerStatus = el('p'); peerInfo.append(peerName, peerStatus);
  const voice = button('Start voice call', 'phone', 'repo-social-icon', () => window.repoVoice?.getState().enabled ? window.repoVoice.startPrivate(selection) : startCall('audio'));
  const video = button('Start video call', 'video', 'repo-social-icon', () => startCall('video'));
  voice.hidden = video.hidden = true;
  conversationHead.append(back, peerAvatar, peerInfo, voice, video);
  const historyWrap = el('div', 'repo-message-history-wrap'), history = el('div', 'repo-message-history');
  history.setAttribute('role', 'log'); history.setAttribute('aria-label', 'Message history'); history.setAttribute('aria-live', 'polite'); history.setAttribute('aria-relevant', 'additions'); history.tabIndex = 0;
  const older = el('button', 'repo-message-older', 'Earlier messages'); older.type = 'button'; older.onclick = () => loadMessages(true);
  const jump = button('Scroll to newest messages', 'down', 'repo-message-jump', () => { history.scrollTop = history.scrollHeight; jump.hidden = true; }); jump.hidden = true;
  historyWrap.append(history, jump);
  const feedback = el('p', 'repo-message-feedback'); feedback.setAttribute('role', 'status');
  const composer = el('form', 'repo-message-composer');
  const input = el('textarea'); input.rows = 1; input.maxLength = 4000; input.placeholder = 'Write a message…'; input.setAttribute('aria-label', 'Message');
  const send = button('Send message', 'send', 'repo-message-send'); send.type = 'submit';
  composer.append(input, send);
  const composerHint = el('p', 'repo-composer-hint', 'Enter to send · Shift + Enter for a new line');
  const empty = el('div', 'repo-conversation-empty'); empty.append(icon('mail'), el('h3', '', 'Messages'), el('p', '', 'Choose a friend.'));
  conversation.append(empty, conversationHead, historyWrap, feedback, composer, composerHint);
  body.append(aside, conversation); drawer.append(head, body); document.body.append(drawer);

  const typing=window.repoChatTyping?.mount({form:composer,input,context:()=>({user:userId,target:selection,visible:drawer.open&&portalVisible&&drawer.dataset.communityView!=='community'&&!!friend(selection)}),send:(target,active)=>api('typing',{username:target,active})});
  const chatScroll=window.repoChatScroll?.mount(history);
  const extras = window.repoChatExtras?.mount({drawer,composer,history,feedback,api,context:()=>({selection,userId}),replaceMessage:message=>{const i=messages.findIndex(m=>m.id===message.id);if(i<0)messages.push(message);else messages[i]=message;renderMessages();inboxAt=0;}});
  const gifPicker=window.repoChatExtras.createGifPicker(drawer,text=>sendText(text,true),id=>window.repoChatExtras.insertEmote(input,id));
  const gifButton=button('Emotes and GIFs',null,'repo-gif-button',()=>gifPicker.choose(gifButton));gifButton.append(window.repoChatExtras.emote('wibs-wave'));gifButton.setAttribute('aria-haspopup','dialog');composer.insertBefore(gifButton,send);
  const toast = el('div', 'repo-message-toast'); toast.setAttribute('role', 'status'); toast.setAttribute('popover', 'manual');
  const toastOpen = button('Open message', null, 'repo-toast-content');
  const toastAvatar = el('span', 'repo-social-avatar'), toastCopy = el('span'), toastName = el('b'), toastText = el('span');
  toastCopy.append(toastName, toastText); toastOpen.append(toastAvatar, toastCopy);
  toast.append(toastOpen, button('Dismiss notification', 'close', 'repo-social-icon', hideToast)); document.body.append(toast);

  const callPanel = el('dialog', 'repo-call'); callPanel.id = 'repo-call'; callPanel.setAttribute('aria-labelledby', 'repo-call-name');
  const callTop = el('div', 'repo-call-top'); callTop.append(el('span', 'repo-social-eyebrow', 'REPO COMPANY / TOGETHER'), button('Minimize call', 'down', 'repo-social-icon', minimizeCall));
  const remoteVideo = el('video', 'repo-call-remote'); remoteVideo.autoplay = true; remoteVideo.playsInline = true;
  const remoteAudio = el('audio'); remoteAudio.autoplay = true;
  const localVideo = el('video', 'repo-call-local'); localVideo.autoplay = true; localVideo.playsInline = true; localVideo.muted = true;
  const callIdentity = el('div', 'repo-call-identity'), callAvatar = el('span', 'repo-call-avatar');
  const callName = el('h2'); callName.id = 'repo-call-name';
  const callStatus = el('p', 'repo-call-status'); callStatus.setAttribute('role', 'status');
  callIdentity.append(callAvatar, callName, callStatus);
  const callFeedback = el('p', 'repo-call-feedback'); callFeedback.setAttribute('role', 'status');
  const callActions = el('div', 'repo-call-actions');
  const accept = button('Answer call', 'phone', 'repo-call-control is-accept', acceptCall); accept.append(el('span', '', 'Answer'));
  const mic = button('Mute microphone', 'mic', 'repo-call-control', toggleMic); mic.append(el('span', '', 'Microphone'));
  const camera = button('Turn camera off', 'video', 'repo-call-control', toggleCamera); camera.append(el('span', '', 'Camera'));
  const end = button('End call', 'phone', 'repo-call-control is-end', () => endCall(call?.status === 'ringing' && norm(call.callee) === ownName() ? 'reject' : 'end')); end.append(el('span', '', 'End call'));
  const retryAudio = el('button', 'repo-call-audio-retry', 'Enable call audio'); retryAudio.type = 'button'; retryAudio.hidden = true;
  retryAudio.onclick = () => { remoteAudio.play().then(() => { retryAudio.hidden = true; }).catch(() => {}); };
  callActions.append(accept, mic, camera, end);
  callPanel.append(remoteVideo, remoteAudio, localVideo, callTop, callIdentity, callFeedback, retryAudio, callActions); document.body.append(callPanel);
  const callChip = button('Return to call', 'phone', 'repo-call-chip', showCall); callChip.hidden = true; const chipLabel = el('span'); callChip.append(chipLabel); document.body.append(callChip);

  function safeError(error, fallback = 'Something went wrong. Please try again.') {
    if (error?.name === 'AbortError' || error?.stale) return '';
    return String(error?.message || fallback).slice(0, 240);
  }
  function messagingState() {
    const hosted = window.repoVoice?.getState();
    return {open: drawer.open, unread: Math.min(999, unread + communityUnread), callActive: !!hosted?.callActive || (!!call && !terminal.has(call.status)), callStatus: hosted?.callStatus || call?.status || '', incomingCall: !!hosted?.incomingCall || (call?.status === 'ringing' && norm(call.callee) === ownName())};
  }
  function announce() {
    const state = messagingState();
    const signature = JSON.stringify(state);
    if (signature !== previousEvent) { previousEvent = signature; dispatchEvent(new CustomEvent('repo-messaging-state', {detail: state})); }
    const total = unread + communityUnread;
    launchCount.hidden = !total; launchCount.textContent = total > 99 ? '99+' : String(total);
    launch.setAttribute('aria-label', total ? `Wibs, ${total} unread message${total === 1 ? '' : 's'}` : 'Open Wibs');
    launch.removeAttribute('title'); launch.setAttribute('aria-expanded', String(drawer.open));
  }
  async function api(route, payload, valid = () => true) {
    const revision = epoch, identity = userId;
    if (!identity) throw new Error('Sign in to use messages.');
    const {data: {session}} = await account.db.auth.getSession();
    if (revision !== epoch || userId !== identity || session?.user?.id !== identity || !valid()) throw Object.assign(new Error('Your account changed. Sign in again.'), {stale: true});
    const controller = new AbortController(); requests.add(controller);
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('/api/social/' + route, {method: payload === undefined ? 'GET' : 'POST', cache: 'no-store', credentials: 'same-origin', signal: controller.signal, headers: {Authorization: 'Bearer ' + session.access_token, ...(payload === undefined ? {} : {'Content-Type': 'application/json'})}, ...(payload === undefined ? {} : {body: JSON.stringify(payload)})});
      const result = await response.json();
      if (revision !== epoch || identity !== userId || !valid()) throw Object.assign(new Error('Account changed.'), {stale: true});
      if (!response.ok) {
        const error = Object.assign(new Error(result.error || 'Messages are temporarily unavailable.'), {status: response.status});
        if (response.status === 401) disposeCall('Sign in again to continue your call.');
        throw error;
      }
      return result;
    } catch (error) {
      if (revision !== epoch) throw Object.assign(new Error('Account changed.'), {stale: true});
      if (error.name === 'AbortError') throw new Error('Connection timed out. Please try again.');
      throw error;
    } finally { clearTimeout(timeout); requests.delete(controller); }
  }
  function mountLaunch() {
    const accountDialog = document.getElementById('account-menu');
    const accountButton = document.querySelector('.account [data-note="Account"]');
    const gameControls=document.querySelector('#repo-web-game[open] .repo-web-game-controls') || document.querySelector('#legacy-feature[open]>header');
    const destination = gameControls || accountButton?.parentElement;
    if (destination === accountButton?.parentElement && destination) {
      const anchor = destination.querySelector('[data-mascot-divider]') || accountButton;
      if (launch.parentElement !== destination || launch.nextElementSibling !== anchor) destination.insertBefore(launch, anchor);
    } else if (destination && launch.parentElement !== destination) destination.append(launch);
    launch.classList.toggle('is-account', !!accountDialog?.open);
    const callDestination = drawer.open ? head : gameControls || (accountDialog?.open && accountDialog.querySelector('.account-header-end')) || destination || document.body;
    if (callChip.parentElement !== callDestination && callDestination) callDestination.append(callChip);
    callChip.classList.toggle('is-account', !!accountDialog?.open || drawer.open);
  }
  const mountObserver = new MutationObserver(mountLaunch);
  mountObserver.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['open']});
  mountLaunch();
  let releaseRoyalChat=null;
  function open(name, options = {}) {
    if(releaseRoyalChat)close();
    if (!userId) { window.accountMenu?.open({tab: 'profile'}); return; }
    if(!options.workspace&&window.repoWorkspace?.transition('wibs',()=>open(name,options)))return;
    const intro = window.repoRoutes?.shouldPlayIntro();
    window.repoWorkspace?.select(options.workspace||'wibs');
    window.repoReparty?.close();
    window.repoRoutes?.enter('wibs');
    const opening = !drawer.open;
    if (!drawer.open) { opener = document.activeElement; drawer.showModal(); inboxArchiveAt = 0; }
    if (name) select(name); else { renderFriends(); if (!selection) search.focus(); }
    window.repoCommunity?.show(name ? 'dm' : 'community');
    if (opening && intro && options.intro !== false) window.repoWibsIntro?.play(drawer);
    if (callPanel.open) { callPanel.close(); callPanel.showModal(); }
    announce(); inboxAt = 0; tick();
  }
  function close() {
    if(releaseRoyalChat){
      const finish=releaseRoyalChat;releaseRoyalChat=null;
      typing?.stop();finish();announce();return;
    }
    if (!drawer.open) return;
    window.repoWibsIntro?.stop();
    window.repoRoutes?.leave(drawer.dataset.workspaceView==='wibsworth'?'wibsworth':'wibs');
    drawer.close(); if(window.repoWebGame?.active)window.repoWebGame.focus();else if(opener?.isConnected)opener.focus(); announce();
  }
  drawer.addEventListener('cancel', e => { if(e.target!==drawer)return;e.preventDefault(); close(); });
  drawer.addEventListener('click', e => { if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) close(); });
  drawer.addEventListener('close', announce);
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-message-player]');
    if(!b)return;
    e.preventDefault();
    const name=b.dataset.messagePlayer;
    if(b.closest('.rf-page,.player-profile')&&userId&&!drawer.open&&window.RoyalFriends?.chat){
      releaseRoyalChat=window.RoyalFriends.chat({button:b,drawer,conversation,history,input,composer,friend:friend(name),close});
      if(releaseRoyalChat){select(name);inboxAt=0;announce();tick();return}
    }
    open(name);
  });
  function renderFriends() {
    const term = norm(search.value), friends = accepted().filter(f => norm(f.username + ' ' + (f.display_name || '')).includes(term));
    const entries = friends.map(f => ({f, thread: inbox.find(c => norm(c.username) === norm(f.username))}));
    entries.sort((a, b) => Number(b.thread?.lastMessage?.createdAt || 0) - Number(a.thread?.lastMessage?.createdAt || 0) || Number(b.f.online) - Number(a.f.online) || a.f.username.localeCompare(b.f.username));
    const signature = JSON.stringify([selection, entries, term]);
    if (signature === listSignature) return; listSignature = signature; friendList.replaceChildren();
    for (const {f, thread} of entries) {
      const name = f.display_name || f.username;
      const item = button(`Message ${name}`, null, 'repo-message-friend', () => select(f.username));
      item.dataset.username = f.username; item.setAttribute('aria-current', String(norm(f.username) === norm(selection)));
      const avatar = el('span', 'repo-social-avatar'); paintAvatar(avatar, f.username); avatar.classList.toggle('is-online', !!f.online);
      const copy = el('span', 'repo-message-friend-copy'), row = el('span', 'repo-message-friend-title'); row.append(el('b', '', name));
      if (thread?.lastMessage) row.append(el('time', '', time(thread.lastMessage.createdAt)));
      copy.append(row, el('span', 'repo-message-preview', thread?.lastMessage ? ((norm(thread.lastMessage.sender) === ownName() ? 'You: ' : '') + window.repoChatExtras.preview(thread.lastMessage.text)) : f.online ? 'Online · Say hello' : 'Start a conversation'));
      item.append(avatar, copy);
      if (thread?.unread) item.append(el('span', 'repo-message-count', thread.unread > 99 ? '99+' : String(thread.unread)));
      friendList.append(item);
    }
    if (!entries.length) {
      const emptyFriends = el('div', 'repo-message-no-friends'); emptyFriends.append(el('h3', '', term ? 'No matches.' : 'Your people, right here.'), el('p', '', term ? 'Try another name.' : 'Add a friend from your account to start a private conversation.'));
      if (!term) { const b = el('button', 'repo-social-text-button', 'Find friends →'); b.type = 'button'; b.onclick = () => { close(); window.accountMenu?.open({tab: 'friends'}); }; emptyFriends.append(b); }
      friendList.append(emptyFriends);
    }
    updatePeer();
  }
  search.addEventListener('input', renderFriends);
  function updatePeer() {
    const f = friend(selection); const available = !!f;
    conversation.classList.toggle('has-peer', available);
    if (!available) { selection = ''; return; }
    peerName.textContent = f.display_name || f.username; paintAvatar(peerAvatar, f.username); peerAvatar.classList.toggle('is-online', !!f.online);
    peerStatus.textContent = f.online ? (f.current_game ? 'Playing ' + ({craftydd: 'Craftydd', kure: 'KURE', morogue: 'Morogue', moratales: 'Moratales', manager: 'Velmora Manager', 'comp-run': 'COMP-RUN'}[f.current_game] || 'a game') : 'Online') : 'Offline';
    voice.disabled = video.disabled = !initialized || !callsEnabled || !!call || callBusy || loading;
    voice.hidden = video.hidden = !initialized || !callsEnabled;
    if (window.repoVoice?.getState().enabled) {
      voice.hidden = false;
      voice.disabled = !initialized || !!call || callBusy || loading || !window.repoVoice.getState().available || window.repoVoice.getState().callActive;
    }
    voice.title = video.title = call ? 'A call is already in progress' : '';
    input.disabled = send.disabled = gifButton.disabled = !available || sending || loading;
  }
  let callsEnabled = false;
  async function select(name) {
    if (!friend(name)) { feedback.textContent = 'Only accepted friends can message each other.'; return; }
    window.repoCommunity?.show('dm');
    if (selection) drafts.set(norm(selection), input.value);
    typing?.reset();extras?.clear(); gifPicker.clear(); selection = friend(name).username; const revision = ++selectionEpoch;
    messages = []; selectedRead = peerRead = 0; hasOlder = false; loading = true;
    input.value = drafts.get(norm(selection)) || ''; resizeComposer();
    feedback.textContent = 'Loading your conversation…'; drawer.classList.add('has-conversation');
    imageDraft?.clear();messageRevisions.clear();renderFriends(); renderMessages(true); updatePeer();
    try { await loadMessages(false, revision); if (revision === selectionEpoch) input.focus(); }
    finally { if (revision === selectionEpoch) { loading = false; updatePeer(); } }
  }
  async function loadMessages(before = false, expected = selectionEpoch) {
    const name = selection; if (!name || !userId) return;
    const suffix = before && messages.length ? '&before=' + messages[0].id : '';
    const height = history.scrollHeight, scroll = history.scrollTop;
    older.disabled = true;
    try {
      const result = await api('messages?username=' + encodeURIComponent(name) + suffix);
      if (expected !== selectionEpoch || selection !== name) return;
      if(!before)typing?.update(result);else chatScroll?.pause();
      if(!before){const previous=seenThreads.get(norm(name)),latest=Math.max(0,...result.messages.map(m=>m.id));if(previous!==undefined){const incoming=result.messages.filter(m=>m.id>previous&&norm(m.sender)!==ownName()).at(-1);if(incoming)notificationSound('dm:'+incoming.id);}seenThreads.set(norm(name),Math.max(previous||0,latest));}
      if (before) messages = [...result.messages.filter(m => !messages.some(n => n.id === m.id)), ...messages]; else messages = result.messages;
      hasOlder = !!result.hasMore; selectedRead = Number(result.readThrough || 0); peerRead = Number(result.peerReadThrough || 0); if (!before) loading = false;
      renderMessages(!before); if (before) history.scrollTop = scroll + history.scrollHeight - height;
      feedback.textContent = ''; messageAt = Date.now(); markRead();
    } catch (e) { if (expected === selectionEpoch) { if (!invalidateConversation(name, e)) feedback.textContent = safeError(e); } }
    finally { older.disabled = false; }
  }
  function renderMessages(bottom = false) {
    const nearBottom = history.scrollHeight - history.scrollTop - history.clientHeight < 100;
    const previousHeight = history.scrollHeight, previousScroll = history.scrollTop;
    const existingIds = new Set(Array.from(history.querySelectorAll('[data-message-id]'), n => n.dataset.messageId));
    history.replaceChildren(); older.hidden = !hasOlder; history.append(older);
    if (!messages.length && !loading) { const welcome = el('div', 'repo-thread-welcome'); welcome.append(el('span', 'repo-social-avatar', initials(display(selection))), el('h3', '', 'Say hello to ' + display(selection) + '.'), el('p', '', 'Just the two of you. Your conversation starts here.')); history.append(welcome); }
    let previousDay = '', previousMessage = null, previousRow = null;
    for (const message of messages) {
      const day = date(message.createdAt), grouped = previousMessage && norm(previousMessage.sender) === norm(message.sender) && day === previousDay && timestamp(message.createdAt) >= timestamp(previousMessage.createdAt) && timestamp(message.createdAt) - timestamp(previousMessage.createdAt) < 300000;
      if (day !== previousDay) { history.append(el('div', 'repo-message-day', day)); previousDay = day; }
      const own = norm(message.sender) === ownName(), row = el('div', 'repo-message-row' + (own ? ' is-own' : ''));
      row.dataset.messageId = String(message.id);
      row.title = new Date(timestamp(message.createdAt)).toLocaleString();
      if (grouped) { row.classList.add('is-continuation'); previousRow.classList.add('has-continuation'); }
      if (!existingIds.has(String(message.id))) row.classList.add('is-new');
      const bubble = el('div', 'repo-message-bubble'), meta = el('div', 'repo-message-meta');window.repoChatExtras.renderText(bubble,message.text,'dm:'+message.id);
      meta.append(el('time', '', time(message.createdAt)));
      if (own) { const receipt = el('span', 'repo-message-receipt', message.id <= peerRead ? 'Seen' : 'Sent'); receipt.prepend(icon('check')); meta.append(receipt); }
      row.append(bubble, meta); history.append(row); extras?.decorate(row,message);
      previousMessage = message; previousRow = row;
    }
    if (bottom || nearBottom) { history.scrollTop = history.scrollHeight; jump.hidden = true;chatScroll?.follow(); }
    else { history.scrollTop = previousScroll; if (history.scrollHeight > previousHeight) jump.hidden = false; }
  }
  let reading = false;
  const viewingConversation = () => drawer.open && !drawer.hasAttribute('data-wibs-opening') && portalVisible && !document.hidden && !!conversation.getClientRects().length;
  async function markRead() {
    if (reading || !viewingConversation() || !selection || !messages.length || history.scrollHeight - history.scrollTop - history.clientHeight > 100) return;
    const last = Number(messages[messages.length - 1].id), name = selection, revision = selectionEpoch;
    if (last <= selectedRead) return;
    reading = true;
    try { const result = await api('read', {username: name, messageId: last}); if (revision !== selectionEpoch) return; selectedRead = Number(result.readThrough || last); const thread = inbox.find(c => norm(c.username) === norm(name)); if (thread) { unread = Math.max(0, unread - Number(thread.unread || 0)); thread.unread = 0; } renderFriends(); announce(); }
    catch (_) {} finally { reading = false; }
  }
  function resizeComposer() { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; }
  input.addEventListener('input', () => { if (selection) { drafts.set(norm(selection), input.value); draftIds.delete(norm(selection)); } resizeComposer(); });
  const imageDraft=window.repoChatImages?.mount({form:composer,input,send,feedback,context:()=>({user:userId,scope:'dm',target:selection}),onChange:()=>draftIds.delete(norm(selection))});
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); } });
  composer.addEventListener('submit', e => {e.preventDefault();sendText(input.value.trim());});
  async function sendText(text,keepDraft=false) {
    typing?.stop();
    const name = selection, revision = selectionEpoch, auth=epoch;
    if ((!text && !(imageDraft?.has()&&!keepDraft)) || !friend(name) || sending) return;
    const keys=keepDraft?gifIds:draftIds,key=keepDraft?norm(name)+':'+text:norm(name),clientId=keys.get(key)||crypto.randomUUID();keys.set(key,clientId);
    sending = true; updatePeer(); feedback.textContent = 'Sending…';
    try {
      const content=keepDraft?text:await imageDraft?.prepare(text,clientId)||text;
      const result = await api('messages', {username: name, text:content, clientId});
      keys.delete(key);if(!keepDraft)drafts.delete(key);
      if (revision !== selectionEpoch) return;
      if (!messages.some(m => m.id === result.message.id)) messages.push(result.message);
      if(!keepDraft){imageDraft?.clear();input.value = ''; resizeComposer();}
      renderMessages(true); feedback.textContent = ''; inboxAt = 0;
    } catch (error) { if (revision === selectionEpoch && !invalidateConversation(name, error)) feedback.textContent = safeError(error) + (keepDraft?' Choose the GIF again to retry.':' Your message is still here; press Send to retry.'); }
    finally { if(auth===epoch){sending = false; updatePeer(); if (revision === selectionEpoch) input.focus();} }
  }
  history.addEventListener('scroll', () => { if (history.scrollHeight - history.scrollTop - history.clientHeight < 100) { jump.hidden = true; markRead(); } });

  function showToast(thread) {
    if (!thread?.lastMessage) return;
    notificationSound((thread.channel?'community:':'dm:')+thread.lastMessage.id);
    if (!thread.channel && viewingConversation() && norm(selection) === norm(thread.username)) return;
    if (thread.channel && window.repoCommunity?.isReading(thread.channel)) return;
    if (!portalVisible && document.documentElement.dataset.repoLauncher === 'true') {
      // Sound has its own background-capable bridge. Keep the visual preview
      // silent so one message cannot play two notification sounds.
      dispatchEvent(new CustomEvent('repo-message-notification',{detail:{id:thread.lastMessage.id,username:thread.username,channel:thread.channel||'',name:thread.channel?'#'+thread.channelName+' · '+(thread.display||thread.username):display(thread.username),text:window.repoChatExtras.preview(thread.lastMessage.text).slice(0,160),volume:0}}));return;
    }
    if (document.hidden || !portalVisible) return;
    const name = thread.channel ? '#'+thread.channelName+' · '+(thread.display||thread.username) : display(thread.username); toastName.textContent = name; toastText.textContent = window.repoChatExtras.preview(thread.lastMessage.text);
    paintAvatar(toastAvatar, thread.username); toastOpen.onclick = () => { hideToast(); if(thread.channel)window.repoCommunity?.openChannel(thread.channel);else open(thread.username); };
    const anchor=launch.getBoundingClientRect();toast.style.left=Math.max(12,Math.min(innerWidth-332,anchor.right-320))+'px';toast.style.top=Math.max(12,anchor.bottom+10)+'px';
    try { toast.showPopover(); } catch (_) { return; }
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 6500);
  }
  function hideToast() { clearTimeout(toastTimer); try { toast.hidePopover(); } catch (_) {} }
  function refreshFriends() {
    if (!userId || Date.now() - friendRefreshAt < 5000) return Promise.resolve();
    friendRefreshAt = Date.now(); return account.refreshSocial().catch(() => {});
  }
  function invalidateConversation(name, error) {
    if (![403, 404].includes(error.status)) return false;
    extras?.clear(); revoked.add(norm(name));
    const old = inbox.find(c => norm(c.username) === norm(name)); unread = Math.max(0, unread - Number(old?.unread || 0));
    inbox = inbox.filter(c => norm(c.username) !== norm(name));
    if (norm(selection) === norm(name)) {
      selection = ''; selectionEpoch++; messages = []; history.replaceChildren(); input.value = ''; feedback.textContent = ''; loading = false;
      empty.lastElementChild.textContent = 'This conversation is no longer available. Only accepted friends can contact each other.';
    }
    if (call && norm(callPeer()) === norm(name)) endCall('end', 'Calls are available to accepted friends only.');
    renderFriends(); announce(); refreshFriends(); return true;
  }
  function unlockNotificationAudio(event) {
    if (!event.isTrusted) return;
    audioUnlocked = true;
    const preferences = window.dashboardAudio?.preferences();
    if (!preferences || preferences.muted || !preferences.effects) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!notificationAudio && Audio) notificationAudio = new Audio();
      notificationAudio?.resume().catch(() => {});
      if(notificationAudio&&!notificationBuffer&&!notificationBufferLoading){notificationBufferLoading=true;fetch('/audio/wibs-message-notification.mp3').then(r=>r.arrayBuffer()).then(b=>notificationAudio.decodeAudioData(b)).then(b=>{notificationBuffer=b;}).catch(()=>{}).finally(()=>{notificationBufferLoading=false;});}
    } catch (_) {}
  }
  function notificationSound(key) {
    const preferences = window.dashboardAudio?.preferences();
    if (!key && call?.id) key = 'call:'+call.id;
    if (document.documentElement.dataset.repoNativeMessageSound === 'true' && typeof key === 'string') {
      dispatchEvent(new CustomEvent('repo-message-sound',{detail:{key,volume:preferences&&!preferences.muted?Number(preferences.effects)||0:0}}));return;
    }
    if(typeof key==='string'){if(soundedMessages.has(key))return;soundedMessages.add(key);if(soundedMessages.size>300)soundedMessages.delete(soundedMessages.values().next().value);}
    if (!audioUnlocked || !notificationAudio || notificationAudio.state !== 'running' || !preferences || preferences.muted || !preferences.effects || Date.now() - lastChime < Math.max(2000,(notificationBuffer?.duration||0)*1000)) return;
    if(!notificationBuffer)return;
    lastChime=Date.now();
    try{const source=notificationAudio.createBufferSource(),gain=notificationAudio.createGain();source.buffer=notificationBuffer;gain.gain.value=Math.min(1,Math.max(0,preferences.effects))*.24;source.connect(gain);gain.connect(notificationAudio.destination);source.start();source.onended=()=>{source.disconnect();gain.disconnect();};}catch{}
  }
  addEventListener('pointerdown', unlockNotificationAudio, {capture: true});
  addEventListener('keydown', unlockNotificationAudio, {capture: true});
  // One delivery per poll. A late-loading community bundle can still consume
  // the first result, but never a result from another account or lifecycle.
  let pendingCommunity = null;
  function takeCommunityInbox(id) {
    const pending = pendingCommunity;
    if (!pending || id !== userId || pending.epoch !== epoch || pending.poll !== pollRevision) return;
    pendingCommunity = null;
    return pending.response;
  }
  async function refreshInbox() {
    const revision = epoch, request = api('inbox?limit=50&community=1');
    pendingCommunity = {
      epoch, poll: pollRevision,
      response: request.then(value => value.community, error =>
        error.stale || [401, 403, 409].includes(error.status) ? false : null)
    };
    // Let both modules finish handling account and page lifecycle events first.
    queueMicrotask(() => window.repoCommunity?.pollInbox?.());
    const result = await request;
    if (revision !== epoch || pageSuspended) return;
    const previous = inbox;
    const newest = result.conversations || [], newestIds = new Set(newest.map(c => c.id));
    inbox = result.hasMore ? [...newest, ...previous.filter(c => !newestIds.has(c.id) && friend(c.username))] : newest;
    if (result.hasMore && (!initialized || (drawer.open && Date.now() - inboxArchiveAt >= 60000))) {
      await loadInboxArchive(result.nextCursor);
      if (revision !== epoch) return;
      inboxArchiveAt = Date.now();
    } else if (!result.hasMore) { inboxPageCursor = null; moreConversations.hidden = true; }
    callsEnabled = !!result.iceConfigured;
    unread = Number.isFinite(Number(result.totalUnread)) ? Math.max(0, Number(result.totalUnread)) : inbox.reduce((n, c) => n + Number(c.unread || 0), 0);
    if (initialized) {
      const newThread = inbox.find(c => c.lastMessage && norm(c.lastMessage.sender) !== ownName() && c.unread && Number(c.lastMessage.id) > Number(previous.find(p => p.id === c.id)?.lastMessage?.id || 0));
      if (newThread) showToast(newThread);
    }
    initialized = true; renderFriends(); announce();
    const incoming = result.call;
    if (incoming && !terminal.has(incoming.status)) {
      if (!call) { call = incoming; callOwned = false; callEpoch++; lastCallContact = Date.now(); renderCall(); if (incoming.status === 'ringing' && norm(incoming.callee) === ownName()) { notificationSound(); showCall(); } }
      else if (call.id === incoming.id) { try { await applyCall(incoming); } catch (e) { await failCall(e); } }
    } else if (call && !callOwned && !terminal.has(call.status)) disposeCall('Call ended.');
  }
  async function loadInboxArchive(cursor) {
    const revision = epoch;
    // Large friend lists are paged in bounded batches so opening chat cannot
    // exhaust the service rate limit. Further history has an explicit control.
    for (let page = 0; cursor && page < 5; page++) {
      const result = await api('inbox?limit=50&before=' + cursor);
      if (revision !== epoch) return;
      const additions = result.conversations || [], ids = new Set(additions.map(c => c.id));
      inbox = [...inbox.filter(c => !ids.has(c.id)), ...additions];
      cursor = result.hasMore && result.nextCursor !== cursor ? result.nextCursor : null;
    }
    inboxPageCursor = cursor; moreConversations.hidden = !cursor;
  }

  const callPeer = () => call && (norm(call.caller) === ownName() ? call.callee : call.caller);
  function mediaError(error) {
    return ({NotAllowedError: 'Microphone or camera permission was not granted. You can allow access in your browser or Windows settings and call again.', NotFoundError: 'No microphone or camera was found. Connect a device and try again.', NotReadableError: 'Your microphone or camera is being used by another app. Close it there and try again.'})[error?.name] || safeError(error, 'The call could not connect. Please try again.');
  }
  function showCall() { if (!call) return; if (!callPanel.open) { callOpener = document.activeElement; callPanel.showModal(); } callChip.hidden = true; renderCall(); }
  function minimizeCall() { callPanel.close(); callChip.hidden = !call || terminal.has(call.status); callOpener?.isConnected && callOpener.focus(); }
  callPanel.addEventListener('cancel', e => { e.preventDefault(); minimizeCall(); });
  function renderCall() {
    if (!call) return;
    const incoming = call.status === 'ringing' && norm(call.callee) === ownName(), name = display(callPeer());
    callName.textContent = name; paintAvatar(callAvatar, callPeer());
    callPanel.classList.toggle('is-ringing', call.status === 'ringing');
    callPanel.classList.toggle('has-video', !!remoteStream?.getVideoTracks().some(t => t.readyState === 'live' && !t.muted));
    callPanel.classList.toggle('is-ended', terminal.has(call.status));
    let label = terminal.has(call.status) ? (call.reason === 'busy' ? 'Busy right now' : call.reason === 'timeout' ? 'No answer' : call.status === 'rejected' ? 'Call declined' : 'Call ended') : incoming ? 'Incoming ' + (call.kind === 'video' ? 'video' : 'voice') + ' call' : call.status === 'ringing' ? 'Calling…' : connectedAt ? elapsed() : callOwned ? 'Connecting…' : 'Call active in another window';
    callStatus.textContent = label; chipLabel.textContent = (incoming ? 'Incoming call · ' : '') + name + (connectedAt ? ' · ' + elapsed() : '');
    accept.hidden = !incoming; accept.disabled = callBusy; mic.hidden = camera.hidden = !callOwned || call.status !== 'active';
    camera.hidden = camera.hidden || call.kind !== 'video';
    end.hidden = terminal.has(call.status); end.disabled = false;
    end.querySelector('span').textContent = incoming ? 'Decline' : 'End call'; end.setAttribute('aria-label', incoming ? 'Decline call' : 'End call');
    mic.classList.toggle('is-off', micMuted); mic.setAttribute('aria-pressed', String(micMuted)); mic.setAttribute('aria-label', micMuted ? 'Unmute microphone' : 'Mute microphone');
    camera.classList.toggle('is-off', cameraOff); camera.setAttribute('aria-pressed', String(cameraOff)); camera.setAttribute('aria-label', cameraOff ? 'Turn camera on' : 'Turn camera off');
    localVideo.hidden = !stream || call.kind !== 'video' || cameraOff;
    if (!callPanel.open && !terminal.has(call.status)) callChip.hidden = false;
    updatePeer(); announce();
  }
  const elapsed = () => { const seconds = Math.max(0, Math.floor((Date.now() - connectedAt) / 1000)); return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'); };
  async function captureMedia(revision) {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error('Voice and video calls need a supported browser over a secure connection.');
    const media = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}, video: call.kind === 'video' ? {width: {ideal: 1280}, height: {ideal: 720}, frameRate: {ideal: 24, max: 30}} : false});
    if (revision !== callEpoch || !call || terminal.has(call.status)) { media.getTracks().forEach(t => t.stop()); return false; }
    stream = media; localVideo.srcObject = stream;
    for (const track of stream.getTracks()) track.addEventListener('ended', () => { if (revision === callEpoch) endCall('end', 'Your media device disconnected.'); });
    renderCall(); return true;
  }
  async function startCall(kind) {
    if (call || callBusy || !friend(selection) || !callsEnabled) return;
    const revision = epoch, operation = ++callBusyRevision; callBusy = true; feedback.textContent = 'Starting your call…'; updatePeer();
    try {
      const result = await api('calls', {username: selection, clientId: crypto.randomUUID(), kind});
      if (revision !== epoch) return;
      call = result.call; callOwned = true; const mediaRevision = ++callEpoch;
      callFeedback.textContent = ''; feedback.textContent = ''; lastCallContact = Date.now(); showCall();
      if (!await captureMedia(mediaRevision)) return;
      signalAt = heartbeatAt = 0;
    } catch (error) { if (revision !== epoch || operation !== callBusyRevision) return; if (call) await endCall('end', mediaError(error)); else feedback.textContent = safeError(error); }
    finally { if (revision === epoch && operation === callBusyRevision) { callBusy = false; updatePeer(); renderCall(); } }
  }
  async function acceptCall() {
    if (!call || call.status !== 'ringing' || callBusy) return;
    callBusy = true; callOwned = true; const revision = callEpoch, operation = ++callBusyRevision; renderCall();
    try {
      if (!await captureMedia(revision)) return;
      const result = await api('calls/' + call.id, {action: 'accept'});
      if (revision !== callEpoch) return;
      await applyCall(result.call); signalAt = heartbeatAt = 0;
    } catch (error) { if (revision === callEpoch) await endCall('end', mediaError(error)); }
    finally { if (operation === callBusyRevision) { callBusy = false; renderCall(); } }
  }
  async function applyCall(next) {
    if (!call || next.id !== call.id || terminal.has(call.status)) return;
    call = next; lastCallContact = Date.now();
    if (terminal.has(call.status)) { disposeCall(call.status === 'rejected' ? 'Call declined.' : call.reason === 'timeout' ? 'The call timed out.' : call.reason === 'duration-limit' ? 'This call reached the 3 hour 55 minute limit. You can start another call.' : 'Call ended.'); return; }
    renderCall();
    if (call.status === 'active' && callOwned && stream && !pc) await connectPeer();
  }
  const currentCall = context => context.revision === callEpoch && context.accountRevision === epoch && context.id === call?.id && call.status === 'active' && callOwned;
  const currentPeer = context => currentCall(context) && context.connection === pc;
  async function sendSignal(context, type, data) {
    if (!currentPeer(context)) return;
    signalQueue = signalQueue.catch(() => {}).then(async () => {
      if (!currentPeer(context)) return;
      try { await api('calls/' + context.id + '/signals', {clientId: crypto.randomUUID(), type, data}, () => currentPeer(context)); }
      catch (e) { if (currentPeer(context)) await failCall(e); }
    });
    return signalQueue;
  }
  async function connectPeer() {
    const context = {revision: callEpoch, accountRevision: epoch, id: call.id, connection: null};
    const config = await api('ice?callId=' + encodeURIComponent(context.id), undefined, () => currentCall(context));
    if (!currentCall(context) || pc || !stream) return;
    if (!config.iceServers?.length) throw new Error('Calling is temporarily unavailable. Please try again later.');
    const connection = new RTCPeerConnection({iceServers: config.iceServers, iceTransportPolicy: config.iceTransportPolicy || 'relay'});
    context.connection = pc = connection;
    const receiving = new MediaStream(); remoteStream = receiving; remoteAudio.srcObject = receiving; remoteVideo.srcObject = receiving; remoteVideo.muted = true;
    for (const track of stream.getTracks()) connection.addTrack(track, stream);
    connection.onicecandidate = event => { if (currentPeer(context) && event.candidate) sendSignal(context, 'ice', event.candidate.toJSON()); };
    connection.ontrack = event => {
      if (!currentPeer(context)) return;
      if (!receiving.getTracks().some(t => t.id === event.track.id)) receiving.addTrack(event.track);
      const update = () => { if (currentPeer(context)) renderCall(); };
      event.track.onmute = event.track.onunmute = event.track.onended = update;
      remoteAudio.play().catch(() => { if (currentPeer(context)) retryAudio.hidden = false; }); remoteVideo.play().catch(() => {}); renderCall();
    };
    connection.onconnectionstatechange = () => {
      if (!currentPeer(context)) return;
      if (connection.connectionState === 'connected') { clearTimeout(connectionTimer); if (!connectedAt) connectedAt = Date.now(); callFeedback.textContent = ''; renderCall(); }
      if (connection.connectionState === 'disconnected') { callFeedback.textContent = 'Connection interrupted. Reconnecting…'; clearTimeout(connectionTimer); connectionTimer = setTimeout(() => { if (currentPeer(context)) endCall('end', 'Connection lost. Start another call when you are back online.'); }, 12000); }
      if (connection.connectionState === 'failed') endCall('end', 'The call could not connect. Please try again.');
    };
    connectionTimer = setTimeout(() => { if (currentPeer(context) && !connectedAt) endCall('end', 'The call could not connect. Please try again.'); }, 25000);
    if (norm(call.caller) === ownName() && !offered) {
      offered = true;
      const offer = await connection.createOffer(); if (!currentPeer(context)) return;
      await connection.setLocalDescription(offer); if (!currentPeer(context)) return;
      await sendSignal(context, 'offer', {type: 'offer', sdp: connection.localDescription.sdp});
    }
  }
  async function receiveSignals() {
    if (!call || !callOwned) return;
    const context = {revision: callEpoch, accountRevision: epoch, id: call.id, connection: pc};
    const result = await api('calls/' + context.id + '/signals?after=' + signalCursor, undefined, () => currentCall(context));
    if (!currentCall(context)) return;
    await applyCall(result.call); if (!currentCall(context) || !pc) return;
    const connection = context.connection = pc;
    for (const signal of result.signals || []) {
      if (!currentPeer(context)) return;
      if (norm(signal.sender) === ownName()) { signalCursor = Math.max(signalCursor, Number(signal.id)); continue; }
      if (signal.type === 'offer' && norm(call.callee) === ownName() && !connection.remoteDescription) {
        await connection.setRemoteDescription(signal.data); if (!currentPeer(context)) return;
        for (const ice of queuedIce.splice(0)) { await connection.addIceCandidate(ice); if (!currentPeer(context)) return; }
        const answer = await connection.createAnswer(); if (!currentPeer(context)) return;
        await connection.setLocalDescription(answer); if (!currentPeer(context)) return;
        await sendSignal(context, 'answer', {type: 'answer', sdp: connection.localDescription.sdp}); if (!currentPeer(context)) return;
      } else if (signal.type === 'answer' && norm(call.caller) === ownName() && !connection.remoteDescription) {
        await connection.setRemoteDescription(signal.data); if (!currentPeer(context)) return;
        for (const ice of queuedIce.splice(0)) { await connection.addIceCandidate(ice); if (!currentPeer(context)) return; }
      } else if (signal.type === 'ice' && signal.data) {
        if (connection.remoteDescription) { await connection.addIceCandidate(signal.data); if (!currentPeer(context)) return; } else queuedIce.push(signal.data);
      }
      signalCursor = Math.max(signalCursor, Number(signal.id));
    }
  }
  function toggleMic() { micMuted = !micMuted; stream?.getAudioTracks().forEach(t => { t.enabled = !micMuted; }); renderCall(); }
  function toggleCamera() { cameraOff = !cameraOff; stream?.getVideoTracks().forEach(t => { t.enabled = !cameraOff; }); renderCall(); }
  function stopMedia() {
    pollRevision++; polling = false;
    callEpoch++; clearTimeout(connectionTimer); queuedIce = []; signalCursor = 0; signalQueue = Promise.resolve(); offered = false; connectedAt = 0; micMuted = cameraOff = false;
    if (pc) { pc.onconnectionstatechange = pc.ontrack = pc.onicecandidate = null; pc.close(); pc = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    remoteStream = null; remoteVideo.srcObject = localVideo.srcObject = remoteAudio.srcObject = null; retryAudio.hidden = true;
  }
  function disposeCall(reason = '') {
    if (!call) return;
    stopMedia(); callOwned = false; callBusy = false; callBusyRevision++; call.status = 'ended'; callChip.hidden = true;
    callFeedback.textContent = reason; renderCall();
    clearTimeout(callEndTimer); callEndTimer = setTimeout(() => { call = null; callPanel.close(); callOpener?.isConnected && callOpener.focus(); updatePeer(); announce(); }, 3500);
  }
  async function endCall(action = 'end', reason = '') {
    const id = call?.id; if (!id) return;
    // Devices stop immediately; the server request cannot keep a microphone alive.
    disposeCall(reason || (action === 'reject' ? 'Call declined.' : 'Call ended.'));
    try { await api('calls/' + id, {action}); } catch (_) {}
  }
  async function failCall(error) {
    if (!call) return;
    if ([401, 403, 404, 409, 410].includes(error.status)) return endCall('end', 'This call is no longer available.');
    callFeedback.textContent = 'Connection interrupted. Reconnecting…';
    if (Date.now() - lastCallContact > 20000) await endCall('end', 'Connection lost. Please try calling again.');
  }

  async function tick() {
    if (polling || !userId || pageSuspended) return;
    polling = true; const revision = epoch, thisPoll = pollRevision, now = Date.now();
    try {
      const tasks = [];
      const inboxInterval = 5000;
      if (now - inboxAt >= inboxInterval) { inboxAt = now; tasks.push(refreshInbox().catch(e => { if (revision === epoch && drawer.open) feedback.textContent = safeError(e); })); }
      if (drawer.open && now - friendRefreshAt >= 60000) tasks.push(refreshFriends());
      if (selection && viewingConversation() && !loading && now - messageAt >= 4000) {
        messageAt = now; const selected = selection, selectedRevision = selectionEpoch, after = messages.at(-1)?.id || 0;
        tasks.push(api('messages?username=' + encodeURIComponent(selected) + '&limit=100&refresh=1&after=' + after + (messageRevisions.has(userId+':'+selected)?'&revision='+messageRevisions.get(userId+':'+selected):'')).then(result => {
          if (selectedRevision !== selectionEpoch || revision !== epoch) return;
          typing?.update(result);
          if(!result.hasMore&&result.revision!==undefined)messageRevisions.set(userId+':'+selected,result.revision);
          const fresh = result.messages.filter(m => !messages.some(n => n.id === m.id));
          const refreshed = new Map((result.refreshed || []).map(m => [m.id,m.reactions]));
          const changedExtras = messages.some(m => refreshed.has(m.id) && JSON.stringify(m.reactions || []) !== JSON.stringify(refreshed.get(m.id)));
          const changedRead = Number(result.peerReadThrough || 0) !== peerRead;
          messages=messages.map(m=>refreshed.has(m.id)?{...m,reactions:refreshed.get(m.id)}:m);messages.push(...fresh); peerRead = Number(result.peerReadThrough || 0);
          if (result.hasMore) messageAt = 0;
          if (fresh.length || changedRead || changedExtras) renderMessages(fresh.length>0); markRead();
        }).catch(e => { if (selectedRevision === selectionEpoch && !invalidateConversation(selected, e)) feedback.textContent = safeError(e); }));
      }
      if (call && !terminal.has(call.status) && now - signalAt >= 2000) {
        signalAt = now; const currentCallEpoch = callEpoch;
        tasks.push((async () => {
          try {
            if (call.status === 'active' && callOwned) await receiveSignals();
            else { const result = await api('calls/' + call.id); if (currentCallEpoch === callEpoch) await applyCall(result.call); }
          } catch (e) { if (currentCallEpoch === callEpoch) await failCall(e); }
        })());
      }
      if (call?.status === 'active' && callOwned && now - heartbeatAt >= 10000) {
        heartbeatAt = now; const currentCallEpoch = callEpoch;
        tasks.push(api('calls/' + call.id, {action: 'heartbeat'}).then(result => { if (currentCallEpoch === callEpoch) return applyCall(result.call); }).catch(e => { if (currentCallEpoch === callEpoch) return failCall(e); }));
      }
      await Promise.allSettled(tasks);
      if (revision === epoch && call?.status === 'active' && connectedAt) renderCall();
    } finally { if (thisPoll === pollRevision) polling = false; }
  }
  function accountChanged() {
    const next = account.state.user?.id || null;
    if (socialSnapshot !== account.state.social) { socialSnapshot = account.state.social; revoked.clear(); }
    if (next !== userId) {
      typing?.accountChanged();
      extras?.clear(); gifPicker.clear(); epoch++; selectionEpoch++; requests.forEach(r => r.abort()); requests.clear();
      soundedMessages.clear();seenThreads.clear();lastChime=0;
      userId = next; stopMedia(); clearTimeout(callEndTimer); call = null; callOwned = false; callBusy = false; callBusyRevision++; callPanel.close(); callChip.hidden = true;
      selection = ''; inbox = []; messages = []; drafts.clear(); draftIds.clear(); gifIds.clear(); revoked.clear(); unread = communityUnread = 0; initialized = false; callsEnabled = false; inboxAt = inboxArchiveAt = messageAt = signalAt = heartbeatAt = friendRefreshAt = 0; inboxPageCursor = null; moreConversations.hidden = true;
      sending = loading = reading = false; input.value = ''; feedback.textContent = ''; history.replaceChildren(); listSignature = ''; hideToast(); close();
    }
    launch.hidden = !userId;
    if (selection && account.state.social && !friend(selection)) { extras?.clear(); selection = ''; selectionEpoch++; messages = []; input.value = ''; history.replaceChildren(); feedback.textContent = ''; }
    if (call && account.state.social && !friend(callPeer())) endCall('end', 'Calls are available to accepted friends only.');
    renderFriends(); announce(); if (userId) tick();
  }
  addEventListener('repo-account-state', accountChanged);
  addEventListener('repo-messaging-request', () => { previousEvent = ''; announce(); });
  addEventListener('repo-background-messages', () => { inboxAt = 0; tick(); });
  addEventListener('repo-launcher-portal-visibility', event => {
    if (typeof event.detail?.visible !== 'boolean') return;
    portalVisible = event.detail.visible;
    if (portalVisible) { inboxAt = messageAt = 0; markRead(); tick(); } else hideToast();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { inboxAt = 0; messageAt = 0; markRead(); tick(); } });
  addEventListener('online', () => { inboxAt = signalAt = 0; tick(); });
  addEventListener('offline', () => { feedback.textContent = 'You are offline. Messages will be available when you reconnect.'; if (call) endCall('end', 'Connection lost. Please call again when you are online.'); });
  addEventListener('pagehide', () => {
    pageSuspended = true; pollRevision++; polling = false; clearInterval(timer); requests.forEach(r => r.abort());
    stopMedia(); call = null; callOwned = false; callBusy = false; callBusyRevision++; clearTimeout(callEndTimer); callPanel.close(); callChip.hidden = true;
    notificationAudio?.suspend().catch(() => {}); announce();
  });
  addEventListener('pageshow', event => {
    if (!event.persisted && !pageSuspended) return;
    pageSuspended = false; pollRevision++; polling = false; inboxAt = messageAt = signalAt = heartbeatAt = 0;
    clearInterval(timer); timer = setInterval(tick, 1000); accountChanged();
    if (audioUnlocked) notificationAudio?.resume().catch(() => {});
  });
  window.repoMessaging = Object.freeze({open, close, takeCommunityInbox, getState: messagingState, messageSound: notificationSound, setCommunityUnread: count => {communityUnread=Number.isSafeInteger(count)&&count>0?count:0;announce();}, notifyCommunity: showToast});
  addEventListener('repo-voice-state', () => { updatePeer(); announce(); });
  window.repoVoice?.mount({drawer,head,context:()=>({selection,userId})});
  timer = setInterval(tick, 1000); accountChanged();
})();

;
// repo-game-artwork.js
(() => {
 'use strict';
 const placeholder='/assets/game-activity.svg',entries=new Map(),pending=new Map(),watching=new Map();
 const hosts=new Set(['shared.akamai.steamstatic.com','shared.fastly.steamstatic.com','shared.cloudflare.steamstatic.com','shared.steamstatic.com','cdn.akamai.steamstatic.com','cdn.cloudflare.steamstatic.com']);
 const fallback=id=>['https://shared.steamstatic.com/store_item_assets/steam/apps/'+id+'/capsule_184x69.jpg','https://cdn.cloudflare.steamstatic.com/steam/apps/'+id+'/capsule_184x69.jpg'];
 function valid(value,id){try{const u=new URL(value);return u.protocol==='https:'&&hosts.has(u.hostname)&&!u.port&&!u.username&&!u.password&&!u.hash&&new RegExp('^/(?:store_item_assets/steam|steam)/apps/'+id+'/(?:[a-f0-9]{40}/)?capsule_184x69\\.(?:jpg|png|webp)$').test(u.pathname)&&(!u.search||/^\?t=[0-9]{1,16}$/.test(u.search));}catch{return false;}}
 function remember(id,entry){entries.delete(id);entries.set(id,entry);while(entries.size>200)entries.delete(entries.keys().next().value);return entry;}
 async function metadata(id){
  const cached=entries.get(id);if(cached&&cached.expires>Date.now())return cached;
  if(pending.has(id))return pending.get(id);
  const work=(async()=>{
   try{const r=await fetch('/api/steam-artwork?app='+id,{credentials:'omit',signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('Artwork unavailable');const data=await r.json();const images=Array.isArray(data.images)?data.images.filter(url=>valid(url,id)).slice(0,4):[];return remember(id,{images:images.length?images:fallback(id),expires:Date.now()+(data.resolved?86400000:300000),failed:new Set(),chosen:null});}
   catch{return remember(id,{images:fallback(id),expires:Date.now()+60000,failed:new Set(),chosen:null});}
  })().finally(()=>pending.delete(id));pending.set(id,work);return work;
 }
 async function load(image,id){
  const entry=await metadata(id);if(!image.isConnected)return;
  // The panel may have closed while metadata was being fetched.
  if(observer&&!image.getClientRects().length){watching.set(image,id);observer.observe(image);return;}
  const candidates=[...new Set([entry.chosen,...entry.images].filter(Boolean))];let index=0;
  function next(){
   image.onload=image.onerror=null;
   if(!image.isConnected)return;
   let url;while(index<candidates.length){const candidate=candidates[index++];if(!entry.failed.has(candidate)){url=candidate;break;}}
   if(!url){entry.expires=Math.min(entry.expires,Date.now()+60000);image.src=placeholder;return;}
   image.onload=()=>{entry.chosen=url;image.onload=image.onerror=null;};
   image.onerror=()=>{entry.failed.add(url);if(entry.chosen===url)entry.chosen=null;next();};image.src=url;
  }
  next();
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(items=>{for(const item of items)if(item.isIntersecting){const id=watching.get(item.target);watching.delete(item.target);observer.unobserve(item.target);if(id)void load(item.target,id);}}):null;
 function prune(){for(const image of watching.keys())if(!image.isConnected){observer?.unobserve(image);watching.delete(image);}}
 let pruneQueued=false;
 function schedulePrune(){if(!pruneQueued){pruneQueued=true;queueMicrotask(()=>{pruneQueued=false;prune();});}}
 function attach(image,game){
  const id=/^steam:([1-9][0-9]{0,9})$/.exec(game)?.[1];if(!id)return false;
  schedulePrune();image.src=placeholder;image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';image.dataset.steam='true';
  if(observer){watching.set(image,id);observer.observe(image);}else queueMicrotask(()=>{if(image.isConnected)void load(image,id);});return true;
 }
 // Closing Wibs/signing out discards detached nodes. Shared cache entries contain
 // public artwork addresses only, with no player or activity history.
 addEventListener('repo-account-state',schedulePrune);
 document.addEventListener('close',schedulePrune,true);
 window.repoGameArtwork=Object.freeze({attach});
})();

;
// repo-spotify.js
(() => {
 'use strict';
 const pendingKey='repo-spotify-connect',tokenKey=id=>'repo-spotify-session:'+id,versions=new Map();
 const encoded=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const random=()=>encoded(crypto.getRandomValues(new Uint8Array(32)));
 const read=key=>{try{return JSON.parse(sessionStorage.getItem(key)||'null');}catch{return null;}};
 const redirect=()=>location.origin+'/spotify-connect.html';
 async function tokenRequest(body){
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Spotify could not connect. Please connect again.');return r.json();
 }
 function save(owner,clientId,data,previous){
  if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in))throw Error('Spotify returned an incomplete connection.');
  const value={owner,clientId,accessToken:data.access_token,refreshToken:data.refresh_token||previous?.refreshToken,expiresAt:Date.now()+data.expires_in*1000};sessionStorage.setItem(tokenKey(owner),JSON.stringify(value));return value;
 }
 async function connect(owner,clientId){
  if(!owner||!/^[a-f0-9]{32}$/i.test(clientId||''))throw Error('Spotify has not been enabled for this site yet.');
  if(document.documentElement?.dataset.repoLauncher==='true')throw Error('Open the Repo Company website in your browser to connect Spotify.');
  const verifier=random(),state=random(),challenge=encoded(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem(pendingKey,JSON.stringify({owner,clientId,verifier,state,at:Date.now()}));
  const query=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirect(),code_challenge_method:'S256',code_challenge:challenge,state,scope:'user-read-currently-playing'});
  location.assign('https://accounts.spotify.com/authorize?'+query);
 }
 async function finish(){
  const params=new URLSearchParams(location.search),pending=read(pendingKey);history.replaceState(null,'',location.pathname);sessionStorage.removeItem(pendingKey);
  if(!pending||Date.now()-pending.at>600000||params.get('state')!==pending.state)throw Error('This Spotify connection expired. Return to Wibs and try again.');
  if(params.has('error'))throw Error('Spotify connection was cancelled. You can return to Wibs.');
  const code=params.get('code');if(!code||code.length>2048)throw Error('Spotify did not return a connection code.');
  const data=await tokenRequest({client_id:pending.clientId,grant_type:'authorization_code',code,redirect_uri:redirect(),code_verifier:pending.verifier});
  save(pending.owner,pending.clientId,data);location.replace('/Wibs');
 }
 let blockedUntil=0;
 async function current(owner){
  const version=versions.get(owner);let value=read(tokenKey(owner));if(!value||value.owner!==owner)return null;
  if(Date.now()<blockedUntil)return null;
  if(value.expiresAt<Date.now()+60000){
   if(!value.refreshToken){disconnect(owner);return null;}
   try{const fresh=await tokenRequest({grant_type:'refresh_token',refresh_token:value.refreshToken,client_id:value.clientId});if(version!==versions.get(owner))return null;value=save(owner,value.clientId,fresh,value);}catch(error){disconnect(owner);throw error;}
  }
  const r=await fetch('https://api.spotify.com/v1/me/player/currently-playing',{headers:{Authorization:'Bearer '+value.accessToken},cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(r.status===204)return null;
  if(r.status===429){blockedUntil=Date.now()+Math.max(60,Math.min(86400,Number(r.headers.get('Retry-After'))||60))*1000;return null;}
  if(r.status===401){disconnect(owner);throw Error('Your Spotify connection expired. Connect again in Listening activity.');}
  if(r.status===403){blockedUntil=Date.now()+300000;throw Error('Spotify has not granted this account access to the site’s integration.');}
  if(!r.ok)throw Error('Spotify is temporarily unavailable.');
  const data=await r.json(),item=data.item;if(version!==versions.get(owner))return null;
  if(!data.is_playing||data.currently_playing_type!=='track'||item?.type!=='track'||item.is_local)return null;
  const images=(item.album?.images||[]).filter(i=>typeof i.url==='string').sort((a,b)=>(a.width||0)-(b.width||0));
  return {provider:'spotify',id:item.id,title:item.name,artist:(item.artists||[]).map(a=>a.name).join(', ').slice(0,160),artwork:(images.find(i=>i.width>=150)||images.at(-1))?.url||'',duration:item.duration_ms/1000,position:(data.progress_ms||0)/1000};
 }
 function disconnect(owner){versions.set(owner,(versions.get(owner)||0)+1);sessionStorage.removeItem(tokenKey(owner));blockedUntil=0;}
 window.repoSpotify=Object.freeze({connect,current,finish,disconnect,connected:owner=>!!read(tokenKey(owner))});
 if(document.body.dataset.spotifyCallback==='true')finish().catch(error=>document.getElementById('spotify-status').textContent=error.message);
})();

;
// repo-listening.js
(() => {
 'use strict';
 const account=window.repoAccount;if(!account)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 let owner=null,epoch=0,prefs=null,loading=null,busy=false,again=false,timer=null,lastError='',cooldown=0,lastSpotifyAt=0,mediaSignal='',settingsRetryAt=0;
 const sessions={reparty:crypto.randomUUID(),spotify:crypto.randomUUID()},sequences={reparty:0,spotify:0},sent={reparty:null,spotify:null},metadata=new Map();
 async function request(route,body){
  const id=owner,e=epoch,{data:{session}}=await account.db.auth.getSession();if(!id||session?.user?.id!==id||e!==epoch)throw Error('Account changed.');
  const r=await fetch('/api/community/'+route,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+session.access_token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(12000)});
  const data=await r.json();if(e!==epoch)throw Error('Account changed.');if(!r.ok)throw Error(data.error||'Listening status is unavailable.');return data;
 }
 async function settings(){if(!owner)throw Error('Sign in first.');const result=await request('listening-settings');prefs=result;return {...result,connected:window.repoSpotify?.connected(owner)||false,error:lastError};}
 async function save(value){prefs=await request('listening-settings',value);sent.reparty=sent.spotify=null;lastError='';schedule();return prefs;}
 async function connect(){const p=await settings();await window.repoSpotify.connect(owner,p.spotifyClientId);}
 async function disconnect(){window.repoSpotify.disconnect(owner);await stop('spotify');lastError='';}
 async function details(state){
  const id=state.mediaId;if(!id)return null;
  if(!metadata.has(id)){
   const url=id.startsWith('suno:')?'/api/reparty-suno?url='+encodeURIComponent('https://suno.com/song/'+id.slice(5)):'/api/reparty-video?id='+encodeURIComponent(id);
   const promise=fetch(url,{signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():{}).catch(()=>({}));metadata.set(id,promise);if(metadata.size>24)metadata.delete(metadata.keys().next().value);
  }
  const meta=await metadata.get(id),suno=id.startsWith('suno:');
  return {provider:suno?'suno':'youtube',id:suno?id.slice(5):id,title:state.title||meta.title||'Reparty',artist:meta.artist||'',artwork:meta.artwork||'',duration:state.duration||meta.duration||0,position:Math.max(0,(state.position||0)+(Date.now()-(state.sampledAt||Date.now()))/1000)};
 }
 async function stop(source){if(!sent[source])return;await request('listening',{source,session:sessions[source],sequence:++sequences[source],action:'stop'});sent[source]=null;}
 async function send(source,track){
  const previous=sent[source],key=track.provider+':'+track.id,now=Date.now();
  if(previous&&previous.key===key&&now-previous.at<30000&&Math.abs(track.position-(previous.position+(now-previous.at)/1000))<4)return;
  const response=await request('listening',{source,session:sessions[source],sequence:++sequences[source],action:!previous||previous.key!==key?'start':'tick',track});
  sent[source]=response.sharing===false?null:{key,at:now,position:track.position};
 }
 function playing(state){return state?.active&&state.connected&&state.listening===true&&state.playing&&!state.paused&&!state.muted&&state.volume>0;}
 async function sync(){
  if(!owner||!prefs||Date.now()<cooldown)return;
  if(busy){again=true;return;}busy=true;const e=epoch;
  try{
   const state=window.repoReparty?.getState();
   if(prefs.reparty&&playing(state)){
    const track=await details(state);const current=window.repoReparty?.getState();
    if(e!==epoch)return;
    if(track&&prefs.reparty&&playing(current)&&current.mediaId===state.mediaId)await send('reparty',track);else await stop('reparty');
    await stop('spotify');
   }else{
    await stop('reparty');
    if(prefs.spotify&&window.repoSpotify?.connected(owner)){
     if(Date.now()-lastSpotifyAt<30000)return;lastSpotifyAt=Date.now();
     const track=await window.repoSpotify.current(owner);if(e!==epoch)return;
     if(track&&prefs.spotify&&!(prefs.reparty&&playing(window.repoReparty?.getState())))await send('spotify',track);else await stop('spotify');
    }else await stop('spotify');
   }
  }catch(error){if(e===epoch){lastError=error.message;cooldown=Date.now()+30000;await Promise.allSettled([stop('reparty'),stop('spotify')]);}}
  finally{busy=false;if(again){again=false;schedule();}}
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(sync,400);}
 async function changed(){
  const next=account.state.user?.id||null;if(next===owner)return;
  const previous=owner;owner=next;epoch++;prefs=null;cooldown=lastSpotifyAt=0;sent.reparty=sent.spotify=null;metadata.clear();lastError='';
  if(previous)window.repoSpotify?.disconnect(previous);
  if(owner){const e=epoch;loading=settings().then(()=>{if(e===epoch)schedule();}).catch(()=>{});await loading;}
 }
 const time=value=>Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');
 function tick(root=document){for(const box of root.querySelectorAll('[data-listening-expires]')){
  const now=Date.now();if(now>=Number(box.dataset.listeningExpires)){box.remove();continue;}
  const progress=box.querySelector('progress');if(!progress)continue;
  const position=Math.min(progress.max,Number(box.dataset.position)+(now-Number(box.dataset.sampledAt))/1000);progress.value=position;box.querySelector('.rc-listening-elapsed').textContent=time(position);
 }}
 function view(track,compact=false){
  if(!track||!['reparty','spotify'].includes(track.source)||!Number.isFinite(track.expiresAt)||track.expiresAt<=Date.now())return null;
  const box=el(compact?'span':'section',compact?'rc-listening-inline':'rc-listening-card');box.dataset.listeningExpires=track.expiresAt;
  if(compact){box.textContent='♫ '+track.title;box.title='Listening on '+(track.source==='spotify'?'Spotify':'Reparty')+' · '+track.title+(track.artist?' · '+track.artist:'');return box;}
  const heading=el('div','rc-listening-heading');heading.append(el('span','','Listening on '+(track.source==='spotify'?'Spotify':'Reparty')));
  if(track.source==='spotify'){const logo=el('img','rc-spotify-logo');logo.src='/assets/spotify-icon.svg';logo.alt='Spotify';heading.append(logo);}
  const body=el('div','rc-listening-body'),art=el('img','rc-listening-art');art.alt='Cover artwork for '+track.title;art.loading='lazy';art.referrerPolicy='no-referrer';
  const allowed=/^https:\/\/(?:i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg|i\.scdn\.co\/image\/[a-f0-9]+|cdn[0-9]*\.suno\.(?:ai|com)\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp))$/i;
  art.src=allowed.test(track.artwork)?track.artwork:'/rc041-studio-9c009ec9a3ef1868-afterglow.svg';art.onerror=()=>{art.onerror=null;art.src='/rc041-studio-9c009ec9a3ef1868-afterglow.svg';};
  const copy=el('div','rc-listening-copy'),title=el('strong','',track.title);title.title=track.title;copy.append(title);
  if(track.artist){const artist=el('span','rc-listening-artist',track.artist);artist.title=track.artist;copy.append(artist);}
  if(Number.isFinite(track.duration)&&track.duration>0){
   box.dataset.position=track.position;box.dataset.sampledAt=track.sampledAt;
   const timing=el('div','rc-listening-timing'),bar=el('progress');bar.max=track.duration;bar.value=track.position;bar.setAttribute('aria-label',track.approximate?'Approximate room progress':'Song progress');
   timing.append(el('span','rc-listening-elapsed',time(track.position)),bar,el('span','',time(track.duration)));copy.append(timing);if(track.approximate)copy.append(el('small','rc-listening-note','Approximate room progress'));
  }
  body.append(art,copy);box.append(heading,body);
  if(/^https:\/\/(?:open\.spotify\.com\/track\/[a-zA-Z0-9]{22}|www\.youtube\.com\/watch\?v=[\w-]{11}|suno\.com\/song\/[a-f0-9-]{36})$/.test(track.url||'')){
   const link=el('a','rc-listening-link',track.source==='spotify'?'Open Spotify':'Open song');link.href=document.documentElement.dataset.repoLauncher==='true'?location.origin+'/listen.html?'+new URLSearchParams({provider:track.provider,id:track.id}):track.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link);
  }
  return box;
 }
 window.repoListening=Object.freeze({view,tick,settings,save,connect,disconnect,refresh:()=>{settings().then(schedule).catch(()=>{});}});
 addEventListener('repo-account-state',changed);addEventListener('repo-media-state',()=>{const s=window.repoReparty?.getState(),signature=JSON.stringify([s?.mediaId,playing(s)]);if(signature!==mediaSignal){mediaSignal=signature;schedule();}});
 addEventListener('online',()=>{cooldown=0;schedule();});
 setInterval(()=>{if(owner&&!prefs&&Date.now()>=settingsRetryAt){settingsRetryAt=Date.now()+60000;settings().then(schedule).catch(()=>{});}else if(owner&&prefs&&(prefs.reparty||prefs.spotify))sync();},30000);
 setInterval(()=>{if(!document.hidden)tick();},1000);changed();
})();
