// Original, dimensionally approximate display models. X spans the track, Y is
// vertical, and +Z points towards the nose. All moving parts have local pivots.
const cars = {
  revuelto: {
    paint:0xef680f, trim:0xffae38, roof:1.14, axle:1.46, width:1.03,
    nose:2.36, tail:-2.34, windshield:1.03, screenTop:.26, roofBack:-.32,
    cabin:.69, frontLift:0, rearLift:.025, spokes:5, seat:0x27292c,
  },
  f80: {
    paint:0xbc1927, trim:0xf35649, roof:1.12, axle:1.43, width:1.025,
    nose:2.39, tail:-2.28, windshield:1.01, screenTop:.30, roofBack:-.34,
    cabin:.65, frontLift:.025, rearLift:.06, spokes:5, seat:0x891c22,
  },
  tourbillon: {
    paint:0x194d4c, trim:0xc3a56c, roof:1.20, axle:1.42, width:1.01,
    nose:2.31, tail:-2.39, windshield:.98, screenTop:.28, roofBack:-.35,
    cabin:.71, frontLift:.07, rearLift:.055, spokes:10, seat:0xac7955,
  },
  jesko: {
    paint:0x165292, trim:0xa4e9f0, roof:1.15, axle:1.38, width:1.005,
    nose:2.37, tail:-2.32, windshield:1.12, screenTop:.39, roofBack:-.38,
    cabin:.68, frontLift:.015, rearLift:.025, spokes:6, seat:0x332c2a,
  },
};

