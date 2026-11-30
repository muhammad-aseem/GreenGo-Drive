// Sample each headline once. Scrolling moves the same dots between letter shapes.
export function startStory() {
  const hero = document.querySelector('#home');
  const stage = hero.querySelector('.story-stage');
  const header = document.querySelector('.header');
  const canvas = hero.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const chapters = [...hero.querySelectorAll('article')];
  const nav = hero.querySelector('.chapter-nav');
  const width = canvas.width;
  const height = canvas.height;
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height;
  const ink = mask.getContext('2d', { willReadFrequently: true });
  const shapes = chapters.map(chapter => {
    const word = chapter.querySelector('h2').textContent;
    ink.clearRect(0, 0, width, height);
    ink.font = 'bold 136px Arial, sans-serif';
    ink.fillText(word, 2, 116);
    const pixels = ink.getImageData(0, 0, width, height).data;
    const points = [];
    for (let x = 2; x < width; x += 4) {
      for (let y = 2; y < height; y += 4) {
        if (pixels[(y * width + x) * 4 + 3] > 100) points.push([x, y]);
      }
    }
    return points;
  });
  const count = Math.max(...shapes.map(points => points.length));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;
  let previous = -1;
  let pending = false;
  const controls = chapters.map((chapter, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Show ' + chapter.querySelector('h2').textContent);
    button.addEventListener('click', () => {
      const start = window.scrollY + hero.getBoundingClientRect().top - header.offsetHeight;
      const travel = hero.offsetHeight - stage.offsetHeight;
      window.scrollTo({ top: start + travel * (index + 0.25) / chapters.length, behavior: 'smooth' });
    });
    nav.append(button);
    return button;
  });

  function paint() {
    pending = false;
    if (!active) return;
    const travel = hero.offsetHeight - stage.offsetHeight;
    const progress = Math.max(0, Math.min(1, (header.offsetHeight - hero.getBoundingClientRect().top) / travel));
    if (progress === previous) return;
    previous = progress;
    const position = progress * chapters.length;
    const from = Math.min(Math.floor(position), chapters.length - 1);
    const to = Math.min(from + 1, chapters.length - 1);
    // Hold the formed word before scattering and gathering into the next word.
    const phase = Math.max(0, Math.min(1, (position - from - 0.45) / 0.55));
    const mix = phase * phase * (3 - 2 * phase);
    const spread = from === to ? 0 : Math.sin(Math.PI * mix);
    const current = mix < 0.5 ? from : to;
    chapters.forEach((chapter, index) => {
      chapter.hidden = index !== current;
      controls[index].setAttribute('aria-current', String(index === current));
    });
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = shapes[from][Math.floor(i * shapes[from].length / count)];
      const b = shapes[to][Math.floor(i * shapes[to].length / count)];
      const x = a[0] + (b[0] - a[0]) * mix + Math.sin(i * 13.7) * spread * 45;
      const y = a[1] + (b[1] - a[1]) * mix + Math.cos(i * 7.3) * spread * 28;
      ctx.moveTo(x + 1.8, y);
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    }
    ctx.fillStyle = '#39268d';
    ctx.fill();
  }

  function configure() {
    hero.style.setProperty('--header-size', header.offsetHeight + 'px');
    active = !motion.matches && window.innerHeight - header.offsetHeight >= 420;
    hero.classList.toggle('story-active', active);
    if (!active) chapters.forEach(chapter => { chapter.hidden = false; });
    previous = -1;
    paint();
  }
  window.addEventListener('scroll', () => {
    if (!active || pending) return;
    pending = true;
    requestAnimationFrame(paint);
  }, { passive: true });
  window.addEventListener('resize', configure);
  new ResizeObserver(configure).observe(header);
  motion.addEventListener('change', configure);
  configure();
}
