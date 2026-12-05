// Each edit refers to an inventory ID, so a reordered fleet still opens the
// correct car. Removing a vehicle also removes its entry from the guide.
const drives = [
  { id:1, title:'City mornings', budget:'Under $25,000', text:'At $22,000, the Economy Hatchback is the lowest-valued car in this fleet. Its small footprint suits tight city streets and parking spaces.' },
  { id:3, title:'A weekend away', budget:'Under $40,000', text:'The $35,000 Compact Crossover SUV adds space for an overnight trip while keeping the suggested value below the larger luxury SUV.' },
  { id:7, title:'The long way home', budget:'Under $75,000', text:'At $74,000, the Convertible Roadster puts an open roof and a two-seat layout within this budget. It suits a scenic drive for two.' },
  { id:10, title:'The supercar occasion', budget:'Under $300,000', text:'At $285,000, the Exotic Supercar is the fleet’s supercar pick at this budget. Its low, sculpted body gives a special-occasion drive a different character from the sports coupe.' },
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
    const budget = document.createElement('p');
    budget.className = 'guide-budget';
    budget.textContent = drive.budget + ' USD';
    const copy = document.createElement('p');
    copy.textContent = drive.text;
    const link = document.createElement('a');
    link.className = 'button guide-link';
    link.href = '#fleet';
    link.textContent = 'View ' + car.name;
    link.addEventListener('click', event => {
      event.preventDefault();
      showCar(car);
    });
    article.append(mobilePhoto, budget, title, copy, link);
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