export function buildVehicle(T, id) {
  const c = cars[id];
  if (!c) throw new Error('Unknown vehicle model: ' + id);
  const group = new T.Group();
  group.name = id;
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const polar = Math.PI * 2;
  const materials = [];
  const geometries = new Set();
  function finish(color, metalness, roughness, extra = {}) {
    const material = new T.MeshStandardMaterial({color, metalness, roughness, side:T.DoubleSide, ...extra});
    materials.push(material);
    return material;
  }
  const paint = finish(c.paint,.55,.23);
  const accent = finish(c.trim,.56,.22);
  const carbon = finish(0x1a2023,.3,.37);
  const rubber = finish(0x17191b,.02,.74);
  const dark = finish(0x0d1519,.15,.47);
  const alloy = finish(0xa5adb0,.77,.28);
  const rim = finish(id === 'tourbillon' ? 0x82745d : 0x485158,.72,.28);
  const rotor = finish(0x666c6d,.62,.54);
  const brake = finish(id === 'f80' ? 0xe5ae27 : 0xbc5c29,.42,.34);
  const seat = finish(c.seat,.03,.66);
  const leather = finish(0x303436,.04,.62);
  const glass = finish(0x718d9a,.20,.17,{transparent:true,opacity:.36,depthWrite:false});
  const headlight = finish(0xeaf9ff,.12,.18,{emissive:0xabcfd7,emissiveIntensity:.65});
  const tailLight = finish(0xe52129,.18,.24,{emissive:0xbd1014,emissiveIntensity:.62});
  const display = finish(0x133037,.20,.28,{emissive:0x23404f,emissiveIntensity:.55});

  const blockGeometry = new T.BoxGeometry(1,1,1);
  const ballGeometry = new T.SphereGeometry(1,16,10);
  const cylinderGeometry = new T.CylinderGeometry(1,1,1,20);
  function mesh(g,m,parent,name) {
    geometries.add(g);
    const obj = new T.Mesh(g,m);
    obj.name = name;
    parent.add(obj);
    return obj;
  }
  function box(parent, name, m, pos, size, rotation) {
    const obj = mesh(blockGeometry,m,parent,name);
    obj.position.set(...pos);
    obj.scale.set(...size);
    if (rotation) obj.rotation.set(...rotation);
    return obj;
  }
  function ellipsoid(parent, name, m, pos, size) {
    const obj = mesh(ballGeometry,m,parent,name);
    obj.position.set(...pos);
    obj.scale.set(...size);
    return obj;
  }
  function rod(parent,name,m,a,b,radius) {
    const start=V(...a), end=V(...b), direction=end.clone().sub(start);
    const obj=mesh(cylinderGeometry,m,parent,name);
    obj.position.addVectors(start,end).multiplyScalar(.5);
    obj.scale.set(radius,direction.length(),radius);
    obj.quaternion.setFromUnitVectors(V(0,1,0),direction.normalize());
    return obj;
  }
  function rail(parent,name,m,points,radius,curved=false) {
    if (curved) {
      const curve = new T.CatmullRomCurve3(points.map(p=>V(...p)));
      return mesh(new T.TubeGeometry(curve,Math.max(8,points.length*3),radius,6,false),m,parent,name);
    }
    for (let i=1;i<points.length;i++) rod(parent,name,m,points[i-1],points[i],radius);
  }
  function surface(parent,name,m,rows) {
    const cols=rows[0].length, vertices=[], indices=[];
    for (let i=0;i<rows.length;i++) for(let j=0;j<cols;j++) {
      vertices.push(...rows[i][j]);
      if(i && j) {
        const k=i*cols+j;
        indices.push(k-cols-1,k-1,k,k-cols-1,k,k-cols);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return mesh(g,m,parent,name);
  }
  function patch(parent,name,m,outline) {
    const avg = outline.reduce((a,p)=>a.map((v,k)=>v+p[k]/outline.length),[0,0,0]);
    return surface(parent,name,m,[[...outline,outline[0]],Array(outline.length+1).fill(avg)]);
  }
  function moving(parent,name,origin) {
    const pivot=new T.Group();
    pivot.name=name;
    pivot.position.set(...origin);
    parent.add(pivot);
    const body=new T.Group();
    body.name=name+' geometry';
    body.position.set(-origin[0],-origin[1],-origin[2]);
    pivot.add(body);
    return [pivot,body];
  }
  const [bonnet,hood] = moving(group,'Front clamshell',[0,.45,c.nose-.16]);
  const [deck,engineCover] = moving(group,'Rear clamshell',[0,.62,c.tail+.16]);
  const [roofPanel,canopy] = moving(group,'Cabin glazing and roof',[0,c.roof,-.1]);
  const doors=[], wheels=[];
  const panels=[bonnet,deck,roofPanel];
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
  const lerp = (a,b,t) => a+(b-a)*t;
  function profile(z,knots) {
    for(let i=1;i<knots.length;i++) {
      if(z<=knots[i][0]) {
        const [z0,v0]=knots[i-1], [z1,v1]=knots[i];
        const f=clamp((z-z0)/(z1-z0),0,1);
        return lerp(v0,v1,f*f*(3-2*f));
      }
    }
    return knots[knots.length-1][1];
  }
  const widthKnots=[
    [c.tail,.83],[-1.98,.98],[-c.axle,c.width+.025],[-.82,c.width*.98],
    [-.23,c.width*.91],[.66,c.width*.95],[c.axle,c.width],[2.0,.965],[c.nose,.78],
  ];
  const heightKnots=[
    [c.tail,.58+c.rearLift],[-1.95,.70+c.rearLift],[-c.axle,.82+c.rearLift],
    [-.81,.73],[-.15,.69],[.65,.69],[c.axle,.81+c.frontLift],[2.0,.63+c.frontLift],[c.nose,.445+c.frontLift],
  ];
  const widthAt=z=>profile(z,widthKnots);
  const fenderAt=z=>profile(z,heightKnots);
  function arch(z) {
    let bottom=.20;
    for (const axle of [-c.axle,c.axle]) {
      const radius=.403, distance=Math.abs(z-axle);
      if(distance<radius) bottom=Math.max(bottom,.375+Math.sqrt(radius*radius-distance*distance));
      else if(distance<radius+.07) bottom=Math.max(bottom,lerp(.375,.20,(distance-radius)/.07));
    }
    return bottom;
  }
  function wingSection(parent,side,z1,z2,steps) {
    const rows=[];
    for(let i=0;i<=steps;i++){
      const z=lerp(z1,z2,i/steps), w=widthAt(z), low=arch(z);
      const top=Math.max(fenderAt(z),low+.045);
      const inside=(z>c.windshield || z<-.89) ? .59 : c.cabin-.035;
      rows.push([[inside,top-.065],[lerp(inside,w,.52),top+.01],[w*.978,top-.025],
        [w,Math.max(low+.01,top-.11)],[w*.987,low+.017],[w*.955,low],[w*.85,low+.025]]
        .map(([x,y])=>[x*side,y,z]));
    }
    surface(parent,'Sculpted shoulder and wheel arch',paint,rows);
  }
  for(const side of [-1,1]) {
    const pivot= [side*.85,.61,.68];
    const [door,doorBody]=moving(group,side>0?'Left door':'Right door',pivot);
    doors.push(door);
    wingSection(group,side,c.tail,-.72,40);
    wingSection(doorBody,side,-.715,.705,21);
    wingSection(group,side,.71,c.nose,40);
    const sill=side*.908;
    patch(group,'Carbon rocker blade',carbon,[[sill,.15,-.96],[side*.99,.155,-.78],[side*.962,.15,.94],[side*.9,.19,1.03],[side*.79,.19,-.83]]);
    rail(group,'Sill lip',rim,[[side*.976,.172,-.83],[side*.953,.166,-.38],[side*.956,.18,.82]],.011,true);
    const intake=id==='tourbillon' ? [[-.83,.66],[-.57,.65],[-.68,.34],[-.89,.36]]
      : [[-.92,.64],[-.55,.64],[-.76,.35],[-.99,.31]];
    const sideFace=intake.map(([z,y])=>[side*(widthAt(z)+.003),y,z]);
    patch(group,'Side cooling aperture',dark,sideFace);
    rail(group,'Side intake frame',carbon,[...sideFace,sideFace[0]],.018,true);
    const wx=side*(widthAt(.18)+.012);
    rail(doorBody,'Flush release',rim,[[wx,.667,-.40],[wx,.667,-.27]],.014);
    const glassCorners=[
      [side*(c.cabin+.105),.706,.83],[side*(c.cabin-.035),c.roof-.082,c.screenTop-.045],
      [side*(c.cabin-.045),c.roof-.081,c.roofBack+.04],[side*(c.cabin+.09),.738,-.69],
    ];
    surface(doorBody,'Side glass',glass,[[glassCorners[0],glassCorners[3]],[glassCorners[1],glassCorners[2]]]);
    rail(doorBody,'Window frame',carbon,[...glassCorners,glassCorners[0]],.016);
    const mirrorX=side*(c.width+.055);
    rod(doorBody,'Mirror strut',carbon,[side*.82,.75,.56],[mirrorX,.81,.48],.021);
    ellipsoid(doorBody,'Mirror housing',paint,[mirrorX,.83,.49],[.087,.053,.115]);
    ellipsoid(doorBody,'Mirror glass',alloy,[mirrorX,.833,.416],[.071,.037,.018]);
    if (id==='tourbillon') {
      rail(doorBody,'Side ring',accent,[[side*.78,.75,.69],[side*.66,1.03,.26],[side*.67,1.04,-.24],[side*.83,.855,-.65],[side*.939,.56,-.7],[side*.925,.29,-.52],[side*.912,.23,-.13]],.016,true);
    }
  }

  function widePanel(parent,name,m,z1,z2,stations,span,heightAt) {
    const rows=[];
    for(let i=0;i<=stations;i++){
      const z=lerp(z1,z2,i/stations), row=[];
      for(let j=0;j<=12;j++){
        const t=j/6-1;
        row.push([span(z)*t,heightAt(z,t),z]);
      }
      rows.push(row);
    }
    return surface(parent,name,m,rows);
  }
  const hoodY=z=>profile(z,[[c.windshield,.715],[1.43,.65+c.frontLift],[1.93,.555+c.frontLift],[c.nose,.44+c.frontLift]]);
  widePanel(hood,'Front bonnet',paint,c.windshield,c.nose,18,z=>Math.min(.71,widthAt(z)-.1),
    (z,t)=>lerp(hoodY(z)+.021*(1-t*t),fenderAt(z)-.051,Math.pow(Math.abs(t),3)));
  const rearY=z=>profile(z,[[c.tail,.585+c.rearLift],[-1.72,.718+c.rearLift],[-1.12,.802],[-.79,.83]]);
  widePanel(engineCover,'Rear deck',paint,c.tail,-.78,18,()=>.71,
    (z,t)=>lerp(rearY(z),fenderAt(z)-.05,Math.pow(Math.abs(t),3)));
  const roofY=(t)=>c.roof-.07*Math.pow(Math.abs(t),2);
  const canopyWidth=c.cabin-.034;
  widePanel(canopy,'Roof panel',id==='f80'?carbon:paint,c.roofBack,c.screenTop,8,()=>canopyWidth,
    (z,t)=>roofY(t)+.018*Math.sin(Math.PI*(z-c.roofBack)/(c.screenTop-c.roofBack)));
  function glazing(front) {
    const start=front?c.windshield:-.89, end=front?c.screenTop:c.roofBack;
    const rows=[];
    for(let i=0;i<=8;i++){
      const f=i/8, row=[];
      for(let j=0;j<=14;j++){
        const u=j/7-1;
        row.push([lerp(c.cabin+.105,canopyWidth,f)*u,
          lerp((front?.72:.805)+.026*(1-u*u),roofY(u),f)+.027*Math.sin(Math.PI*f),
          lerp(start,end,f)+(front?1:-1)*.105*(1-u*u)*(1-f)]);
      }
      rows.push(row);
    }
    surface(canopy,front?'Laminated windshield':'Rear glass',glass,rows);
    for (const col of [0,14]) rail(canopy,'Canopy pillar',id==='tourbillon'?alloy:carbon,rows.map(row=>row[col]),.018,true);
    rail(canopy,'Canopy edge',carbon,rows[0],.012,true);
  }
  glazing(true);
  glazing(false);

  // The chassis floor and cabin fittings remain in place as the body opens.
  box(group,'Carbon floor',carbon,[0,.205,-.035],[1.69,.10,3.51]);
  box(group,'Carpet',dark,[0,.286,-.045],[1.51,.04,1.55]);
  box(group,'Cabin bulkhead',leather,[0,.58,-.64],[1.45,.58,.09],[.16,0,0]);
  for(const side of [-1,1]){
    const seatZ=id==='f80' && side<0 ? -.24 : -.115;
    const seatX=side*.355;
    ellipsoid(group,'Bucket cushion',seat,[seatX,.398,seatZ],[.251,.091,.33]);
    const back=ellipsoid(group,'Bucket backrest',seat,[seatX,.645,seatZ-.221],[.246,.314,.097]); back.rotation.x=-.20;
    ellipsoid(group,'Head restraint',leather,[seatX,.908,seatZ-.274],[.162,.109,.077]);
    for(const edge of [-1,1]){
      const bol=ellipsoid(group,'Seat bolster',leather,[seatX+.19*edge,.633,seatZ-.202],[.062,.264,.084]); bol.rotation.x=-.18;
      rail(group,'Seat piping',accent,[[seatX+.154*edge,.437,seatZ+.215],[seatX+.182*edge,.452,seatZ-.13],[seatX+.17*edge,.792,seatZ-.209]],.006,true);
    }
  }
  const dashboard=ellipsoid(group,'Dashboard',leather,[0,.674,.535],[.771,.103,.228]);
  dashboard.rotation.x=-.045;
  box(group,'Centre tunnel',carbon,[0,.403,.012],[.165,.174,.96]);
  for (const dx of [-.055,0,.055]) box(group,'Console key',rim,[dx,.50,.13],[.028,.022,.062]);
  for(const x of [-.58,-.14,.14,.58]) {
    box(group,'Dashboard vent',dark,[x,.692,.362],[.128,.064,.019],[.16,0,0]);
    for(let i=-1;i<=1;i++)box(group,'Vent louvre',rim,[x,.692+i*.014,.349],[.102,.004,.012]);
  }
  const steering=V(.355,.68,.279);
  const contour=[];
  for(let k=0;k<=36;k++) {
    const a=polar*k/36;
    const x=steering.x+Math.cos(a)*.162;
    const y=steering.y+clamp(Math.sin(a),-.84,.92)*.153;
    contour.push([x,y,steering.z+.14*(y-steering.y)]);
  }
  rail(group,'Steering rim',leather,contour,.021,true);
  rod(group,'Steering column',dark,[steering.x,steering.y,.345],[steering.x,.624,.472],.041);
  for(const dx of [-1,1])rod(group,'Steering spoke',rim,[steering.x,.674,.28],[steering.x+dx*.14,.692,.282],.017);
  box(group,'Steering hub',leather,[steering.x,.671,.268],[.12,.082,.057]);
  if(id==='tourbillon'){
    for(const dx of [-.075,0,.075]){
      const gauge=mesh(new T.CylinderGeometry(.05,.05,.017,22),alloy,group,'Instrument bezel');
      gauge.rotation.x=Math.PI/2;
      gauge.position.set(.355+dx,.772,.399);
      ellipsoid(group,'Analog gauge face',dark,[.355+dx,.772,.386],[.043,.043,.003]);
      rod(group,'Gauge hand',headlight,[.355+dx,.772,.381],[.373+dx,.797,.381],.003);
    }
  }else{
    box(group,'Driver display bezel',dark,[.355,.765,.426],[.29,.134,.053]);
    box(group,'Driver display',display,[.355,.766,.396],[.257,.101,.014]);
    for(let i=0;i<5;i++)box(group,'Tachometer segment',i>2?accent:headlight,[.273+i*.039,.789,.386],[.029,.007,.006]);
  }
  if(id==='revuelto'||id==='jesko'){
    box(group,'Central display bezel',dark,[0,.659,.372],[.153,.203,.031],[-.20,0,0]);
    box(group,'Central display glass',display,[0,.661,.353],[.132,.176,.009],[-.20,0,0]);
  }
  for (const dx of [-.062,.066]) box(group,'Pedal pad',alloy,[.355+dx,.377,.69],[.079,.019,.094],[-.4,0,0]);
  // Visible under the front clamshell and between the wheel wells.
  for(const axleZ of [-c.axle,c.axle]){
    for(const side of [-1,1]){
      const hub=side*(c.width-.18);
      for(const offset of [-.19,.19]){
        rod(group,'Suspension control arm',rim,[side*.55,.28,axleZ+offset],[hub,.34,axleZ],.017);
        rod(group,'Upper suspension link',alloy,[side*.54,.48,axleZ+offset],[hub,.46,axleZ],.012);
      }
      rod(group,'Damper',alloy,[side*.54,.54,axleZ+.11],[hub,.29,axleZ],.03);
    }
  }
  if(id!=='jesko'){
    for(const side of [-1,1]){
      const motor=mesh(cylinderGeometry,rim,group,'Front electric drive unit');
      motor.position.set(side*.37,.392,c.axle);
      motor.scale.set(.135,.27,.135);motor.rotation.z=Math.PI/2;
      for(let r=0;r<4;r++){
        const fin=mesh(cylinderGeometry,alloy,group,'Motor cooling fin');
        fin.position.set(side*(.28+r*.055),.392,c.axle);fin.scale.set(.141,.013,.141);fin.rotation.z=Math.PI/2;
      }
      rod(group,'Front half shaft',alloy,[side*.48,.389,c.axle],[side*.84,.376,c.axle],.023);
      rail(group,'High-voltage connection',accent,[[side*.32,.46,c.axle],[side*.23,.46,1.29],[side*.16,.34,1.03]],.013,true);
    }
    const rearMotor=mesh(cylinderGeometry,rim,group,'Rear electric drive unit');
    rearMotor.position.set(0,.425,-1.85);rearMotor.rotation.x=Math.PI/2;rearMotor.scale.set(.155,.14,.155);
  }
  // Small rear mechanical details are visible through the engine cover.
  box(group,'Transaxle housing',rim,[0,.445,-1.58],[.40,.25,.51]);
  for(const s of [-1,1]){
    box(group,'Intake plenum',carbon,[s*.185,.649,-1.22],[.245,.118,.62]);
    for(let i=0;i<5;i++)box(group,'Engine cover rib',alloy,[s*.185,.713,-1.46+i*.095],[.24,.013,.018]);
  }

  // Wheels have an open barrel, dished twin spokes and visible ventilated brakes.
  const tireSection=[[.267,-.121],[.29,-.14],[.335,-.144],[.36,-.128],[.374,-.099],[.378,-.074],[.378,.078],[.371,.113],[.356,.137],[.323,.145],[.275,.143],[.267,.121],[.267,-.121]];
  const tireG=new T.LatheGeometry(tireSection.map(([radius,width])=>new T.Vector2(radius,width)),48);
  tireG.rotateZ(Math.PI/2);
  const rimG=new T.TorusGeometry(.259,.012,6,42);
  rimG.rotateY(Math.PI/2);
  const lipG=new T.TorusGeometry(.299,.004,4,42);
  lipG.rotateY(Math.PI/2);
  function axialDisc(parent,name,m,x,y,z,r,thickness) {
    const obj=mesh(cylinderGeometry,m,parent,name);
    obj.position.set(x,y,z);
    obj.rotation.z=Math.PI/2;
    obj.scale.set(r,thickness,r);
    return obj;
  }
  for(const z of [c.axle,-c.axle])for(const s of [-1,1]) {
    const wheel=new T.Group();
    wheel.name=(z>0?'Front':'Rear')+(s>0?' left':' right')+' wheel';
    wheel.position.set(s*(c.width-.121),.377,z);
    wheels.push(wheel);
    group.add(wheel);
    mesh(tireG,rubber,wheel,'Performance tyre');
    mesh(rimG,alloy,wheel,'Outer wheel lip').position.x=s*.145;
    mesh(lipG,rubber,wheel,'Sidewall bead').position.x=s*.146;
    const barrelProfile=[[.244,-.11],[.259,-.11],[.259,.13],[.244,.13],[.244,-.11]];
    const barrel=new T.LatheGeometry(barrelProfile.map(([r,w])=>new T.Vector2(r,w)),32);
    barrel.rotateZ(Math.PI/2);
    mesh(barrel,rim,wheel,'Wheel barrel');
    axialDisc(wheel,'Brake rotor',rotor,s*.071,0,0,.210,.021);
    axialDisc(wheel,'Brake rotor bell',carbon,s*.087,0,0,.099,.025);
    axialDisc(wheel,'Centre lock',rim,s*.148,0,0,.055,.045);
    axialDisc(wheel,'Centre lock cap',alloy,s*.171,0,0,.030,.009);
    for(let i=0;i<c.spokes;i++){
      const a=i*polar/c.spokes, ringPlane=s*.135;
      const point=(r,b,x)=>[x,Math.cos(b)*r,Math.sin(b)*r];
      const central=point(.042,a,s*.145), joint=point(.149,a+.049,ringPlane);
      const mainRim=point(.244,a+.157,ringPlane), splitRim=point(.244,a-.082,ringPlane);
      const thickness=id==='jesko'?.025:.016;
      rod(wheel,'Forged spoke',rim,central,joint,thickness*1.22);
      rod(wheel,'Spoke outer fork',rim,joint,mainRim,thickness);
      rod(wheel,'Spoke inner fork',alloy,joint,splitRim,thickness*.70);
    }
    for(let i=0;i<18;i++){
      const a=polar*i/18;
      axialDisc(wheel,'Rotor drilling',dark,s*.084,Math.cos(a)*.181,Math.sin(a)*.181,.009,.002);
    }
    // A caliper is attached to the upright, so it does not spin with the wheel.
    const cal=ellipsoid(group,'Fixed brake caliper',brake,[wheel.position.x+s*.092,.419,z+.159],[.052,.092,.052]);
    cal.rotation.x=-.25;
  }

  const n=c.nose, tail=c.tail;
  const frontY=.447+c.frontLift, tailY=.574+c.rearLift;
  const frontOutline=[[-.82,.22,n-.055],[-.84,frontY-.012,n-.065],[-.68,frontY+.003,n-.012],
    [0,frontY+.005,n],[.68,frontY+.003,n-.012],[.84,frontY-.012,n-.065],[.82,.22,n-.055],
    [.54,.174,n+.012],[0,.179,n+.035],[-.54,.174,n+.012]];
  patch(group,'Recessed front grille and radiator',carbon,frontOutline);
  rail(group,'Splitter leading edge',dark,[[-.965,.154,1.95],[-.90,.147,n-.04],[-.64,.154,n+.03],[0,.156,n+.065],[.64,.154,n+.03],[.90,.147,n-.04],[.965,.154,1.95]],.027,true);
  patch(group,'Splitter floor',carbon,[[-.965,.153,1.95],[-.91,.15,n-.005],[-.62,.153,n+.04],[0,.156,n+.072],[.62,.153,n+.04],[.91,.15,n-.005],[.965,.153,1.95],[0,.16,1.93]]);
  for(const s of [-1,1]) {
    const xx = (p) => p.map(([x,y,z])=>[x*s,y,z]);
    const faceEnd=n-.009;
    const lampZ=z=>z*(n/2.35);
    const frontLamp=xx([[.60,frontY-.004,faceEnd],[.82,frontY+.023,n-.093],[.944,.613+c.frontLift,lampZ(1.99)],[.887,.625+c.frontLift,lampZ(1.965)],[.684,frontY+.03,n-.061]]);
    if(id!=='f80') patch(hood,'Headlamp housing',dark,frontLamp);
    // Running lights follow the geometry of each model's front architecture.
    if(id==='revuelto') {
      const stem=[.758,frontY+.021,n+.008];
      rail(group,'Y light',headlight,xx([[.94,.598,1.999],[.86,.529,2.228],stem,[.624,frontY+.005,n+.011]]),.014);
      rail(group,'Y light fork',headlight,xx([stem,[.889,.277,n-.012]]),.014);
      rail(group,'Intake divider',paint,xx([[.62,.179,n+.01],[.552,.326,n+.001],[.74,.431,n-.002]]),.031);
      rail(hood,'Bonnet crease',paint,xx([[.26,.69,1.13],[.39,.615,1.75],[.58,.498,2.15]]),.015,true);
    }else if(id==='f80'){
      patch(hood,'Black frontal visor',dark,xx([[0,frontY+.007,n+.014],[.705,frontY+.06,n-.018],[.92,.629,1.96],[.785,.63,1.93],[.545,frontY+.048,n-.105],[0,frontY+.045,n-.103]]));
      rail(hood,'Compact visor light',headlight,xx([[.603,frontY+.040,n-.004],[.762,frontY+.074,n-.036],[.87,.58,2.095]]),.012);
      patch(group,'Upper wheel blade',paint,xx([[.829,.673,1.79],[1.008,.675,1.76],[1.005,.548,2.11],[.922,.511,2.23]]));
      rail(group,'Brake duct surround',rim,xx([[.88,.215,n-.105],[.55,.221,n+.015],[.429,.396,n+.004]]),.020);
    }else if(id==='tourbillon'){
      const face=xx([[.872,.588,2.064],[.68,frontY+.050,n-.024],[.556,frontY+.02,n+.006]]);
      rail(hood,'Headlamp blade',headlight,face,.017,true);
      for(let j=0;j<4;j++){
        const x=.642+j*.044;
        rail(hood,'Running light detail',headlight,xx([[x,frontY+.035+j*.01,n-.021-j*.028],[x+.02,frontY+.045+j*.011,n-.052-j*.028]]),.013);
      }
      rail(group,'Lower intake chrome',alloy,xx([[.81,.227,n-.045],[.57,.219,n+.005],[.303,.231,n+.031]]),.012,true);
    }else{
      rail(hood,'Swept headlamp blade',headlight,xx([[.598,frontY+.026,n+.003],[.734,frontY+.035,n-.018],[.936,.619,1.973]]),.014,true);
      rail(hood,'Swept headlamp return',headlight,xx([[.692,frontY+.041,n-.036],[.823,.536,2.133],[.882,.622,1.974]]),.010,true);
      rail(group,'Intake stanchion',paint,xx([[.566,.18,n+.008],[.537,.31,n+.002],[.635,.444,n+.005]]),.022);
      patch(group,'Front aero flick',carbon,xx([[.805,.306,2.225],[1.035,.306,2.105],[1.04,.371,1.929],[.91,.393,2.023]]));
    }
    for(let j=0;j<3;j++) {
      rail(group,'Horizontal intake louvre',dark,xx([[.365,.238+j*.045,n+.011],[.725,.248+j*.045,n-.004],[.809,.248+j*.047,n-.043]]),.009);
    }
    const rearCorner=xx([[.65,tailY+.012,tail-.014],[.88,tailY+.012,tail+.08],[.943,.65,tail+.257]]);
    rail(group,'Rear light recess',dark,rearCorner,.034,true);
    if(id==='revuelto'){
      rail(group,'Rear Y signature',tailLight,xx([[.50,.54,tail-.014],[.69,.566,tail-.035],[.88,.621,tail+.079]]),.015);
      rail(group,'Rear Y branch',tailLight,xx([[.69,.566,tail-.035],[.87,.491,tail+.056]]),.014);
    }else if(id==='tourbillon'){
      rail(group,'Continuous rear light',tailLight,xx([[0,tailY-.008,tail-.031],[.50,tailY-.007,tail-.032],...[[.72,tailY+.016,tail-.011],[.91,.674,tail+.162]]]),.013,true);
    }else{
      rail(group,'Slim rear lamp',tailLight,rearCorner,.014,true);
    }
    for(let j=0;j<4;j++) {
      const z=-1.44-j*.113;
      box(engineCover,'Engine deck vent',dark,[s*.45,rearY(z)+.018,z],[.245,.014,.034]);
    }
  }
  if (id==='tourbillon') {
    const horseshoe=[[-.217,.206,n+.039],[-.245,.338,n+.035],[-.214,.442,n+.029],[-.136,.503,n+.02],[0,.522,n+.022],[.136,.503,n+.02],[.214,.442,n+.029],[.245,.338,n+.035],[.217,.206,n+.039],[-.217,.206,n+.039]];
    patch(group,'Horseshoe grille',dark,horseshoe);
    rail(group,'Horseshoe surround',alloy,horseshoe,.025,true);
    for(let i=-3;i<=3;i++)rod(group,'Grille vane',rim,[i*.05,.228,n+.041],[i*.048,.451-Math.abs(i)*.013,n+.028],.005);
    rail(hood,'Central spine',accent,[[0,.52,n-.05],[0,.59,1.91],[0,.695,1.42],[0,.743,1.02]],.013,true);
  }
  if(id==='jesko'){
    const scoop = ellipsoid(canopy,'Roof intake',carbon,[0,c.roof+.028,-.225],[.104,.054,.295]);
    scoop.rotation.x=.045;
  }
  const rearOutline=[[-.89,.245,tail+.08],[-.862,tailY,tail+.029],[0,tailY+.009,tail-.012],[.862,tailY,tail+.029],[.89,.245,tail+.08],[.57,.189,tail-.005],[0,.184,tail-.038],[-.57,.189,tail-.005]];
  patch(group,'Rear fascia',carbon,rearOutline);
  for(let i=-3;i<=3;i++){
    const x=i*.181;
    patch(group,'Diffuser strake',dark,[[x,.12,tail-.08],[x,.132,tail+.418],[x,.276,tail+.09],[x,.25,tail-.065]]);
  }
  const exhaustCount=id==='f80'?2:id==='revuelto'?2:id==='tourbillon'?2:1;
  for(let i=0;i<exhaustCount;i++){
    const x=(i-(exhaustCount-1)/2)*.18;
    const y=id==='revuelto'?.497:.323;
    const tube=mesh(new T.CylinderGeometry(.071,.066,.132,id==='revuelto'?6:18,1,true),alloy,group,'Exhaust tip');
    tube.rotation.x=Math.PI/2;
    tube.position.set(x,y,tail-.028);
    const throat=mesh(new T.CircleGeometry(.060,16),dark,group,'Exhaust opening');
    throat.position.set(x,y,tail-.06);
    throat.rotation.y=Math.PI;
  }
  if(id==='jesko'||id==='f80'){
    const wingY=id==='jesko'?1.095:.86, wingZ=tail+.27;
    for(const s of [-1,1]) {
      if(id==='jesko'){
        rail(group,'Top-mounted rear wing support',carbon,[[s*.25,.749,-1.58],[s*.28,1.115,-1.72],[s*.30,1.143,wingZ+.065],[s*.31,wingY,wingZ-.039]],.028,true);
      }else{
        rod(group,'Rear wing pedestal',carbon,[s*.46,.657,-1.92],[s*.47,wingY,wingZ],.026);
      }
      patch(group,'Wing end plate',carbon,[[s*1.014,wingY+.063,wingZ+.159],[s*1.014,wingY+.054,wingZ-.136],[s*1.014,wingY-.038,wingZ-.176],[s*1.014,wingY-.035,wingZ+.116]]);
    }
    surface(group,'Rear aerofoil',id==='jesko'?carbon:paint,[
      [[-1.014,wingY+.025,wingZ+.118],[-.63,wingY,wingZ+.137],[0,wingY-.029,wingZ+.19],[.63,wingY,wingZ+.137],[1.014,wingY+.025,wingZ+.118]],
      [[-1.014,wingY+.045,wingZ-.12],[-.63,wingY+.016,wingZ-.141],[0,wingY-.019,wingZ-.105],[.63,wingY+.016,wingZ-.141],[1.014,wingY+.045,wingZ-.12]],
    ]);
  }

  // Merge rigid pieces by finish inside each articulated parent. The viewer
  // can move the doors and wheels independently with a bounded draw-call cost.
  group.traverse(parent => {
    const pieces=parent.children.filter(child=>child.isMesh);
    if(!pieces.length) return;
    const batches=new Map();
    for(const part of pieces) {
      part.updateMatrix();
      const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      geo.applyMatrix4(part.matrix);
      if(!batches.has(part.material))batches.set(part.material,[]);
      batches.get(part.material).push(geo);
      parent.remove(part);
    }
    for(const [material,parts] of batches) {
      const size=parts.reduce((n,g)=>n+g.attributes.position.array.length,0);
      const positions=new Float32Array(size), normals=new Float32Array(size);
      let at=0;
      for(const g of parts) {
        positions.set(g.attributes.position.array,at);
        normals.set(g.attributes.normal.array,at);
        at+=g.attributes.position.array.length;
        g.dispose();
      }
      const combined=new T.BufferGeometry();
      combined.setAttribute('position',new T.BufferAttribute(positions,3));
      combined.setAttribute('normal',new T.BufferAttribute(normals,3));
      combined.computeBoundingSphere();
      parent.add(new T.Mesh(combined,material));
    }
  });
  geometries.forEach(g=>g.dispose());

  const doorHomes=doors.map(d=>d.position.clone());
  const roofHome=roofPanel.position.clone();
  const deckHome=deck.position.clone();
  function setOpen(amount) {
    const t=clamp(amount,0,1);
    doors.forEach((door,i)=>{
      const s=i===0?-1:1;
      door.position.copy(doorHomes[i]);
      if(id==='revuelto'){
        door.rotation.set(t*1.24,-s*t*.08,s*t*.09);
      } else if(id==='jesko') {
        door.position.x+=s*t*.28;
        door.position.y+=t*.09;
        door.rotation.set(t*1.45,-s*t*.15,s*t*.29);
      } else {
        door.position.x+=s*t*.07;
        door.rotation.set(t*.68,-s*t*.50,s*t*.51);
      }
    });
    bonnet.rotation.x=t*.78;
    deck.rotation.x=-t*.82;
    deck.position.y=deckHome.y+t*.065;
    roofPanel.position.copy(roofHome);
    roofPanel.position.y+=t*.83;
    roofPanel.position.z-=t*.27;
  }

  function dispose(){
    group.traverse(part=>part.geometry?.dispose());
    materials.forEach(material=>material.dispose());
  }
  return {
    group,wheels,doors,panels,setOpen,dispose,
    cockpitEye:V(.355,.95,-.17), cockpitLook:V(.285,.665,1.85),
    enginePosition:V(0,.60,-1.35),
  };
}
