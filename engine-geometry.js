// Original, sectioned engineering illustrations. Cylinder count, aspiration and
// induction type follow the four production designs. Dimensions and motion
// illustrate mechanical relationships rather than a service or timing drawing.
const engineSpecs = {
  revuelto: { name:'6.5-litre V12', count:12, vee:60, throws:[0,120,240,240,120,0], accent:0xb79b57 },
  f80: { name:'3.0-litre V6', count:6, vee:120, throws:[0,240,120], accent:0xc64238, turbo:'electric' },
  tourbillon: { name:'8.3-litre V16', count:16, vee:90, throws:[0,90,180,270,270,180,90,0], accent:0x496f9b },
  jesko: { name:'5.0-litre V8', count:8, vee:90, throws:[0,180,180,0], accent:0x8b9465, turbo:'twin' },
};

const turn = Math.PI * 2;
const halfPi = Math.PI / 2;
const zinc = 0xaebec8, steel = 0x586777, bright = 0xe1e6e6;
const graphite = 0x343942, dark = 0x252b32, bronze = 0xb4875d, copper = 0xc38c63;

/** Every selectable part contains real geometry and may be shown independently. */
export function buildEngine(T, id) {
  const spec = engineSpecs[id];
  if (!spec) throw new RangeError('Unknown engine model: ' + id);
  const group = new T.Group();
  group.name = spec.name;
  const parts = [];
  const splitGroups = [];
  const cylinderSets = [];
  const camshafts = [];
  const impellers = [];
  const baseY = -0.23;
  const cylinders = spec.count / 2;
  const spacing = 0.199;
  const length = (cylinders - 1) * spacing + 0.215;
  const throwRadius = 0.068;
  const rodLength = 0.285;
  const bankAngle = spec.vee * Math.PI / 360;
  const transform = new T.Object3D();
  const material = new T.MeshStandardMaterial({
    vertexColors:true, metalness:0.48, roughness:0.41, side:T.DoubleSide,
  });

  const box = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 16);
  const bolt = new T.CylinderGeometry(1, 1, 1, 6);
  const ring = new T.TorusGeometry(1, 0.145, 6, 18);
  const slimRing = new T.TorusGeometry(1, 0.060, 5, 20);
  const up = new T.Vector3(0, 1, 0);
  const normal = new T.Vector3();
  const vertex = new T.Vector3();
  const normalMatrix = new T.Matrix3();
  const tint = new T.Color();
  const pitch = [halfPi, 0, 0];
  const primitives = new Set([box,cyl,bolt,ring,slimRing]);

  // Bake small static fittings into a single vertex-coloured draw call per
  // independently exploding assembly. The moving cylinders share instanced meshes.
  function drawing() {
    const position = [], normals = [], colors = [], indices = [];
    function add(geometry, at, scale, colour, rotation = [0,0,0]) {
      primitives.add(geometry);
      transform.position.set(...at);
      transform.scale.set(...scale);
      transform.rotation.set(...rotation);
      transform.updateMatrix();
      normalMatrix.getNormalMatrix(transform.matrix);
      tint.set(colour);
      const offset = position.length / 3;
      const vertices = geometry.attributes.position;
      const dirs = geometry.attributes.normal;
      for (let i = 0; i < vertices.count; i++) {
        vertex.fromBufferAttribute(vertices, i).applyMatrix4(transform.matrix);
        normal.fromBufferAttribute(dirs, i).applyNormalMatrix(normalMatrix);
        position.push(vertex.x, vertex.y, vertex.z);
        normals.push(normal.x, normal.y, normal.z);
        colors.push(tint.r, tint.g, tint.b);
      }
      const src = geometry.index;
      const indexCount = src ? src.count : vertices.count;
      for (let i = 0; i < indexCount; i++) indices.push(offset + (src ? src.getX(i) : i));
    }
    function segment(a,b,radius,colour) {
      const delta = new T.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
      const len = delta.length();
      if (!len) return;
      const q = new T.Quaternion().setFromUnitVectors(up, delta.normalize());
      const e = new T.Euler().setFromQuaternion(q);
      add(cyl, a.map((v,i) => (v+b[i])/2), [radius,len,radius], colour, [e.x,e.y,e.z]);
    }
    function tube(points,radius,colour) {
      const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const pipe = new T.TubeGeometry(curve, Math.max(8, (points.length-1)*3), radius, 7, false);
      add(pipe, [0,0,0], [1,1,1], colour);
    }
    function geometry() {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(position,3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
      geo.setIndex(indices);
      geo.computeBoundingSphere();
      return geo;
    }
    function finish(parent) {
      const mesh = new T.Mesh(geometry(),material);
      parent.add(mesh);
      return mesh;
    }
    return { add,segment,tube,geometry,finish };
  }

  function part(key,label,description) {
    const node = new T.Group();
    node.name = label;
    node.userData.partId = key;
    group.add(node);
    parts.push({id:key,label,description,group:node});
    return node;
  }
  function layer(parent,theta,offset) {
    const layerGroup = new T.Group();
    layerGroup.rotation.z = -theta;
    layerGroup.position.y = baseY;
    parent.add(layerGroup);
    splitGroups.push({node:layerGroup,offset});
    return layerGroup;
  }
  function instances(parent, geometry, count) {
    const mesh = new T.InstancedMesh(geometry,material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Poses change after construction, so avoid a stale instance bounding sphere.
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  const casing = part('block','Block & cylinder liners',
    'Two banks carry '+cylinders+' cylinders each. The sectioned sleeves show the piston bores; the crankcase beneath them supports the main bearings.');
  const crank = part('crankshaft', id === 'jesko' ? 'Flat-plane crankshaft' : 'Crankshaft',
    id === 'jesko' ? 'The Jesko uses a flat-plane crank. Its crankpins lie in a single plane, carrying torque from the connecting rods to the transmission.' :
    'Each offset journal carries connecting rods. The webs and counterweights link the journals to the main shaft and help balance its rotating mass.');
  const pistons = part('pistons','Pistons & compression rings',
    'Pressure above each crown drives the piston down its bore. Rings seal the combustion chamber and meter oil along the cylinder wall.');
  const rods = part('rods','Connecting rods',
    'The wrist pin joins each piston to its rod. The split big end follows a crankpin while the small end moves along the cylinder axis.');
  const heads = part('heads','Cylinder heads & covers',
    'Each head closes one bank of cylinders. The ports lead to the valve seats, and the removable cam cover protects the timing mechanism.');
  const cams = part('cams','Camshafts & drive sprockets',
    'Intake and exhaust lobes sequence valve opening. In a four-stroke engine, the camshafts complete one revolution for every two crankshaft revolutions.');
  const valves = part('valves','Valves & return springs',
    'Intake valves admit the fresh charge; exhaust valves release spent gas. The springs return the valves to their seats as the cam lobes pass.');
  const intake = part('induction','Intake plenums & runners',
    spec.turbo ? 'The plenums distribute charge air to individual intake runners. Each runner feeds an intake port in the cylinder head.' :
    'Ambient air enters the plenums and flows down a runner to each cylinder. This naturally aspirated engine fills its cylinders without a turbocharger.');
  const exhaust = part('exhaust','Exhaust headers',
    spec.turbo ? 'Individual runners collect the exhaust pulses from each bank and route them to its turbine, which extracts energy from the gas flow.' :
    'The primary pipes gather exhaust pulses from individual cylinders into a collector. Their lengths and bends influence gas flow.');
  const oil = part('lubrication','Oil sump & pickup',
    'Oil draining through the crankcase gathers in the lower pan. The pickup draws lubricant away from the rotating assembly for recirculation.');
  const fuel = part('fuel','Fuel rails & injectors',
    'A rail distributes pressurized fuel along each bank. The injectors meter fuel for each cylinder.');
  const ignition = part('ignition','Ignition coils & plugs',
    'Each coil raises the voltage for its spark plug. A spark across the plug gap ignites the compressed mixture near the top of the piston stroke.');
  let turboGroup;
  if (spec.turbo) turboGroup = part('turbo',spec.turbo === 'electric' ? 'Electric turbochargers' : 'Twin turbochargers',
    spec.turbo === 'electric' ? 'Each turbo pairs an exhaust turbine and intake compressor with an electric machine on the shaft. Electric assistance helps control boost response.' :
    'Each bank feeds a turbine coupled to a compressor wheel. The Jesko uses two ceramic ball-bearing turbochargers to increase the mass of air delivered to the V8.');

  const crankNode = layer(crank,0,[0,-0.02,0.22]);
  const crankDraw = drawing();
  crankDraw.add(cyl,[0,0,0],[0.036,length+0.12,0.036],steel,pitch);
  for (let j=0;j<cylinders;j++) {
    const z=(j-(cylinders-1)/2)*spacing;
    const angle=spec.throws[j]*Math.PI/180;
    const x=Math.sin(angle)*throwRadius, y=Math.cos(angle)*throwRadius;
    crankDraw.add(cyl,[x,y,z],[0.029,0.14,0.029],bright,pitch);
    for(const side of [-1,1]) {
      const endZ = z+side*.073;
      crankDraw.segment([0,0,endZ],[x,y,endZ],.033,steel);
      crankDraw.add(cyl,[-x*.40,-y*.40,endZ],[.076,.031,.055],graphite,pitch);
      crankDraw.add(cyl,[0,0,z+side*.092],[.045,.025,.045],bright,pitch);
    }
  }
  crankDraw.add(cyl,[0,0,length/2+.055],[.078,.055,.078],steel,pitch);
  crankDraw.finish(crankNode);

  const baseBody=drawing();
  baseBody.add(box,[0,-.109,0],[.325,.085,length+.08],steel);
  for(const side of [-1,1]) {
    baseBody.add(box,[side*.138,.018,0],[.045,.205,length+.05],graphite);
    for(let j=0;j<=cylinders;j++) {
      const z=(j-cylinders/2)*spacing;
      baseBody.add(box,[side*.154,.014,z],[.044,.207,.018],zinc);
      baseBody.add(bolt,[side*.138,-.14,z],[.021,.017,.021],bright);
    }
  }
  baseBody.finish(layer(casing,0,[0,-.34,-.19]));

  const oilDraw=drawing();
  oilDraw.add(box,[0,-.16,0],[.346,.035,length+.055],zinc);
  oilDraw.add(box,[0,-.203,0],[.28,.072,length+.005],graphite);
  for(let j=0;j<cylinders*2;j++) oilDraw.add(box,[0,-.239,(j-cylinders+.5)*spacing/2],[.268,.018,.014],steel);
  oilDraw.tube([[.03,-.112,0],[.055,-.114,-length*.27],[.04,-.183,-length*.37]],.014,bronze);
  oilDraw.add(cyl,[.041,-.187,-length*.38],[.052,.012,.052],steel);
  oilDraw.finish(layer(oil,0,[0,-.60,0]));

  const pistonDraw=drawing();
  pistonDraw.add(cyl,[0,.021,0],[.074,.112,.074],zinc);
  pistonDraw.add(cyl,[0,.078,0],[.077,.011,.077],bright);
  for(const h of [.045,.055,.065]) pistonDraw.add(cyl,[0,h,0],[.076,.004,.076],dark);
  pistonDraw.add(cyl,[0,0,0],[.019,.15,.019],graphite,pitch);
  const pistonGeometry=pistonDraw.geometry();
  const rodDraw=drawing();
  rodDraw.add(ring,[0,0,0],[.033,.033,.095],bronze);
  rodDraw.add(ring,[0,rodLength,0],[.022,.022,.076],steel);
  rodDraw.add(box,[0,rodLength/2,0],[.026,rodLength-.049,.023],bronze);
  for(const z of [-.014,.014]) rodDraw.add(box,[0,rodLength/2,z],[.035,rodLength-.051,.006],zinc);
  for(const x of [-.031,.031]) rodDraw.add(bolt,[x,.008,0],[.008,.042,.008],bright);
  const rodGeometry=rodDraw.geometry();
  const valveDraw=drawing();
  valveDraw.add(cyl,[0,0,0],[.006,.091,.006],bright);
  valveDraw.add(cyl,[0,-.047,0],[.022,.009,.022],zinc);
  valveDraw.add(cyl,[0,.046,0],[.016,.008,.016],steel);
  for(let k=0;k<4;k++) valveDraw.add(slimRing,[0,.010+k*.009,0],[.012,.012,.021],bronze,pitch);
  const valveGeometry=valveDraw.geometry();

  // Cross-section sleeves expose the moving assembly when viewed from the front.
  const sleeve=new T.CylinderGeometry(1,1,1,19,1,true,.35,turn*.78);
  for(const sign of [-1,1]) {
    const theta=sign*bankAngle;
    const zShift=sign*.021;
    const blockBank=drawing(), headBank=drawing(), intakeBank=drawing(), exhaustBank=drawing();
    for(let i=0;i<cylinders;i++) {
      const z=(i-(cylinders-1)/2)*spacing+zShift;
      blockBank.add(sleeve,[0,.30,z],[.083,.242,.083],steel);
      blockBank.add(slimRing,[0,.423,z],[.085,.085,.039],bright,pitch);
      for(const x of [-.097,.097]) {
        blockBank.add(box,[x,.302,z],[.018,.19,.018],zinc);
        blockBank.add(bolt,[x,.440,z+.074],[.013,.02,.013],bright);
        headBank.add(bolt,[x*.92,.552,z],[.011,.013,.011],bright);
      }
      const outer=sign;
      headBank.add(cyl,[outer*.097,.467,z],[.029,.039,.029],bronze,[0,0,halfPi]);
      headBank.add(cyl,[0,.496,z],[.013,.065,.013],bright);
      headBank.add(bolt,[0,.536,z],[.018,.019,.018],graphite);
      // Curved primary pipes join a single longitudinal collector on each side.
      const pipeSide=spec.turbo==='electric' ? -outer : outer;
      exhaustBank.tube([[pipeSide*.082,.465,z],[pipeSide*.138,.469,z],
        [pipeSide*.191,.420,z-.015],[pipeSide*.195,.362,z-.062]],.022,bronze);
      intakeBank.tube([[-pipeSide*.077,.466,z],[-pipeSide*.143,.501,z],
        [-pipeSide*.161,.543,z],[-pipeSide*.141,.599,z]],.026,steel);
      intakeBank.add(cyl,[-pipeSide*.141,.594,z],[.035,.018,.035],bright);
    }
    for(const x of [-.090,.090]) {
      blockBank.add(box,[x,.396,0],[.022,.044,length+.03],graphite);
      blockBank.add(box,[x,.227,0],[.021,.049,length+.015],steel);
      headBank.add(box,[x*.95,.451,0],[.034,.034,length+.03],zinc);
    }
    headBank.add(box,[0,.493,0],[.194,.041,length+.025],graphite);
    headBank.add(box,[0,.541,0],[.174,.027,length+.015],spec.accent);
    for(const x of [-.056,-.028,0,.028,.056]) headBank.add(box,[x,.557,0],[.008,.009,length-.055],zinc);
    const runnerSide=spec.turbo==='electric'? sign:-sign;
    intakeBank.add(cyl,[runnerSide*.138,.629,0],[.062,length-.012,.054],graphite,pitch);
    intakeBank.add(cyl,[runnerSide*.138,.629,length/2],[.064,.033,.056],spec.accent,pitch);
    intakeBank.add(cyl,[runnerSide*.138,.629,length/2+.018],[.043,.006,.038],dark,pitch);
    const exSide=-runnerSide;
    exhaustBank.add(cyl,[exSide*.193,.361,-.030],[.041,length+.025,.041],bronze,pitch);
    exhaustBank.add(slimRing,[exSide*.193,.361,-length/2-.05],[.043,.043,.061],bright);

    const fuelBank=drawing(), ignitionBank=drawing();
    fuelBank.add(cyl,[.102,.516,0],[.014,length,.014],steel,pitch);
    for(let i=0;i<cylinders;i++){
      const z=(i-(cylinders-1)/2)*spacing+zShift;
      fuelBank.segment([.102,.514,z],[.049,.447,z],.011,zinc);
      fuelBank.add(box,[.097,.487,z],[.022,.023,.022],dark);
      ignitionBank.add(cyl,[0,.476,z],[.012,.064,.012],bright);
      ignitionBank.add(bolt,[0,.507,z],[.017,.017,.017],zinc);
      ignitionBank.add(cyl,[0,.534,z],[.013,.040,.013],0xf0e5ce);
      ignitionBank.add(box,[0,.574,z],[.055,.049,.046],graphite);
    }
    fuelBank.finish(layer(fuel,theta,[sign*.46,.66,.24]));
    ignitionBank.finish(layer(ignition,theta,[sign*.31,.91,-.23]));
    blockBank.finish(layer(casing,theta,[sign*.23,-.17,-.12]));
    headBank.finish(layer(heads,theta,[sign*.47,.49,-.02]));
    intakeBank.finish(layer(intake,theta,[sign*.20,.80,.12]));
    exhaustBank.finish(layer(exhaust,theta,[sign*.78,.09,-.1]));
    const pistonMesh=instances(layer(pistons,theta,[sign*.34,.23,.22]),pistonGeometry,cylinders);
    const rodMesh=instances(layer(rods,theta,[sign*.17,.11,.20]),rodGeometry,cylinders);
    const valveMesh=instances(layer(valves,theta,[sign*.40,.32,.05]),valveGeometry,cylinders*4);
    cylinderSets.push({theta,zShift,pistonMesh,rodMesh,valveMesh});

    const camParent=layer(cams,theta,[sign*.39,.65,.05]);
    for(const side of [-1,1]) {
      const shaft=new T.Group();
      shaft.position.set(side*.054,.510,0);
      camParent.add(shaft);
      const camDraw=drawing();
      camDraw.add(cyl,[0,0,0],[.014,length+.05,.014],bright,pitch);
      for(let j=0;j<cylinders;j++) {
        const z=(j-(cylinders-1)/2)*spacing+zShift;
        const phase=spec.throws[j]*Math.PI/360+side*.8;
        for(const dz of [-.029,.029]) camDraw.add(cyl,
          [.006*Math.sin(phase),.006*Math.cos(phase),z+dz],[.019,.018,.026],steel,[halfPi,phase,0]);
      }
      camDraw.add(cyl,[0,0,length/2+.032],[.047,.015,.047],steel,pitch);
      for(let k=0;k<12;k++) {
        const a=k*turn/12;
        camDraw.add(box,[.049*Math.sin(a),.049*Math.cos(a),length/2+.032],[.009,.012,.014],zinc,[0,0,-a]);
      }
      camDraw.finish(shaft);
      camshafts.push(shaft);
    }

    if (turboGroup) {
      const turboLayer=layer(turboGroup,0,[sign*.61,.35,-.30]);
      const housing=drawing();
      // The Ferrari's hot-side units sit in the V. The Jesko's pair sits outboard.
      const x=sign*(spec.turbo==='electric' ? .115 : .505);
      const y=spec.turbo==='electric' ? .48 : .295;
      const z=-length*.30;
      housing.add(ring,[x,y,z],[.093,.093,.155],zinc);
      housing.add(cyl,[x,y,z-.055],[.094,.055,.094],bronze,pitch);
      housing.add(cyl,[x,y,z-.093],[.044,.054,.044],steel,pitch);
      housing.tube([[x+sign*.061,y+.044,z],[x+sign*.100,y+.059,z],[x+sign*.143,y+.062,z+.056]],.030,zinc);
      if(spec.turbo==='electric') {
        housing.add(cyl,[x,y,z-.125],[.061,.069,.061],graphite,pitch);
        housing.tube([[x,y+.052,z-.126],[x+sign*.02,y+.075,z-.14],[x+sign*.06,y+.076,z-.18]],.008,copper);
      }
      housing.finish(turboLayer);
      const rotor=new T.Group();
      rotor.position.set(x,y,z+.012);
      turboLayer.add(rotor);
      const blades=drawing();
      blades.add(cyl,[0,0,0],[.022,.04,.022],bright,pitch);
      for(let k=0;k<9;k++) {
        const a=k*turn/9;
        blades.add(box,[.043*Math.cos(a),.043*Math.sin(a),0],[.059,.008,.021],bright,[0,.32,a+.23]);
      }
      blades.finish(rotor);
      impellers.push(rotor);
    }
  }
  // Merged buffers no longer reference primitive GPU resources.
  primitives.forEach(geometry=>geometry.dispose());

  function setExplode(value) {
    const t=Math.max(0,Math.min(1,value));
    for(const {node,offset} of splitGroups)
      node.position.set(offset[0]*t,baseY+offset[1]*t,offset[2]*t);
  }
  function pose(mesh,index,x,y,z,roll) {
    transform.position.set(x,y,z);
    transform.scale.set(1,1,1);
    transform.rotation.set(0,0,roll);
    transform.updateMatrix();
    mesh.setMatrixAt(index,transform.matrix);
  }
  function setPhase(angle) {
    crankNode.rotation.z=-angle;
    for(const shaft of camshafts) shaft.rotation.z=-angle*.5;
    for(const rotor of impellers) rotor.rotation.z=angle*3;
    for(const {theta,zShift,pistonMesh,rodMesh,valveMesh} of cylinderSets) {
      for(let i=0;i<cylinders;i++) {
        const z=(i-(cylinders-1)/2)*spacing+zShift;
        const phase=angle+spec.throws[i]*Math.PI/180-theta;
        const pinX=throwRadius*Math.sin(phase), pinY=throwRadius*Math.cos(phase);
        const rise=Math.sqrt(rodLength*rodLength-pinX*pinX);
        pose(pistonMesh,i,0,pinY+rise,z,0);
        pose(rodMesh,i,pinX,pinY,z,Math.atan2(pinX,rise));
        for(let v=0;v<4;v++) {
          const side=v<2 ? -1:1;
          const opening=Math.max(0,Math.cos(phase*.5+side*1.24));
          const lift=.014*opening*opening*opening*opening;
          pose(valveMesh,i*4+v,side*.041,.462-lift,z+(v%2 ? .029:-.029),-side*.12);
        }
      }
      pistonMesh.instanceMatrix.needsUpdate=true;
      rodMesh.instanceMatrix.needsUpdate=true;
      valveMesh.instanceMatrix.needsUpdate=true;
    }
  }
  setPhase(0);
  return {group,parts,setExplode,setPhase};
}
