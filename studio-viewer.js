import * as T from './vendor/three/three.module.min.js';
import {buildVehicle} from './vehicle-geometry.js';
import {buildEngine} from './engine-geometry.js';
import {createSoftwareRenderer} from './studio-software.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const lerp=T.MathUtils.lerp;
const ease=t=>1-(1-t)**3;

function environment(renderer) {
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,256);
  for(const [p,color] of [[0,'#fff5e9'],[.36,'#ddd7ea'],[.49,'#e7ded4'],[.51,'#56515c'],[.78,'#777079'],[1,'#bcb1a4']])sky.addColorStop(p,color);
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#ffffff';ctx.fillRect(32,42,120,34);ctx.fillRect(291,69,102,18);ctx.fillRect(444,81,20,50);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
  const generator=new T.PMREMGenerator(renderer);
  const target=generator.fromEquirectangular(texture);
  generator.dispose();texture.dispose();
  return target;
}

export function createViewer(stage,motion,onStatus) {
  let canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  let renderer, reflection, soft=false;
  const scene=new T.Scene(), vehicleRoot=new T.Group(), engineRoot=new T.Group();
  const carScene=new T.Group();carScene.add(vehicleRoot,engineRoot);scene.add(carScene);
  const camera=new T.PerspectiveCamera(39,1,.025,150);
  const hemi=new T.HemisphereLight(0xfff7ec,0xb29fae,2.1);
  scene.add(hemi);
  for(const [color,power,pos] of [[0xffecd6,3.8,[5,8,6]],[0xe0ddff,2.3,[-4,5,-4]],[0xffffff,1.25,[-5,3,4]]]){
    const light=new T.DirectionalLight(color,power);light.position.set(...pos);scene.add(light);
  }
  function useSoftware() {
    soft=true;
    const old=canvas;canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');old.replaceWith(canvas);
    renderer=createSoftwareRenderer(T,canvas,carScene);
    onStatus('Lightweight 3D view');
  }
  try {
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
    reflection=environment(renderer);scene.environment=reflection.texture;scene.environmentIntensity=.87;
    onStatus('');
  } catch { useSoftware(); }
  stage.prepend(canvas);

  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const sx=shadowCanvas.getContext('2d'),gradient=sx.createRadialGradient(64,64,7,64,64,64);
  gradient.addColorStop(0,'rgba(45,36,43,.48)');gradient.addColorStop(.55,'rgba(45,36,43,.24)');gradient.addColorStop(1,'rgba(45,36,43,0)');
  sx.fillStyle=gradient;sx.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(3.5,6),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
  shadow.name='floor contact';shadow.rotation.x=-Math.PI/2;shadow.position.y=-.015;scene.add(shadow);

  let vehicle, engine, id='', view='exterior', partId='all', motor=false, phase=0;
  let onscreen=false,frame=0,last=0,enterTime=0,width=1,height=1,open=0,split=0,desiredSplit=0;
  let move=null, entryActive=false, pointer=null, radius=7.2,yaw=.8,pitch=.25;
  const focus=v(0,.57,0), target=v(), look=v(), eye=v(), bounds=new T.Box3();
  const cockpitAngles={x:0,y:0};
  function frameRequest(){if(!frame && onscreen && !document.hidden) frame=requestAnimationFrame(draw);}
  function size() {
    width=Math.max(1,stage.clientWidth);height=Math.max(1,stage.clientHeight);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setPixelRatio(soft?1:Math.min(devicePixelRatio||1,stage.clientWidth<600?1.35:1.65));
    renderer.setSize(width,height,false);frameRequest();
  }
  function buildMotor() {
    if(engine) return;
    engine=buildEngine(T,id);engineRoot.add(engine.group);
  }
  function disposeEngine() {
    if(!engine)return;
    const geo=new Set(),mat=new Set();
    engine.group.traverse(o=>{
      if(o.geometry)geo.add(o.geometry);
      if(o.material)mat.add(o.material);
      if(o.isInstancedMesh)o.dispose();
    });
    engineRoot.remove(engine.group);geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());engine=null;
  }
  function frameRadius(base) {
    return base*Math.max(1,1.27/camera.aspect);
  }
  function orbitEye(r=radius,a=yaw,p=pitch) {
    return eye.set(Math.sin(a)*Math.cos(p)*r,Math.sin(p)*r,Math.cos(a)*Math.cos(p)*r).add(focus);
  }
  function pose() {
    if(view==='cockpit') {
      const dir=look.copy(vehicle.cockpitLook).sub(vehicle.cockpitEye);
      dir.applyAxisAngle(v(1,0,0),cockpitAngles.y);dir.applyAxisAngle(v(0,1,0),cockpitAngles.x);
      return [vehicle.cockpitEye,target.copy(vehicle.cockpitEye).add(dir)];
    }
    return [orbitEye(),focus];
  }
  function positionCamera(animate=true) {
    const [end,endLook]=pose();
    const lookFrom=camera.getWorldDirection(v()).multiplyScalar(Math.max(.65,camera.position.distanceTo(lastLook))).add(camera.position);
    if(!animate || motion.matches){move=null;camera.position.copy(end);lastLook.copy(endLook);camera.lookAt(lastLook);}
    else move={start:performance.now(),from:camera.position.clone(),to:end.clone(),lookFrom,lookTo:endLook.clone(),duration:view==='cockpit'?840:520};
    frameRequest();
  }
  const lastLook=v(0,.65,0);
  function defaults(animate=true) {
    focus.set(0,view==='open'?.84:.54,0);yaw=.81;pitch=.235;radius=frameRadius(6.45);
    if(view==='rear') {yaw=Math.PI;pitch=.13;radius=frameRadius(5.6);}
    if(view==='front'){yaw=0;pitch=.13;radius=frameRadius(5.6);}
    if(view==='open'){yaw=1.03;pitch=.45;radius=frameRadius(7);}
    if(view==='cockpit'){cockpitAngles.x=0;cockpitAngles.y=0;}
    if(view==='engine'){
      focus.set(0,.55,0);yaw=.69;pitch=.34;radius=frameRadius(4.8);
      if(partId!=='all'){
        const node=engine.parts.find(p=>p.id===partId)?.group;
        if(node){
          engineRoot.updateMatrixWorld(true);bounds.setFromObject(node);
          if(!bounds.isEmpty()){bounds.getCenter(focus);radius=frameRadius(Math.max(.55,bounds.getSize(v()).length()*1.52));}
        }
      }
    }
    positionCamera(animate);
  }
  function selectParts(selected) {
    if(!engine)return;
    for(const p of engine.parts)p.group.visible=selected==='all'||selected===p.id;
  }
  function setView(next) {
    if(!vehicle)return;
    if(next===view && next==='exterior'){frameRequest();return;}
    view=next;partId='all';motor=false;
    if(view==='engine'|| view==='open')buildMotor();
    selectParts('all');
    vehicleRoot.visible=view!=='engine';
    shadow.visible=view!=='engine' && view!=='cockpit';
    if(engine) {
      engineRoot.visible=view==='engine'||view==='open';
      if(view==='engine'){
        engineRoot.position.set(0,.48,0);engineRoot.scale.setScalar(1);desiredSplit=1;
      } else {
        engineRoot.position.copy(vehicle.enginePosition);engineRoot.scale.setScalar(.73);split=desiredSplit=0;engine.setExplode(0);
      }
    }
    if(view!=='exterior') {entryActive=false;vehicleRoot.position.z=0;shadow.position.z=0;}
    defaults();
  }
  function setCar(next) {
    if(next===id && vehicle)return;
    id=next;
    if(vehicle){vehicleRoot.remove(vehicle.group);vehicle.dispose();}
    disposeEngine();engineRoot.visible=false;
    vehicle=buildVehicle(T,id);vehicleRoot.add(vehicle.group);
    open=split=desiredSplit=0;view='exterior';motor=false;partId='all';move=null;
    vehicleRoot.visible=shadow.visible=true;
    entryActive=!motion.matches;
    enterTime=onscreen?performance.now():0;vehicleRoot.position.z=entryActive?-9:0;shadow.position.z=vehicleRoot.position.z;
    defaults(false);drawOnce();
  }
  function isolate(next) {
    partId=next;selectParts(next);
    // Bring isolated components back to their assembled relationship.
    split=desiredSplit=next==='all'?1:0;engine.setExplode(split);
    defaults();
  }
  function rotate(dx,dy) {
    if(view==='cockpit'){cockpitAngles.x=clamp(cockpitAngles.x+dx,-1.55,1.55);cockpitAngles.y=clamp(cockpitAngles.y+dy,-.85,.65);}
    else {yaw+=dx;pitch=clamp(pitch+dy,-.18,1.4);}
    positionCamera(false);
  }
  function cameraAction(action){
    if(action==='reset'){defaults();return;}
    if(view==='cockpit'){
      camera.fov=clamp(camera.fov*(action==='in'?.91:1.1),27,67);camera.updateProjectionMatrix();
    }else radius=clamp(radius*(action==='in'?.83:1.21),.35,25);
    positionCamera(false);
  }
  const normalFov=39;
  function drawOnce(){if(vehicle && width>1 && height>1 && onscreen && !document.hidden)renderer.render(scene,camera);}
  function draw(time) {
    frame=0;if(!onscreen || document.hidden || !vehicle)return;
    const dt=Math.min(.075,Math.max(.001,(time-last)/1000));last=time;
    if(entryActive){
      if(!enterTime)enterTime=time;
      const t=motion.matches?1:clamp((time-enterTime)/650,0,1),old=vehicleRoot.position.z;
      vehicleRoot.position.z=-9*(1-ease(t));shadow.position.z=vehicleRoot.position.z;
      for(const w of vehicle.wheels)w.rotation.x+=(vehicleRoot.position.z-old)/.32;
      entryActive=t<1;
    }
    if(move){
      const t=motion.matches?1:clamp((time-move.start)/move.duration,0,1),e=ease(t);
      camera.position.lerpVectors(move.from,move.to,e);lastLook.lerpVectors(move.lookFrom,move.lookTo,e);camera.lookAt(lastLook);
      if(t===1)move=null;
    }
    const goal=view==='open'?1:0,blend=motion.matches?1:1-Math.exp(-dt*9);
    function approach(current,end){return Math.abs(current-end)<.001?end:lerp(current,end,blend);}
    const nOpen=approach(open,goal);
    if(open!==nOpen){open=nOpen;vehicle.setOpen(open);}
    if(engine && split!==desiredSplit){split=approach(split,desiredSplit);engine.setExplode(split);}
    if(engine && motor && view==='engine'){phase+=dt*3.3;engine.setPhase(phase);}
    const animating=entryActive||!!move||open!==goal||split!==desiredSplit||motor;
    if(soft)renderer.setSettled(!animating && !pointer);
    drawOnce();
    if(animating)frameRequest();
  }
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!vehicle)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);stage.focus({preventScroll:true});
  });
  stage.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    rotate((pointer.x-e.clientX)*.008,(e.clientY-pointer.y)*.007);
    pointer.x=e.clientX;pointer.y=e.clientY;
  });
  stage.addEventListener('lostpointercapture',()=>{pointer=null;frameRequest();});
  stage.addEventListener('keydown',e=>{
    const keys={ArrowLeft:[.13,0],ArrowRight:[-.13,0],ArrowUp:[0,.10],ArrowDown:[0,-.10]};
    if(keys[e.key]){e.preventDefault();rotate(...keys[e.key]);}
    if(['+','=','-','Home'].includes(e.key)){e.preventDefault();cameraAction(e.key==='Home'?'reset':e.key==='-'?'out':'in');}
  });
  const resize=new ResizeObserver(()=>{size();if(vehicle)defaults(false);});resize.observe(stage);
  new IntersectionObserver(([entry])=>{
    onscreen=entry.isIntersecting;if(onscreen){last=performance.now();frameRequest();}else{cancelAnimationFrame(frame);frame=0;}
  }).observe(stage);
  document.addEventListener('visibilitychange',()=>{last=performance.now();frameRequest();});
  motion.addEventListener('change',frameRequest);
  if(!soft)canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();useSoftware();stage.prepend(canvas);reflection?.dispose();scene.environment=null;size();frameRequest();
  },{once:true});
  size();
  return {
    setCar,setView(next){if(next!=='cockpit'||view!=='cockpit'){camera.fov=next==='cockpit'?61:normalFov;camera.updateProjectionMatrix();}setView(next);},
    isolate,cameraAction,run(value){motor=value;frameRequest();},get parts(){return engine?.parts||[];}
  };
}
