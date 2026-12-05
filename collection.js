import {createPaymentReels, startArrivalSlider} from './collection-motion.js';

const cars = [
  {id:'revuelto',make:'Lamborghini',model:'Revuelto',low:670000,high:780000,range:'$670,000 – $780,000+',detail:'Estimated configured builds run from $710,000 to $780,000.'},
  {id:'f80',make:'Ferrari',model:'F80',low:3735000,high:3900000,range:'$3,735,000 – $3,900,000',detail:'799-car series · €3.6M in Europe. Estimated secondary-market pricing is $5.5M–$7M.'},
  {id:'tourbillon',make:'Bugatti',model:'Tourbillon',low:4100000,high:4500000,range:'$4,100,000 – $4,500,000+',detail:'250-car series · €3.8M net in Europe. Bespoke options can take the estimate above $4.5M.'},
  {id:'jesko',make:'Koenigsegg',model:'Jesko',low:3000000,high:4000000,range:'$3,000,000 – $4,000,000',detail:'Attack / Absolut · Estimated collector-market pricing is $4M–$5M+.'},
];
const plans = [
  {name:'Express',months:3,access:'Immediate access',timing:'Handover after the deposit clears and availability is confirmed.'},
  {name:'Flex',months:6,access:'Immediate access',timing:'Handover after the deposit clears and availability is confirmed.'},
  {name:'Staged',months:12,access:'Mid-plan access',timing:'Handover after payment 6 of 12, subject to availability.'},
  {name:'Extended',months:24,access:'At payoff',timing:'Handover after the final payment, subject to availability.'}
];
const fullName = car => car.make + ' ' + car.model;
const money = amount => amount.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(amount)?0:2,maximumFractionDigits:2});
const $ = selector => document.querySelector(selector);
function button(label, handler) {
  const b = document.createElement('button');
  b.type='button'; b.textContent=label; b.addEventListener('click',handler);
  return b;
}
export function startCollection(motion, enquire) {
  const picker=$('#plan-car'), basis=$('#plan-basis');
  const track=$('.arrival-track'), rail=$('.arrival-rail');
  let current=cars[0], plan=plans[0];
  const showMonthly = createPaymentReels($('#monthly-payment'), motion, money);
  function renderPlan() {
    const price=current[basis.value];
    const balanceCents=price*60;
    const regular=Math.floor(balanceCents/plan.months);
    const last=balanceCents-regular*(plan.months-1);
    $('#plan-caption').textContent=fullName(current)+' · '+plan.name;
    showMonthly(regular);
    $('#plan-total').textContent=money(price);
    $('#plan-deposit').textContent=money(price*.4);
    $('#plan-balance').textContent=money(balanceCents/100);
    $('#plan-timing').textContent=plan.months+' monthly payments. '+plan.timing;
    $('#plan-rounding').hidden=regular===last;
    $('#plan-rounding').textContent='Final payment '+money(last/100)+' to settle the balance.';
    for(const b of $('.plan-choices').children) b.setAttribute('aria-pressed',String(b.dataset.plan===plan.name));
  }
  function selectCar(car) {
    current=car;
    picker.value=car.id;
    renderPlan();
  }
  const slides=cars.map((car,i)=>{
    const slide=document.createElement('article');
    slide.className='arrival-slide';
    const image=new Image(); image.alt='Showroom illustration for the '+fullName(car);
    image.loading='lazy'; image.decoding='async'; image.src='assets/arrivals/'+car.id+'.webp';
    const content=document.createElement('div'); content.className='arrival-content';
    const make=document.createElement('p'); make.className='overline'; make.textContent=car.make;
    const title=document.createElement('h3'); title.textContent=car.model;
    const price=document.createElement('p'); price.className='arrival-price'; price.textContent=car.range;
    const caption=document.createElement('p'); caption.className='estimate-caption'; caption.textContent='2027 purchase estimate · USD before tax and options';
    const more=document.createElement('p');more.className='arrival-detail';more.textContent=car.detail;
    const links=document.createElement('div');links.className='actions';
    const link=document.createElement('a');
    link.className='button'; link.href='#installments'; link.textContent='View payment plans';
    link.addEventListener('click',()=>selectCar(car));
    links.append(link);
    content.append(make,title,price,caption,more,links);slide.append(image,content);track.append(slide);
    const tab=button(car.model,()=>goSlide(i)); tab.setAttribute('aria-label','Show '+fullName(car));rail.append(tab);
    picker.add(new Option(fullName(car),car.id));
    return slide;
  });
  const goSlide = startArrivalSlider(track, slides, rail);
  for(const p of plans) {
    const b=button('',()=>{plan=p;renderPlan();}); b.dataset.plan=p.name;
    const title=document.createElement('strong'); title.textContent=p.name+' · '+p.months+' months';
    const access=document.createElement('span'); access.textContent=p.access;b.append(title,access);$('.plan-choices').append(b);
  }
  picker.addEventListener('change',()=>selectCar(cars.find(c=>c.id===picker.value)));
  basis.addEventListener('change',renderPlan);
  $('#plan-enquire').addEventListener('click',()=>enquire(fullName(current)+' · '+plan.name+' purchase plan, '+plan.months+' months, '+money(current[basis.value])+' estimate'));
  selectCar(current);
}
