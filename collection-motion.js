// Model controls move the strip inside a clipped frame. Page scrolling stays native.
export function startArrivalSlider(track, slides, rail) {
  const buttons = [...rail.children];
  let selected = -1;
  function select(index) {
    if (index === selected || index < 0 || index >= slides.length) return;
    selected = index;
    slides[index].querySelector('img').loading = 'eager';
    track.style.transform = 'translateY(' + (-100 * index) + '%)';
    slides.forEach((slide, i) => { slide.inert = i !== index; });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  rail.addEventListener('keydown', event => {
    const targets = {ArrowDown:selected + 1, ArrowUp:selected - 1, Home:0, End:slides.length - 1};
    const next = targets[event.key];
    if (!Number.isInteger(next) || next < 0 || next >= slides.length) return;
    event.preventDefault();
    buttons[next].focus({preventScroll:true});
    select(next);
  });
  select(0);
  return select;
}

// A track has one row per digit. Only transforms animate, while assistive
// technology receives the final formatted amount immediately.
export function createPaymentReels(heading, motion, format) {
  const label = heading.querySelector('.price-label');
  const face = heading.querySelector('.price-face');
  let goal = null;
  let version = 0;
  const tracks = new Map();

  function rest() {
    for (const track of tracks.values()) track.animation.cancel();
    tracks.clear();
    face.textContent = format(goal / 100);
  }
  motion.addEventListener('change', () => {
    if (motion.matches && goal !== null) { version++; rest(); }
  });

  return function show(cents) {
    if (goal === cents) return;
    const previous = goal;
    goal = cents;
    const turn = ++version;
    const text = format(cents / 100);
    label.textContent = text + ' per month';
    if (previous === null || motion.matches || !face.animate) { rest(); return; }

    const currentPositions = new Map();
    for (const [place, track] of tracks) {
      const progress = track.animation.effect.getComputedTiming().progress ?? 0;
      currentPositions.set(place, track.start + (track.end - track.start) * progress);
      track.animation.cancel();
    }
    tracks.clear();
    const fragment = document.createDocumentFragment();
    const direction = cents > previous ? 1 : -1;
    let place = text.split('.')[0].replace(/\D/g,'').length - 1;
    const animations = [];
    for (const char of text) {
      if (!/\d/.test(char)) { fragment.append(char); continue; }
      const digit = Number(char);
      const oldDigit = Math.floor(previous / 10 ** (place + 2)) % 10;
      const start = currentPositions.get(place) ?? oldDigit;
      const turns = direction > 0 ? Math.ceil((start - digit) / 10) : Math.floor((start - digit) / 10);
      let end = digit + 10 * turns;
      if (place <= 1 && Math.abs(end - start) < 3) end += direction * 10;
      const base = Math.floor(Math.min(start, end));
      const top = Math.ceil(Math.max(start, end));
      const window = document.createElement('span');
      window.className = 'price-digit';
      const strip = document.createElement('span');
      strip.className = 'price-strip';
      for (let n = base; n <= top; n++) {
        const row = document.createElement('span');
        row.textContent = String(((n % 10) + 10) % 10);
        strip.append(row);
      }
      window.append(strip);
      fragment.append(window);
      if (Math.abs(end - start) > 0.001) {
        const translate = position => 'translateY(' + ((base - position) * 100) + '%)';
        const animation = strip.animate([{transform:translate(start)}, {transform:translate(end)}],
          {duration:550 + Math.max(0, 4 - place) * 29, easing:'cubic-bezier(.32,0,.16,1)', fill:'both'});
        tracks.set(place, {start,end,animation});
        animations.push(animation.finished);
      }
      place--;
    }
    face.replaceChildren(fragment);
    Promise.all(animations).then(() => { if (turn === version) rest(); }, () => {});
  };
}
