// The cloud is painted once. The compositor rotates the texture independently of scrolling.
function galaxyTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 920;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  let seed = 7841;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 880; i++) {
    const radius = Math.pow(rand(), .73);
    const angle = i % 3 * Math.PI * 2 / 3 + radius * 5.4 + (rand() - .5) * (.25 + radius * .55);
    ctx.fillStyle = radius < .48 ? '#bb834d' : '#a088be';
    ctx.globalAlpha = .35 + rand() * .55;
    ctx.beginPath();
    ctx.arc(460 + Math.cos(angle) * radius * 449, 460 + Math.sin(angle) * radius * 449, .5 + rand() * 1.25, 0, Math.PI * 2);
    ctx.fill();
  }
  return c.toDataURL();
}

function wordPoints(ink, mask, width, height) {
  const box = ink.parentElement.getBoundingClientRect();
  mask.canvas.width = width;
  mask.canvas.height = height;
  const walker = document.createTreeWalker(ink, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const style = getComputedStyle(node.parentElement);
    mask.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    mask.letterSpacing = style.letterSpacing;
    const metrics = mask.measureText('Mg');
    const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * .8;
    const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * .2;
    for (const word of node.textContent.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      mask.fillText(word[0], r.left - box.left, r.top - box.top + (r.height - ascent - descent) / 2 + ascent);
    }
  }
  const pixels = mask.getImageData(0, 0, width, height).data;
  const step = Math.max(2, Math.ceil(Math.sqrt(width * height / 12500)));
  const points = [];
  for (let y=1; y<height; y+=step) {
    for (let x=1+(Math.floor(y/step)%2); x<width; x+=step) {
      if (pixels[(y*width+x)*4+3] > 100) points.push(x,y);
    }
  }
  return { points, step };
}

export function startGalaxy(motion) {
  const mask = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
  if (!mask) return;
  const headingSelector = '.gallery-name, #guide-title, .guide-stories h3, #details-title, #contact-title, #payment-title, #studio-title';
  const titles = [...document.querySelectorAll(headingSelector)];
  const revealed = new WeakSet();
  const visible = new Set();
  const active = new Map();
  const zones = [...document.querySelectorAll('.story-stage,.carousel,.drive-guide,.rental-details,.contact,.payment-section')];
  let texture = '';
  let frame = 0;
  function finish(el) {
    const item = active.get(el);
    if (!item) return;
    item.canvas.remove();
    el.classList.remove('forming-title');
    el.style.removeProperty('--ink-alpha');
    active.delete(el);
  }
  function animate(time) {
    frame = 0;
    for (const [el, item] of active) {
      const t = Math.max(0, Math.min(1, (time-item.start)/620));
      if (t === 1 || document.hidden || motion.matches) { finish(el); continue; }
      const spread = (1-t)**3;
      const {ctx, points, step, width, height} = item;
      ctx.clearRect(0,0,width,height);
      ctx.globalAlpha = Math.min(1,t*6) * Math.min(1,(1-t)*5);
      ctx.fillStyle = item.color;
      for(let i=0;i<points.length;i+=2) {
        const x = points[i] + spread * ((i*17 % 139)-69);
        const y = points[i+1] + spread * ((i*29 % 89)-44);
        ctx.fillRect(x,y,step*.79,step*.79);
      }
      el.style.setProperty('--ink-alpha',String(Math.max(.16,(t-.62)/.38)));
    }
    if(active.size) frame = requestAnimationFrame(animate);
  }
  function reveal(el) {
    if(motion.matches || !visible.has(el) || revealed.has(el) || document.hidden) return;
    finish(el);
    let ink = el.querySelector(':scope > .heading-ink');
    if (!ink) {
      ink = document.createElement('span'); ink.className = 'heading-ink';
      ink.append(...el.childNodes); el.append(ink);
    }
    const width = el.clientWidth, height = el.clientHeight;
    if(!width || !height || !ink.textContent.trim()) return;
    const sample = wordPoints(ink,mask,width,height);
    if (!sample.points.length) return;
    revealed.add(el);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const density = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.ceil(width*density); canvas.height = Math.ceil(height*density);
    const ctx = canvas.getContext('2d');
    if(!ctx) return;
    ctx.scale(density,density);
    el.append(canvas); el.classList.add('forming-title');
    active.set(el,{ctx,canvas,...sample,start:performance.now(),width,height,color:el.closest('.fleet,.rental-details')?'#ffead8':'#765086'});
    if (!frame) frame=requestAnimationFrame(animate);
  }
  titles.forEach(el=>el.classList.add('dust-title'));
  const watch = new IntersectionObserver(entries=>{
    for (const e of entries) {
      if(e.isIntersecting) { visible.add(e.target); reveal(e.target); }
      else { visible.delete(e.target); finish(e.target); }
    }
  },{threshold:.12});
  titles.forEach(el=>watch.observe(el));
  document.addEventListener('car-title-change',event=>{
    finish(event.target); revealed.delete(event.target); reveal(event.target);
  });
  const zoneWatch = new IntersectionObserver(entries=>{
    for (const e of entries) e.target.classList.toggle('dust-visible',e.isIntersecting);
  });
  function configure() {
    for(const el of active.keys()) finish(el);
    if(motion.matches) return;
    if(!texture) {
      texture=galaxyTexture();
      for(const zone of zones) {
        const dust=document.createElement('div'); dust.className='ambient-dust'; dust.setAttribute('aria-hidden','true');
        const arm=document.createElement('i'); arm.style.backgroundImage='url('+texture+')'; dust.append(arm); zone.prepend(dust); zoneWatch.observe(zone);
      }
    }
  }
  function scrollStart(){ document.documentElement.classList.toggle('journey-started',scrollY>1); }
  let started = scrollY>1;
  scrollStart();
  window.addEventListener('scroll',()=>{const next=scrollY>1;if(next!==started){started=next;scrollStart();}},{passive:true});
  motion.addEventListener('change',configure);
  configure();
}
