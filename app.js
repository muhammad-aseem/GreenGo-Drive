import { fleet, whatsappNumber } from './config.js';
import { startGuide } from './guide.js';
import { startGalaxy } from './galaxy.js';
import { startFleet } from './fleet.js';
import { startStory } from './story.js';
import { startCollection } from './collection.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const choice = document.querySelector('#car-choice');
const form = document.querySelector('#callback');
const phone = document.querySelector('#phone');
const status = form.querySelector('.status');
const contactConfigured = /^[1-9][0-9]{6,14}$/.test(whatsappNumber);
let selectedCar = '';

startStory();
function enquire(subject) {
  selectedCar = subject;
  choice.textContent = 'Enquiring about the ' + subject;
  choice.hidden = false;
}
const showCar = startFleet(fleet, reducedMotion, car => enquire(car.name));
startGuide(fleet, showCar, reducedMotion);
startCollection(reducedMotion,enquire);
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

const header=document.querySelector('.header');
const nav=header.querySelector('nav');
const toggle=header.querySelector('.nav-toggle');
function menu(open) {
  toggle.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('open',open);
}
toggle.addEventListener('click',()=>menu(toggle.getAttribute('aria-expanded')!=='true'));
header.addEventListener('click',e=>{if(e.target.closest('a'))menu(false);});
header.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('open')){menu(false);toggle.focus();}});
document.addEventListener('pointerdown',e=>{if(!header.contains(e.target))menu(false);});
new ResizeObserver(()=>document.documentElement.style.setProperty('--site-header',header.offsetHeight+'px')).observe(header);
