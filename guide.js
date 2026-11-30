// Each edit refers to an inventory ID, so a reordered fleet still opens the
// correct car. Removing a vehicle also removes its entry from the guide.
const drives = [
  { id:1, title:'City mornings', text:'A coffee stop, a tight parking space, a few streets you know by heart. Start with the Economy Hatchback for a day around town.' },
  { id:7, title:'The long way home', text:'Choose the coast road or follow the hills. The open-top Convertible Roadster is the pick for a drive that’s part of the plan.' },
  { id:3, title:'A weekend away', text:'Put the Compact Crossover SUV on your shortlist for an overnight trip. Tell us how many people and bags are coming along.' },
];

export function startGuide(fleet, showCar, motion) {
  const section = document.querySelector('.drive-guide');
  const photos = section.querySelector('.guide-photos');
  const stories = section.querySelector('.guide-stories');
  const caption = section.querySelector('figcaption');
  const entries = [];
  for (const drive of drives) {
    const car = fleet.find(item => item.id === drive.id);
    if (!car) continue;
    const image = new Image();
    image.src = car.photo;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    photos.append(image);
    const article = document.createElement('article');
    const mobilePhoto = image.cloneNode();
    mobilePhoto.className = 'guide-inline-photo';
    const title = document.createElement('h3');
    title.textContent = drive.title;
    const copy = document.createElement('p');
    copy.textContent = drive.text;
    const link = document.createElement('a');
    link.className = 'button guide-link';
    link.href = '#fleet';
    link.textContent = 'View ' + car.name;
    link.addEventListener('click', () => showCar(car));
    article.append(mobilePhoto, title, copy, link);
    stories.append(article);
    entries.push({ article, image, car });
  }
  if (!entries.length) return;
  section.hidden = false;

  let active = -1;
  let frame = 0;
  let visible = false;
  function update() {
    frame = 0;
    const center = innerHeight * .55;
    let closest = 0;
    let distance = Infinity;
    entries.forEach(({ article }, i) => {
      const box = article.getBoundingClientRect();
      const delta = Math.abs(box.top + box.height / 2 - center);
      if (delta < distance) { distance = delta; closest = i; }
    });
    if (closest !== active) {
      active = closest;
      entries.forEach(({ image, article }, i) => {
        image.classList.toggle('selected', i === active);
        article.classList.toggle('selected', i === active);
      });
      caption.textContent = entries[active].car.name;
    }
    const box = section.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -box.top / Math.max(1,box.height-innerHeight)));
    section.style.setProperty('--guide-progress', motion.matches ? 0 : progress);
  }
  function requestUpdate() {
    if (visible && !frame) frame = requestAnimationFrame(update);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestUpdate();
  }).observe(section);
  window.addEventListener('scroll', requestUpdate, { passive:true });
  window.addEventListener('resize', requestUpdate);
  motion.addEventListener('change', requestUpdate);
  update();
}
