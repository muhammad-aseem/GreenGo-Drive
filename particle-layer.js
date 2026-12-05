// One drawing routine for the optional worker and the ordinary canvas fallback.
export const particleColors=['#c0a4dc','#d2bce9','#a78dc8','#c5d8a5','#abca8b'];
function resizeCanvas(canvas,ctx,layout) {
  canvas.width=Math.max(1,Math.round(layout.width*layout.density));
  canvas.height=Math.max(1,Math.round(layout.height*layout.density));
  ctx.setTransform(canvas.width/layout.width,0,0,canvas.height/layout.height,0,0);
}
export function paintPoints(ctx,layout,groups,frame) {
  const {width,height,left,top,scale,centerX,centerY,spanX,spanY}=layout;
  const {from,next,mix,cloud,cos,sin,alpha}=frame;
  ctx.clearRect(0,0,width,height);
  if(!alpha)return;
  ctx.globalAlpha=alpha;
  for(let g=0;g<groups.length;g++){
    ctx.fillStyle=particleColors[g];
    const p=groups[g],oldWord=4+from*2,newWord=4+next*2;
    for(let i=0;i<p.length;i+=10){
      const a=p[i+oldWord],b=p[i+oldWord+1];
      const x0=left+(a+(p[i+newWord]-a)*mix)*scale;
      const y0=top+(b+(p[i+newWord+1]-b)*mix)*scale;
      const rx=p[i]*cos-p[i+1]*sin,ry=p[i]*sin+p[i+1]*cos,d=p[i+2];
      const x1=centerX+(rx+.16*d)*spanX,y1=centerY+(ry*.55+d*.95-rx*.19)*spanY;
      const r=Math.max(.57,p[i+3]*scale)*(1+cloud*d*.35)*.8;
      ctx.fillRect(x0+(x1-x0)*cloud-r,y0+(y1-y0)*cloud-r,r*2,r*2);
    }
  }
}

if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
  let canvas,ctx,layout,groups;
  self.onmessage=({data})=>{
    if(data.canvas){canvas=data.canvas;ctx=canvas.getContext('2d');if(!ctx)throw Error('2D context unavailable');}
    if(data.groups)groups=data.groups;
    if(data.layout){layout=data.layout;resizeCanvas(canvas,ctx,layout);}
    if(data.frame){paintPoints(ctx,layout,groups,data.frame);self.postMessage('painted');}
  };
}

export function createPointLayer(original) {
  let canvas=original,worker,ctx,transferred=false,layout,groups,latest,pending=false,dirty=false;
  function useLocal() {
    worker?.terminate();worker=null;
    if(transferred){const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;transferred=false;}
    ctx=canvas.getContext('2d');
    if(ctx && layout){
      resizeCanvas(canvas,ctx,layout);
      if(latest)paintPoints(ctx,layout,groups,latest);
    }
  }
  function dispatch() {
    if(!latest||!layout||!groups)return;
    if(worker){
      if(pending){dirty=true;return;}
      pending=true;dirty=false;worker.postMessage({frame:latest});
    }else if(ctx)paintPoints(ctx,layout,groups,latest);
  }
  try {
    if(typeof Worker!=='function'||!canvas.transferControlToOffscreen)useLocal();
    else{
      worker=new Worker(new URL('./particle-layer.js',import.meta.url),{type:'module'});
      worker.onerror=useLocal;
      worker.onmessage=()=>{pending=false;if(dirty)dispatch();};
      const surface=canvas.transferControlToOffscreen();transferred=true;
      worker.postMessage({canvas:surface},[surface]);
    }
  }catch{useLocal();}
  return {
    get usable(){return Boolean(worker||ctx);},
    configure(nextLayout,nextGroups){
      const changed=groups!==nextGroups;
      groups=nextGroups;layout=nextLayout;latest=null;dirty=false;
      canvas.style.top=layout.offset+'px';canvas.style.bottom='auto';canvas.style.height=layout.height+'px';
      if(worker)worker.postMessage(changed?{layout,groups}:{layout});
      else if(ctx)resizeCanvas(canvas,ctx,layout);
    },
    paint(frame){latest=frame;dispatch();}
  };
}
