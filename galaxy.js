const turn = Math.PI * 2;

function smooth(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Sample the browser's actual word positions so wrapped titles and the inline
// emphasis in the contact heading line up with the accessible HTML.
function sampleHeading(element, mask) {
  const box = element.getBoundingClientRect();
  mask.canvas.width = Math.ceil(box.width);
  mask.canvas.height = Math.ceil(box.height);
  if (!mask.canvas.width || !mask.canvas.height) return [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode;
    const style = getComputedStyle(text.parentElement);
    mask.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    mask.letterSpacing = style.letterSpacing;
    const metrics = mask.measureText('Mg');
    const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * 0.8;
    const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * 0.2;
    for (const word of text.textContent.matchAll(/\S+/g)) {
      range.setStart(text, word.index);
      range.setEnd(text, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      const baseline = r.top - box.top + (r.height - ascent - descent) / 2 + ascent;
      mask.fillText(word[0], r.left - box.left, baseline);
    }
  }
  const { width, height } = mask.canvas;
  const data = mask.getImageData(0, 0, width, height).data;
  const step = Math.max(2, Math.round(parseFloat(getComputedStyle(element).fontSize) / 24));
  const points = [];
  for (let y = 1; y < height; y += step) {
    const offset = Math.floor(y / step) % 2 * Math.floor(step / 2);
    for (let x = 1 + offset; x < width; x += step) {
      if (data[(y * width + x) * 4 + 3] > 100) points.push({ x, y, size: step * 0.45 });
    }
  }
  return points;
}

export function startGalaxy(motion) {
  const canvas = document.querySelector('.galaxy-field');
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx || !mask) return;
  const gallery = document.querySelector('.carousel');
  const titles = [document.querySelector('.gallery-name'), ...document.querySelectorAll('#guide-title, #details-title, #contact-title')];
  const protectedAreas = document.querySelectorAll('.callback, .gallery-controls, .gallery-track, .gallery-enquire, .gallery-price, .gallery-category, .gallery-top, .questions, .guide-link');
  const stars = [];
  let seed = 9285;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // A dense copper core opens into three looser violet arms.
  for (let i = 0; i < 950; i++) {
    const radius = Math.pow(random(), 0.73);
    const angle = i % 3 * turn / 3 + radius * 5.4 + (random() - 0.5) * (0.22 + radius * 0.48);
    stars.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      z: (random() - 0.5) * (0.07 + 0.16 * radius),
      size: 0.55 + random() * 1.1,
      warm: radius < 0.5 + 0.12 * random(),
    });
  }

  const positions = stars.map(() => ({ x: 0, y: 0 }));
  const darkInk = ['#623a80','#95532b'];
  const lightInk = ['#fff2df','#efd8ff'];
  const starColors = ['#74449a','#a6602e','#d9bdff','#ffd19e'];
  let width, height, darkBands, headerHeight;
  let headings = [];
  let exclusions = [];
  let frame = 0;
  let lastDraw = -100;
  let carChanged = -Infinity;
  let dirty = true;
  let lastName;
  const bounds = element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left, y: rect.top + scrollY, w: rect.width, h: rect.height };
  };

  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    headerHeight = document.querySelector('.header').offsetHeight;
    darkBands = [gallery, document.querySelector('.rental-details')].map(bounds);
    headings = titles.map(element => {
      const points = sampleHeading(element, mask);
      const settled = [new Path2D(), new Path2D()];
      points.forEach((p, i) => {
        const path = settled[i % 2];
        path.moveTo(p.x + p.size, p.y);
        path.arc(p.x, p.y, p.size, 0, turn);
      });
      return { element, box: bounds(element), points, settled, light: !!element.closest('.fleet, .rental-details') };
    });
    exclusions = Array.from(protectedAreas, bounds);
    if (lastName && lastName !== titles[0].textContent) carChanged = performance.now();
    lastName = titles[0].textContent;
    dirty = false;
  }

  function draw(now) {
    frame = 0;
    if (motion.matches || document.hidden) return;
    if (dirty) layout();
    if (now - lastDraw < 32 && scrollY > 0) { requestDraw(); return; }
    lastDraw = now;
    ctx.clearRect(0, 0, width, height);
    if (scrollY < 1) {
      titles.forEach(element => element.style.removeProperty('--particle-ink'));
      return;
    }

    const scroll = scrollY / height;
    const centerX = width * (0.56 + 0.30 * Math.sin(scroll * 1.28 + 0.75));
    const centerY = height * (0.42 + 0.21 * Math.cos(scroll * 1.52));
    const angle = (now / 24000 + scroll * 0.58) % turn;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const spread = Math.min(Math.max(width, height) * 0.63, width * 1.07);
    const count = width < 620 ? 480 : stars.length;
    const arms = starColors.map(() => new Path2D());
    const tint = smooth(scrollY / 90);
    ctx.globalAlpha = tint * 0.57;
    for (let i = 0; i < count; i++) {
      const star = stars[i];
      const rx = star.x * cos - star.y * sin;
      const ry = star.y * cos + star.x * sin;
      const x = centerX + rx * spread;
      const y = centerY + (ry * 0.46 - rx * 0.19 + star.z) * spread;
      positions[i].x = x;
      positions[i].y = y;
      const docY = scrollY + y;
      const dark = darkBands.some(box => docY >= box.y && docY < box.y + box.h);
      const arm = arms[(dark ? 2 : 0) + Number(star.warm)];
      arm.moveTo(x + star.size, y);
      arm.arc(x, y, star.size, 0, turn);
    }
    arms.forEach((arm, i) => { ctx.fillStyle = starColors[i]; ctx.fill(arm); });

    // Clear the galaxy under the form, prices and navigation. The same arms
    // continue around those areas as the visitor moves between sections.
    for (const {x,y,w,h} of exclusions) {
      if (y < scrollY + height && y + h > scrollY) ctx.clearRect(x-4, y-scrollY-3, w+8, h+6);
    }
    headings.forEach(({ element, box, points, settled, light }, index) => {
      const top = box.y - scrollY;
      if (top > height || top + box.h < headerHeight || !points.length) {
        element.style.removeProperty('--particle-ink');
        return;
      }
      const entrance = smooth((height - top) / Math.min(260, height * .32));
      const change = index === 0 ? smooth((now - carChanged) / 750) : 1;
      const gather = Math.min(entrance, change);
      const ink = smooth((gather - 0.76) / .24) * .5;
      element.style.setProperty('--particle-ink', String(ink));
      ctx.globalAlpha = (0.28 + gather * .72) * tint;
      for (let color = 0; color < 2; color++) {
        ctx.fillStyle = (light ? lightInk : darkInk)[color];
        if (gather === 1) {
          ctx.save();
          ctx.translate(box.x, top);
          ctx.fill(settled[color]);
          ctx.restore();
          continue;
        }
        ctx.beginPath();
        for (let i = color; i < points.length; i += 2) {
          const p = points[i];
          const start = positions[(i * 137) % count];
          const x = start.x + (box.x + p.x - start.x) * gather;
          const y = start.y + (top + p.y - start.y) * gather;
          ctx.moveTo(x + p.size,y);
          ctx.arc(x,y,p.size,0,turn);
        }
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    requestDraw();
  }

  function requestDraw() {
    if (!frame && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function refresh() { dirty = true; requestDraw(); }
  function configure() {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.hidden = motion.matches;
    titles.forEach(element => element.style.removeProperty('--particle-ink'));
    refresh();
  }
  const observer = new ResizeObserver(refresh);
  [document.querySelector('main'), gallery, ...titles].forEach(element => observer.observe(element));
  new MutationObserver(refresh).observe(titles[0], { childList:true, characterData:true, subtree:true });
  document.fonts?.ready.then(refresh);
  window.addEventListener('resize', refresh);
  window.addEventListener('scroll', requestDraw, { passive:true });
  document.addEventListener('visibilitychange', requestDraw);
  motion.addEventListener('change', configure);
  configure();
}
