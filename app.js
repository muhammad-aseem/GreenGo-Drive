import { fleet, sampleFleet, whatsappNumber } from './config.js';

import { startStory } from "./story.js";
startStory();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const carousel = document.querySelector('.carousel');
const cards = carousel.querySelector('.cards');
const dots = carousel.querySelector('.dots');
const playback = carousel.querySelector('.playback');
const backdrop = document.querySelector('.fleet-backdrop');
const note = document.querySelector('#fleet-note');
const choice = document.querySelector('#car-choice');
const form = document.querySelector('#callback');
const phone = document.querySelector('#phone');
const status = form.querySelector('.status');
const contactConfigured = /^[1-9][0-9]{6,14}$/.test(whatsappNumber);
let current = 0;
let selectedCar = '';
let paused = false;
let visible = false;
let hovered = false;
let timer;

if (!sampleFleet) note.textContent = 'Explore the fleet and ask us to confirm availability for your dates.';
if (!fleet.length) note.textContent = 'Ask us which cars are available for your dates.';
if (fleet.length < 2) carousel.querySelector('.controls').hidden = true;
if (!contactConfigured) status.textContent = 'Online callback requests and WhatsApp chat are currently unavailable.';

function setImage(element, car) {
  element.style.setProperty('--image', car.image ?? '0%');
  if (car.photo) {
    element.style.setProperty('--photo', `url(${JSON.stringify(car.photo)})`);
    element.style.setProperty('--photo-size', 'cover');
    element.style.setProperty('--image', '50%');
  } else {
    element.style.removeProperty('--photo');
    element.style.removeProperty('--photo-size');
  }
}

fleet.forEach((car, index) => {
  const card = document.createElement('article');
  card.className = 'car';
  card.setAttribute('aria-roledescription', 'slide');
  card.innerHTML = '<div class="car-image" aria-hidden="true"></div><div class="car-info"><div><p></p><h3></h3><p></p></div><a href="#contact">Enquire <span class="arrow" aria-hidden="true"></span></a></div>';
  setImage(card.querySelector('.car-image'), car);
  const [category, details] = card.querySelectorAll('p');
  category.textContent = car.category;
  details.textContent = car.details;
  card.querySelector('h3').textContent = car.name;
  card.querySelector('a').addEventListener('click', () => {
    selectedCar = car.name;
    choice.textContent = `Enquiring about the ${car.name}`;
    choice.hidden = false;
  });
  cards.append(card);

  const dot = document.createElement('button');
  dot.className = 'dot';
  dot.type = 'button';
  dot.setAttribute('aria-label', `Show ${car.name}`);
  dot.addEventListener('click', () => move(index));
  dots.append(dot);
});

function render() {
  if (fleet.length) setImage(backdrop, fleet[current]);
  Array.from(cards.children).forEach((card, index) => {
    const offset = (index - current + fleet.length) % fleet.length;
    const side = offset === 0 ? 0 : offset <= fleet.length / 2 ? 1 : -1;
    const depth = Math.min(offset, fleet.length - offset);
    card.style.setProperty('--side', side);
    card.style.setProperty('--depth', depth);
    card.style.setProperty('--layer', 10 - depth);
    card.style.setProperty('--opacity', depth === 0 ? 1 : depth === 1 ? 0.74 : 0);
    card.setAttribute('aria-hidden', String(depth !== 0));
    card.inert = depth !== 0;
    dots.children[index].setAttribute('aria-current', String(depth === 0));
  });
}

function schedule() {
  clearTimeout(timer);
  playback.hidden = reducedMotion.matches;
  playback.textContent = paused ? '▶' : 'Ⅱ';
  playback.setAttribute('aria-label', paused ? 'Start autoplay' : 'Pause autoplay');
  if (fleet.length > 1 && !paused && visible && !hovered && !carousel.matches(':focus-within') && !document.hidden && !reducedMotion.matches) {
    timer = setTimeout(() => move(current + 1), 5000);
  }
}

function move(index) {
  if (!fleet.length) return;
  current = (index + fleet.length) % fleet.length;
  render();
  schedule();
}

carousel.querySelector('.previous').addEventListener('click', () => move(current - 1));
carousel.querySelector('.next').addEventListener('click', () => move(current + 1));
playback.addEventListener('click', () => {
  paused = !paused;
  schedule();
});
carousel.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  move(current + (event.key === 'ArrowRight' ? 1 : -1));
});
carousel.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') hovered = true;
  schedule();
});
carousel.addEventListener('pointerleave', () => { hovered = false; schedule(); });
carousel.addEventListener('focusin', schedule);
carousel.addEventListener('focusout', () => setTimeout(schedule, 0));
document.addEventListener('visibilitychange', schedule);
reducedMotion.addEventListener('change', schedule);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}, { threshold: 0.35 }).observe(carousel);
render();

phone.addEventListener('input', () => {
  const cursor = phone.selectionStart ?? phone.value.length;
  const cleaned = phone.value.replace(/[^0-9]/g, '');
  if (cleaned === phone.value) return;
  const position = phone.value.slice(0, cursor).replace(/[^0-9]/g, '').length;
  phone.value = cleaned;
  phone.setSelectionRange(position, position);
});

function openChat(message) {
  if (!contactConfigured) {
    status.textContent = 'Online callback requests and WhatsApp chat are currently unavailable.';
    return;
  }
  location.assign(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const details = new FormData(form);
  const name = String(details.get('name')).trim();
  if (!name) {
    form.elements.name.setCustomValidity('Enter your name.');
    form.elements.name.reportValidity();
    return;
  }
  openChat(`Hi GreenGo Drive! I’d like a callback${selectedCar ? ` about the ${selectedCar}` : ''}.\nName: ${name}\nPhone: ${details.get('phone')}\nEmail: ${details.get('email')}`);
});
form.elements.name.addEventListener('input', () => form.elements.name.setCustomValidity(''));
document.querySelector('#whatsapp').addEventListener('click', () => {
  openChat(`Hi GreenGo Drive! I’d like to ask about ${selectedCar ? `the ${selectedCar}` : 'a car rental'}.`);
});

const sections = [...document.querySelectorAll('main section')];
sections.forEach((section, sectionIndex) => {
  const particles = section.querySelector('.particles');
  if (!particles) return;
  for (let index = 0; index < 26; index += 1) {
    const particle = document.createElement('span');
    particle.className = 'particle';
    particle.style.setProperty('--x', `${(index * 37 + sectionIndex * 17) % 100}%`);
    particle.style.setProperty('--y', `${(index * 53 + 11) % 100}%`);
    particle.style.setProperty('--size', `${2 + index % 4}px`);
    particle.style.setProperty('--dx', `${(index % 5 - 2) * 35}px`);
    particle.style.setProperty('--dy', `${40 + index % 7 * 20}px`);
    particles.append(particle);
  }
});

let frame = 0;
function updateScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    const viewport = window.innerHeight;
    const drifts = sections.map(section => {
      const { top, height } = section.getBoundingClientRect();
      return Math.max(-1, Math.min(1, (viewport / 2 - top - height / 2) / viewport));
    });
    sections.forEach((section, index) => section.style.setProperty('--drift', reducedMotion.matches ? 0 : drifts[index]));
    frame = 0;
  });
}
window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('resize', updateScroll);
reducedMotion.addEventListener('change', updateScroll);
updateScroll();
