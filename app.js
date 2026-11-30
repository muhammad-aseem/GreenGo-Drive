import { fleet, whatsappNumber } from './config.js';
import { startGuide } from './guide.js';
import { startGalaxy } from './galaxy.js';
import { startFleet } from './fleet.js';
import { startStory } from './story.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const choice = document.querySelector('#car-choice');
const form = document.querySelector('#callback');
const phone = document.querySelector('#phone');
const status = form.querySelector('.status');
const contactConfigured = /^[1-9][0-9]{6,14}$/.test(whatsappNumber);
let selectedCar = '';

startStory();
const showCar = startFleet(fleet, reducedMotion, car => {
  selectedCar = car.name;
  choice.textContent = `Enquiring about the ${car.name}`;
  choice.hidden = false;
});
startGuide(fleet, showCar, reducedMotion);
startGalaxy(reducedMotion);
if (!contactConfigured) status.textContent = 'Online callback requests and WhatsApp chat are currently unavailable.';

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
