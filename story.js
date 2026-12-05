import { createPointLayer } from './particle-layer.js';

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
  return groups.map(particles => Float32Array.from(particles.flatMap(p => [
    p.ringX,p.ringY,p.depth,p.radius,...p.targets.flatMap(point => [point.x,point.y])
  ])));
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
  let layer;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskWidth;
  maskCanvas.height = maskHeight;
  const mask = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!mask) return;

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
  let startY=0, travel=1, openingAlpha=-1, layoutKey='';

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
      progress = clamp((window.scrollY-startY)/travel);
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
    if(openingAlpha!==openingOpacity){
      opening.style.opacity=String(openingOpacity);
      opening.setAttribute('aria-hidden',String(openingOpacity===0));
      openingAlpha=openingOpacity;
    }

    // At the midpoint the points occupy a tilted, three-arm spiral. Both the twist
    // and the blend depend only on scroll position, including on the way back.
    const cloud = next === 0 ? 1 - mix : Math.sin(Math.PI * mix);
    // A loose ribbon keeps drifting if the visitor pauses mid-transition.
    // The formed letters stay still for the full reading interval.
    const rotation = progress * turn * 1.7 - 0.45 + 0.22 * Math.sin(now / 3100) * cloud;
    layer.paint({from,next,mix,cloud,cos:Math.cos(rotation),sin:Math.sin(rotation),
      alpha:ease(progress/.024)*(1-cloud*.25)});
    if (cloud > 0.025) frame = requestAnimationFrame(draw);
  }

  function requestDraw() {
    measureScroll = true;
    if (active && onscreen && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }

  function configure() {
    hero.style.setProperty('--header-size', header.offsetHeight + 'px');
    active = !motion.matches && window.innerHeight - header.offsetHeight >= 420;
    if(active){layer ??= createPointLayer(canvas);active=layer.usable;}
    hero.classList.toggle('story-active', active);
    if (!active) {
      cancelAnimationFrame(frame);frame=0;layoutKey='';current=-1;paintedHold=-1;
      chapters.forEach(chapter => chapter.removeAttribute('aria-hidden'));
      return;
    }
    const stageBox = stage.getBoundingClientRect();
    const box = headline.getBoundingClientRect();
    startY=window.scrollY+hero.getBoundingClientRect().top-header.offsetHeight;
    travel=Math.max(1,hero.offsetHeight-stage.offsetHeight);
    const width=stageBox.width, height=stageBox.height;
    const left=box.left-stageBox.left, top=box.top-stageBox.top;
    const scale=box.width/maskWidth, centerY=top+box.height/2;
    const key=[width,height,left,top,box.width,box.height,devicePixelRatio].map(Math.round).join('/');
    if(key===layoutKey){requestDraw();return;}
    layoutKey=key;paintedHold=-1;
    const small = width <= 620;
    if (compact !== small) {
      compact = small;
      const shapes = chapters.map((chapter, index) =>
        sampleChapter(mask, chapter.querySelector('h2').textContent, symbols[index], small ? 5 : 4));
      groups = makeParticles(shapes);
    }
    const spanX=width*(small?.57:.47);
    const spanY=Math.min(height*(small?.16:.27),spanX*.67);
    // Clear only the band that can contain text or a particle orbit.
    const offset=Math.max(0,Math.floor(Math.min(top,centerY-spanY*1.25))-5);
    const bottom=Math.min(height,Math.ceil(Math.max(top+box.height,centerY+spanY*1.25))+5);
    layer.configure({width,height:Math.max(1,bottom-offset),offset,left,top:top-offset,scale,
      centerX:width*(small?.5:.55),centerY:centerY-offset,spanX,spanY,
      density:Math.min(window.devicePixelRatio||1,1.5)},groups);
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
