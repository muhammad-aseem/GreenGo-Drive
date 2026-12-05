export function startFleet(fleet, motion, onEnquire) {
  const gallery = document.querySelector('.carousel');
  const photos = gallery.querySelector('.gallery-photos');
  const track = gallery.querySelector('.gallery-track');
  const caption = gallery.querySelector('.gallery-caption');
  const name = caption.querySelector('.gallery-name');
  const category = caption.querySelector('.gallery-category');
  const price = caption.querySelector('.gallery-price');
  const enquiry = caption.querySelector('.gallery-enquire');
  const counter = gallery.querySelector('.gallery-count');
  const playback = gallery.querySelector('.playback');
  const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const count = fleet.length;
  const section=gallery.closest('section');
  const header=document.querySelector('.header');
  let scrollSlot=-1, tick=0;
  let current = 0;
  let paused = false;
  let visible = false;
  let hovered = false;
  let timer;
  let pointer;

  if (count < 2) gallery.querySelector('.gallery-dock').hidden = true;
  if (!count) {
    name.textContent = 'Ask about our fleet';
    return;
  }

  const slides = fleet.map((car, index) => {
    const photo = new Image();
    photo.className = 'gallery-photo';
    photo.alt = '';
    photo.decoding = 'async';
    photo.loading = 'lazy';
    photo.src = car.photo;
    photos.append(photo);

    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'gallery-thumb';
    thumb.setAttribute('aria-label', 'Show ' + car.name);
    const miniature = photo.cloneNode();
    miniature.className = '';
    const label = document.createElement('span');
    label.textContent = car.name;
    thumb.append(miniature, label);
    thumb.addEventListener('click', () => {
      gallery.focus({ preventScroll: true });
      move(index);
    });
    track.append(thumb);
    return { photo, thumb };
  });

  function schedule() {
    clearTimeout(timer);
    playback.hidden = motion.matches;
    playback.classList.toggle('paused', paused);
    playback.setAttribute('aria-label', paused ? 'Start autoplay' : 'Pause autoplay');
    if (count > 1 && visible && !hovered && !gallery.matches(':focus-within') && !document.hidden && !paused && !motion.matches) {
      timer = setTimeout(() => move(current + 1), 6500);
    }
  }

  function render() {
    const car = fleet[current];
    name.textContent = car.name;
    name.dispatchEvent(new Event('car-title-change',{bubbles:true}));
    category.textContent = car.category;
    price.hidden = !Number.isFinite(car.suggestedPriceUSD);
    if (!price.hidden) price.textContent = 'Suggested vehicle price · $' + money.format(car.suggestedPriceUSD) + ' USD';
    counter.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(count).padStart(2, '0');
    slides.forEach(({ photo, thumb }, index) => {
      const ahead = (index - current + count) % count;
      const inTrack = ahead >= 1 && ahead <= 3;
      photo.classList.toggle('is-current', ahead === 0);
      // Cards move through three visible slots. The nearest offstage position
      // keeps the wrap from last car to first moving in the same direction.
      const slot = ahead === 0 ? -1 : Math.min(ahead - 1, 3);
      thumb.style.setProperty('--slot', slot);
      thumb.style.zIndex = String(4 - slot);
      thumb.classList.toggle('in-track', inTrack);
      thumb.inert = !inTrack;
      thumb.setAttribute('aria-hidden', String(!inTrack));
    });
    schedule();
  }

  function move(index) {
    const next = (index + count) % count;
    if (next === current) return;
    current = next;
    render();

  }

  enquiry.addEventListener('click', () => onEnquire(fleet[current]));
  gallery.querySelector('.previous').addEventListener('click', () => move(current - 1));
  gallery.querySelector('.next').addEventListener('click', () => move(current + 1));
  playback.addEventListener('click', () => { paused = !paused; schedule(); });
  gallery.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (track.contains(document.activeElement)) gallery.focus({ preventScroll: true });
    move(current + (event.key === 'ArrowRight' ? 1 : -1));
  });

  gallery.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button,a')) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    gallery.setPointerCapture(event.pointerId);
  });
  gallery.addEventListener('pointerup', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) move(current + (dx < 0 ? 1 : -1));
  });
  gallery.addEventListener('lostpointercapture', () => { pointer = null; });
  gallery.addEventListener('pointerenter', event => { hovered = event.pointerType === 'mouse'; schedule(); });
  gallery.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  gallery.addEventListener('focusin', schedule);
  gallery.addEventListener('focusout', () => setTimeout(schedule, 0));
  motion.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: 0.35 }).observe(gallery);
  function syncScroll() {
    tick=0;
    if(!section.classList.contains('scroll-fleet'))return;
    const travel=section.offsetHeight-gallery.offsetHeight;
    const distance=header.offsetHeight-section.getBoundingClientRect().top;
    if(distance < -1 || distance > travel+1){scrollSlot=-1;return;}
    const slot=Math.max(0,Math.min(count-1,Math.round(distance/Math.max(1,travel)*(count-1))));
    if(slot!==scrollSlot){scrollSlot=slot;move(slot);}
  }
  function requestSync(){if(!tick)tick=requestAnimationFrame(syncScroll);}
  function pin(){
    section.classList.toggle('scroll-fleet',!motion.matches && count>1 && innerHeight-header.offsetHeight>=320);
    section.style.setProperty('--fleet-travel',Math.min(520,Math.max(180,innerHeight*.38))*(count-1)+'px');
    requestSync();
  }
  window.addEventListener('scroll',()=>{if(visible || scrollSlot>=0)requestSync();},{passive:true});
  new IntersectionObserver(([e])=>{if(e.isIntersecting)requestSync();}).observe(gallery);
  window.addEventListener('resize',pin);
  motion.addEventListener('change',pin);
  pin();
  render();
  return car => {
    const index = fleet.indexOf(car);
    if(index<0)return;
    const travel=section.offsetHeight-gallery.offsetHeight;
    const target=scrollY+section.getBoundingClientRect().top-header.offsetHeight+travel*index/Math.max(1,count-1);
    history.replaceState(null,'','#fleet');
    window.scrollTo({top:target,behavior:'instant'});
    gallery.focus({preventScroll:true});scrollSlot=index;move(index);
  };
}
