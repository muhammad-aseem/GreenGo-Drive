// A depth-buffered canvas path keeps the same articulated geometry and camera
// available when a browser has disabled WebGL. Only the visible studio renders.
export function createSoftwareRenderer(T,canvas,root) {
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)throw new Error('Canvas unavailable');
  let width=1,height=1,image,depth,layoutWidth=1,layoutHeight=1,settled=false;
  const mvp=new T.Matrix4(), vp=new T.Matrix4(), instance=new T.Matrix4(), world=new T.Matrix4();
  const normal=new T.Matrix3(), light=new T.Vector3(-.35,.8,.47).normalize();
  const scratch=new WeakMap();
  const linearByte=new Uint8Array(1024);
  for(let i=0;i<1024;i++)linearByte[i]=Math.min(255,Math.round(255*T.ColorManagement.workingToColorSpace(new T.Color(i/800,0,0),T.SRGBColorSpace).r));
  function pixels(w,h) {
    layoutWidth=w;layoutHeight=h;
    const scale=Math.min(settled?1.5:1,(settled?1280:590)/Math.max(w,h));width=Math.max(1,Math.round(w*scale));height=Math.max(1,Math.round(h*scale));
    canvas.width=width;canvas.height=height;image=ctx.createImageData(width,height);depth=new Float32Array(width*height);
  }
  function raster(mesh,worldMat) {
    const g=mesh.geometry,position=g.attributes.position,normalAttr=g.attributes.normal,color=g.attributes.color;
    if(!position||!normalAttr)return;
    const pos=position.array,norm=normalAttr.array,col=color?.array,idx=g.index?.array;
    let xy=scratch.get(g);
    if(!xy){xy=new Float32Array(position.count*4);scratch.set(g,xy);}
    const e=mvp.multiplyMatrices(vp,worldMat).elements,n=normal.getNormalMatrix(worldMat).elements;
    const lx=light.x*n[0]+light.y*n[1]+light.z*n[2],ly=light.x*n[3]+light.y*n[4]+light.z*n[5],lz=light.x*n[6]+light.y*n[7]+light.z*n[8];
    for(let i=0,k=0;i<pos.length;i+=3,k+=4) {
      const x=pos[i],y=pos[i+1],z=pos[i+2],w=e[3]*x+e[7]*y+e[11]*z+e[15];
      xy[k]=width*(.5+.5*(e[0]*x+e[4]*y+e[8]*z+e[12])/w);
      xy[k+1]=height*(.5-.5*(e[1]*x+e[5]*y+e[9]*z+e[13])/w);
      xy[k+2]=1/w;
      const facing=Math.max(0,norm[i]*lx+norm[i+1]*ly+norm[i+2]*lz);
      xy[k+3]=.43+.84*facing+Math.pow(facing,14)*.75*mesh.material.metalness;
    }
    const mat=mesh.material, clear=mat.transparent, rgb=mat.color;
    const count=idx?idx.length:position.count;
    const px=image.data, lut=k=>linearByte[Math.max(0,Math.min(1023,k|0))];
    for(let i=0;i<count;i+=3) {
      const ai=idx?idx[i]:i,a=ai*4,b=(idx?idx[i+1]:i+1)*4,c=(idx?idx[i+2]:i+2)*4;
      const za=xy[a+2],zb=xy[b+2],zc=xy[c+2];
      if(za<=0||zb<=0||zc<=0||za>40||zb>40||zc>40)continue;
      const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],cx=xy[c],cy=xy[c+1];
      const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),maxX=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
      const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy))),maxY=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
      if(minX>maxX||minY>maxY)continue;
      const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(den)<.04)continue;
      const brightness=(xy[a+3]+xy[b+3]+xy[c+3])*800/3;
      const ci=ai*3;
      const r=lut((col?col[ci]:rgb.r)*brightness+22*mat.metalness);
      const green=lut((col?col[ci+1]:rgb.g)*brightness+22*mat.metalness);
      const blue=lut((col?col[ci+2]:rgb.b)*brightness+22*mat.metalness);
      const du=(by-cy)/den,dv=(cy-ay)/den;
      for(let y=minY;y<=maxY;y++) {
        let u=((by-cy)*(minX-cx)+(cx-bx)*(y-cy))/den;
        let v=((cy-ay)*(minX-cx)+(ax-cx)*(y-cy))/den;
        for(let x=minX;x<=maxX;x++,u+=du,v+=dv) {
          if(u<0||v<0||u+v>1)continue;
          const z=zc+u*(za-zc)+v*(zb-zc),p=y*width+x,j=p*4;
          if(z<=depth[p])continue;
          if(clear && px[j+3]){px[j]=px[j]*.66+r*.34;px[j+1]=px[j+1]*.66+green*.34;px[j+2]=px[j+2]*.66+blue*.34;}
          else {px[j]=r;px[j+1]=green;px[j+2]=blue;px[j+3]=clear?100:255;}
          depth[p]=z;
        }
      }
    }
  }
  function render(scene,camera) {
    scene.updateMatrixWorld(true);camera.updateMatrixWorld();vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    depth.fill(0);image.data.fill(0);
    const glass=[];
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.material.transparent){glass.push(mesh);return;}
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,instance);world.multiplyMatrices(mesh.matrixWorld,instance);raster(mesh,world);}
      }else raster(mesh,mesh.matrixWorld);
    });
    for(const mesh of glass)raster(mesh,mesh.matrixWorld);
    ctx.putImageData(image,0,0);
    const contact=scene.getObjectByName('floor contact');
    if(contact?.visible) {
      const screen=(x,z)=>{
        const p=new T.Vector3(x,0,z+contact.position.z).project(camera);
        return [(1+p.x)*width/2,(1-p.y)*height/2];
      };
      const [x,y]=screen(0,0),[xx,xy]=screen(1.55,0),[zx,zy]=screen(0,2.92);
      ctx.save();ctx.globalCompositeOperation='destination-over';ctx.setTransform(xx-x,xy-y,zx-x,zy-y,x,y);
      const g=ctx.createRadialGradient(0,0,.17,0,0,1);
      g.addColorStop(0,'rgba(51,39,49,.47)');g.addColorStop(.66,'rgba(57,44,55,.24)');g.addColorStop(1,'rgba(57,44,55,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
  }
  return {setSize:pixels,setPixelRatio(){},setSettled(value){if(value!==settled){settled=value;pixels(layoutWidth,layoutHeight);}},render};
}
