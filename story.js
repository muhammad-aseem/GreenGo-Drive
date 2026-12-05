// Coordinates in the chapter masks are independent of the device's pixel density.
const maskWidth = 720;
const maskHeight = 164;
const turn = Math.PI * 2;
const palette = ['#42236c', '#5d387d', '#754d94', '#986031', '#7f4b2f'];
const chaptersTimeline = [
  { enter: 0, hold: 0.13, leave: 0.33 },
  { enter: 0.33, hold: 0.48, leave: 0.65 },
  { enter: 0.65, hold: 0.80, leave: 1 },
];

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

// All three symbols are drawn into the same mask as their word. Their outlines
// become point targets, so the icons break apart with the surrounding letters.
const symbols = [
  { // Compass
    outline: 'M0 -45 A45 45 0 1 1 0 45 A45 45 0 1 1 0 -45 Z M17 -24 L8 10 L-17 24 L-8 -10 Z',
    fill: 'M17 -24 L0 0 L-8 -10 Z',
  },
  { // Steering wheel
    outline: 'M0 -45 A45 45 0 1 1 0 45 A45 45 0 1 1 0 -45 Z M-41 -10 Q0 -24 41 -10 M-41 -8 Q-12 -6 -8 12 L-5 43 M41 -8 Q12 -6 8 12 L5 43',
    fill: 'M0 -9 A9 9 0 1 1 0 9 A9 9 0 1 1 0 -9 Z',
  },
  { // Destination pin
    outline: 'M0 48 C-8 38 -36 8 -36 -12 A36 36 0 0 1 36 -12 C36 8 8 38 0 48 Z M0 -26 A14 14 0 1 1 0 2 A14 14 0 1 1 0 -26 Z',
  },
];

function sampleChapter(mask, word, symbol, spacing) {
  mask.clearRect(0, 0, maskWidth, maskHeight);
  mask.font = 'bold 133px Arial, sans-serif';
  mask.fillText(word, 6, 128);
  mask.save();
  mask.translate(mask.measureText(word).width + 84, 81);
  mask.lineWidth = 7.5;
  mask.lineCap = 'round';
  mask.lineJoin = 'round';
  mask.stroke(new Path2D(symbol.outline));
  if (symbol.fill) mask.fill(new Path2D(symbol.fill));
  mask.restore();

  const pixels = mask.getImageData(0, 0, maskWidth, maskHeight).data;
  const points = [];
  // Offset alternate columns to avoid the rigid appearance of a square LED grid.
  for (let x = 2; x < maskWidth; x += spacing) {
    const offset = (Math.floor(x / spacing) % 2) * spacing / 2;
    for (let y = 2 + offset; y < maskHeight; y += spacing) {
      if (pixels[(Math.floor(y) * maskWidth + x) * 4 + 3] > 100) points.push({ x, y });
    }
  }
  return points;
}

function makeParticles(shapes) {
  const count = Math.max(...shapes.map(shape => shape.length));
  const groups = palette.map(() => []);
  let seed = 4371;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let index = 0; index < count; index++) {
    const radius = 0.08 + Math.sqrt(random()) * 0.98;
    const band = random() - 0.5;
    const angle = index % 3 * turn / 3 + radius * 4.4 + band * (0.18 + 0.4 * radius);
    const twist = 2 * angle + band;
    const jitterX = random() - 0.5;
    const jitterY = random() - 0.5;
    const particle = {
      ringX: Math.cos(angle) * radius,
      ringY: Math.sin(angle) * radius,
      depth: Math.sin(twist) * 0.19 * radius + band * 0.15,
      radius: 1.23 + random() * 0.75,
      targets: shapes.map(shape => {
        const point = shape[Math.floor(index * shape.length / count)];
        return { x: point.x + jitterX, y: point.y + jitterY };
      }),
    };
    const tone = radius < 0.57 ? 3 + index % 2 : index % 3;
    groups[tone].push(particle);
  }
  return groups;
}

