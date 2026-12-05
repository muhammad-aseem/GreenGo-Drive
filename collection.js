const cars = [
  {id:'revuelto',make:'Lamborghini',model:'Revuelto',low:670000,high:780000,range:'$670,000 – $780,000+',engine:'6.5-litre V12 hybrid',description:'A naturally aspirated V12 sits behind the cabin. Three electric motors complete the hybrid powertrain.',detail:'Estimated configured builds run from $710,000 to $780,000.',source:'https://www.lamborghini.com/en-en/models/revuelto-models/revuelto'},
  {id:'f80',make:'Ferrari',model:'F80',low:3735000,high:3900000,range:'$3,735,000 – $3,900,000',engine:'3.0-litre twin-turbo V6 hybrid',description:'A wide, 120-degree V6 leaves room for the turbos between its banks. The asymmetric cockpit gives the driver the central role.',detail:'799-car series · €3.6M in Europe. Estimated secondary-market pricing is $5.5M–$7M.',source:'https://www.ferrari.com/en-EN/auto/f80'},
  {id:'tourbillon',make:'Bugatti',model:'Tourbillon',low:4100000,high:4500000,range:'$4,100,000 – $4,500,000+',engine:'8.3-litre V16 hybrid',description:'Sixteen cylinders form two long banks behind the seats. Three electric motors support the naturally aspirated engine.',detail:'250-car series · €3.8M net in Europe. Bespoke options can take the estimate above $4.5M.',source:'https://newsroom.bugatti.com/en/press-releases/sound-of-a-new-era-the-bugatti-tourbillons-v16'},
  {id:'jesko',make:'Koenigsegg',model:'Jesko',low:3000000,high:4000000,range:'$3,000,000 – $4,000,000',engine:'5.0-litre twin-turbo V8',description:'Two turbochargers feed a V8 with a flat-plane crankshaft. The Attack pairs it with a prominent rear wing.',detail:'Attack / Absolut · Estimated collector-market pricing is $4M–$5M+.',source:'https://www.koenigsegg.com/technical-specifications-jesko-attack'},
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
  const stage = $('#model-stage'), studio=$('#studio'), picker=$('#plan-car'), basis=$('#plan-basis');
  const windowEl=$('.arrival-window'), rail=$('.arrival-rail'), parts=$('#engine-part');
  const engineOptions=$('.engine-options'), run=$('#run-engine'), state=$('.studio-state');
  let current=cars[0], plan=plans[0], mode='exterior', viewer, importPending=false, engineRunning=false;
  let slideIndex=-1;
  function renderPlan() {
    const price=current[basis.value];
    const balanceCents=price*60;
    const regular=Math.floor(balanceCents/plan.months);
    const last=balanceCents-regular*(plan.months-1);
    $('#plan-caption').textContent=fullName(current)+' · '+plan.name;
    $('#monthly-payment').replaceChildren(document.createTextNode(money(regular/100)),Object.assign(document.createElement('small'),{textContent:' / month'}));
    $('#plan-total').textContent=money(price);
    $('#plan-deposit').textContent=money(price*.4);
    $('#plan-balance').textContent=money(balanceCents/100);
    $('#plan-timing').textContent=plan.months+' monthly payments. '+plan.timing;
    $('#plan-rounding').hidden=regular===last;
    $('#plan-rounding').textContent='Final payment '+money(last/100)+' to settle the balance.';
    for(const b of $('.plan-choices').children) b.setAttribute('aria-pressed',String(b.dataset.plan===plan.name));
  }
  function describe() {
    const p=viewer?.parts.find(x=>x.id===parts.value);
    const notes={
      exterior:current.description, front:'Look along the nose, headlamps, and front air openings.',
      rear:'Inspect the rear lighting, exhaust outlets, and diffuser.',
      open:'The doors swing open and the upper bodywork lifts away to reveal the seating, dash, and engine bay.',
      cockpit:'The camera moves to the driver’s eye line. Drag to look across the dash or toward a side window.',
      engine:p?.description || current.engine+'. Separate the banks, rotating assembly, and valve gear. Choose an assembly to isolate and turn it.'
    };
    $('#studio-note').textContent=notes[mode];
  }
  function renderParts() {
    parts.replaceChildren(new Option('All assemblies','all'));
    for(const p of viewer?.parts||[]) parts.add(new Option(p.label,p.id));
  }
  function setMode(next) {
    mode=next;
    engineRunning=false;
    run.setAttribute('aria-pressed','false'); run.textContent='Run engine motion';
    engineOptions.hidden=mode!=='engine' || !viewer;
    if(parts.options.length) parts.value='all';
    studio.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));
    viewer?.setView(mode);
    if(mode==='engine' && viewer) renderParts();
    describe();
  }
  function selectCar(car,reset=false) {
    if(car===current && !reset) return;
    current=car; picker.value=car.id;
    for(const b of $('.model-tabs').children) b.setAttribute('aria-pressed',String(b.dataset.id===car.id));
    $('#studio-make').textContent=car.make+' · '+car.engine;
    $('#studio-model').textContent=car.model;
    $('#factory-link').href=car.source;
    stage.style.setProperty('--reference-photo','url(assets/arrivals/'+car.id+'.webp)');
    viewer?.setCar(car.id);
    setMode('exterior'); renderPlan();
  }
  let loadObserver;
  async function loadViewer() {
    if(importPending || viewer) return;
    importPending=true;
    try {
      const {createViewer}=await import('./studio-viewer.js');
      const requestedView=mode;
      viewer=createViewer(stage,motion, message=>{state.textContent=message;state.hidden=!message;});
      selectCar(current,true);
      if(requestedView!=='exterior')setMode(requestedView);
      loadObserver.disconnect();
    } catch(error) {
      console.error('Studio initialisation',error);
      viewer=null; stage.classList.add('reference-fallback');
      state.hidden=false; state.textContent='Interactive rendering is unavailable on this device. Showing the reference photograph.';
      studio.querySelectorAll('[data-view], [data-camera]').forEach(b=>b.disabled=true);
    } finally { importPending=false; }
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
    for(const [label,href] of [['View payment plans','#installments'],['Inspect in 3D','#studio']]) {
      const link=document.createElement('a');link.className='button';link.href=href;link.textContent=label;
      link.addEventListener('click',()=>selectCar(car)); links.append(link);
    }
    content.append(make,title,price,caption,more,links);slide.append(image,content);windowEl.append(slide);
    const tab=button(car.model,()=>goSlide(i)); tab.setAttribute('aria-label','Show '+fullName(car));rail.append(tab);
    const b=button(car.model,()=>selectCar(car)); b.dataset.id=car.id; b.setAttribute('aria-label',fullName(car)); $('.model-tabs').append(b);
    picker.add(new Option(fullName(car),car.id));
    return slide;
  });
  function goSlide(i) {windowEl.scrollTo({top:slides[Math.max(0,Math.min(cars.length-1,i))].offsetTop,behavior:motion.matches?'instant':'smooth'});}
  function activeSlide() {
    const i=Math.min(cars.length-1,Math.max(0,Math.round(windowEl.scrollTop/Math.max(1,windowEl.clientHeight))));
    if(i===slideIndex)return;
    slideIndex=i;
    [...rail.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
    slides.forEach((s,k)=>s.inert=k!==i);
  }
  activeSlide();
  windowEl.addEventListener('scroll',activeSlide,{passive:true});
  windowEl.addEventListener('keydown',e=>{
    const targets={ArrowDown:slideIndex+1,ArrowUp:slideIndex-1,Home:0,End:cars.length-1};
    if(e.key in targets && targets[e.key]>=0 && targets[e.key]<cars.length){e.preventDefault();goSlide(targets[e.key]);}
  });
  for(const p of plans) {
    const b=button('',()=>{plan=p;renderPlan();}); b.dataset.plan=p.name;
    const title=document.createElement('strong'); title.textContent=p.name+' · '+p.months+' months';
    const access=document.createElement('span'); access.textContent=p.access;b.append(title,access);$('.plan-choices').append(b);
  }
  picker.addEventListener('change',()=>selectCar(cars.find(c=>c.id===picker.value)));
  basis.addEventListener('change',renderPlan);
  $('#plan-enquire').addEventListener('click',()=>enquire(fullName(current)+' · '+plan.name+' purchase plan, '+plan.months+' months, '+money(current[basis.value])+' estimate'));
  $('#studio-enquire').addEventListener('click',()=>enquire(fullName(current)));
  studio.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.view)));
  studio.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>viewer?.cameraAction(b.dataset.camera)));
  parts.addEventListener('change',()=>{viewer?.isolate(parts.value);describe();});
  run.addEventListener('click',()=>{
    engineRunning=!engineRunning; run.setAttribute('aria-pressed',String(engineRunning));run.textContent=engineRunning?'Pause engine motion':'Run engine motion'; viewer?.run(engineRunning);
  });
  selectCar(current,true);
  loadObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))loadViewer();},{rootMargin:'180px'});
  loadObserver.observe(stage);
}