export function startStory() {
  const hero = document.querySelector('#home');
  const stage = hero.querySelector('.story-stage');
  const header = document.querySelector('.header');
  const canvas = hero.querySelector('.story-particles');
  const headline = hero.querySelector('.story-headline');
  const opening = headline.querySelector('.opening-title');
  const chapters = [...hero.querySelectorAll('article')];
  const nav = hero.querySelector('.chapter-nav');
  const ctx = canvas.getContext('2d');
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskWidth;
  maskCanvas.height = maskHeight;
  const mask = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !mask) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;
  let onscreen = true;
  let paintedHold = -1;
  let groups;
  let compact;
  let frame = 0;
  let current = -1;
  let progress = 0;
  let measureScroll = true;
  let width, height, left, top, scale, centerY;

  const controls = chapters.map((chapter, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Show ' + chapter.querySelector('h2').textContent);
    button.addEventListener('click', () => {
      const { hold, leave } = chaptersTimeline[index];
      const start = window.scrollY + hero.getBoundingClientRect().top - header.offsetHeight;
      const travel = hero.offsetHeight - stage.offsetHeight;
      window.scrollTo({ top: start + travel * (hold + leave) / 2, behavior: 'smooth' });
    });
    nav.append(button);
    return button;
  });

  function draw(now) {
    frame = 0;
    if (!active || !onscreen || document.hidden) return;
    if (measureScroll) {
      const travel = hero.offsetHeight - stage.offsetHeight;
      progress = clamp((header.offsetHeight - hero.getBoundingClientRect().top) / Math.max(1, travel));
      measureScroll = false;
    }

    const next = chaptersTimeline.findIndex(chapter => progress <= chapter.leave);
    const from = Math.max(0, next - 1);
    const { enter, hold } = chaptersTimeline[next];
    const mix = ease((progress - enter) / (hold - enter));
    const holdKey = progress === 0 ? -2 : mix === 1 ? next : -1;
    if (holdKey !== -1 && holdKey === paintedHold) return;
    paintedHold = holdKey;
    const chapterIndex = mix < 0.5 ? from : next;
    if (chapterIndex !== current) {
      current = chapterIndex;
      chapters.forEach((chapter, index) => {
        chapter.setAttribute('aria-hidden', String(index !== current));
        controls[index].setAttribute('aria-current', String(index === current));
      });
    }

    const openingOpacity = 1 - ease(progress / 0.04);
    opening.style.opacity = String(openingOpacity);
    opening.setAttribute('aria-hidden', String(openingOpacity === 0));
    ctx.clearRect(0, 0, width, height);
    if (progress === 0) return;

    // At the midpoint the points occupy a tilted, three-arm spiral. Both the twist
    // and the blend depend only on scroll position, including on the way back.
    const cloud = next === 0 ? 1 - mix : Math.sin(Math.PI * mix);
    // A loose ribbon keeps drifting if the visitor pauses mid-transition.
    // The formed letters stay still for the full reading interval.
    const rotation = progress * turn * 1.7 - 0.45 + 0.22 * Math.sin(now / 3100) * cloud;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const centerX = width * (compact ? 0.5 : 0.55);
    const spanX = width * (compact ? 0.57 : 0.47);
    const spanY = Math.min(height * (compact ? 0.16 : 0.27), spanX * 0.67);
    ctx.globalAlpha = ease(progress / 0.024) * (1 - cloud * 0.25);
    groups.forEach((particles, color) => {
      ctx.fillStyle = palette[color];
      for (const p of particles) {
        const a = p.targets[from];
        const b = p.targets[next];
        const letterX = left + (a.x + (b.x - a.x) * mix) * scale;
        const letterY = top + (a.y + (b.y - a.y) * mix) * scale;
        const rx = p.ringX * cos - p.ringY * sin;
        const ry = p.ringX * sin + p.ringY * cos;
        const cloudX = centerX + (rx + 0.16 * p.depth) * spanX;
        const cloudY = centerY + (ry * 0.55 + p.depth * 0.95 - rx * 0.19) * spanY;
        const x = letterX + (cloudX - letterX) * cloud;
        const y = letterY + (cloudY - letterY) * cloud;
        const size = Math.max(0.57, p.radius * scale) * (1 + cloud * p.depth * 0.35);
        ctx.fillRect(x-size*.8, y-size*.8, size*1.6, size*1.6);
      }

    });
    if (cloud > 0.025) frame = requestAnimationFrame(draw);
  }

  function requestDraw() {
    measureScroll = true;
    if (active && onscreen && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function configure() {
    hero.style.setProperty('--header-size', header.offsetHeight + 'px');
    active = !motion.matches && window.innerHeight - header.offsetHeight >= 420;
    hero.classList.toggle('story-active', active);
    cancelAnimationFrame(frame);
    frame = 0;
    current = -1;
    paintedHold = -1;
    if (!active) {
      chapters.forEach(chapter => chapter.removeAttribute('aria-hidden'));
      return;
    }
    const stageBox = stage.getBoundingClientRect();
    const box = headline.getBoundingClientRect();
    width = stageBox.width;
    height = stageBox.height;
    left = box.left - stageBox.left;
    top = box.top - stageBox.top;
    scale = box.width / maskWidth;
    centerY = top + box.height / 2;
    const small = width <= 620;
    if (compact !== small) {
      compact = small;
      const shapes = chapters.map((chapter, index) =>
        sampleChapter(mask, chapter.querySelector('h2').textContent, symbols[index], small ? 5 : 4));
      groups = makeParticles(shapes);
    }
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    requestDraw();
  }

  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    if (onscreen) requestDraw();
  }).observe(stage);
  window.addEventListener('scroll', requestDraw, { passive: true });
  document.addEventListener('visibilitychange', requestDraw);
  window.addEventListener('resize', configure);
  const observer = new ResizeObserver(configure);
  observer.observe(header);
  observer.observe(headline);
  motion.addEventListener('change', configure);
  configure();
}
