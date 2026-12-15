import * as THREE from '../vendor/three.module.js';

// Small original paper props. Their origin is the bottom of the object and their
// artwork uses +Y up. The scene owns world placement and the gameplay owns pickup.
const B = (color, options={}) => new THREE.MeshBasicMaterial({color, side:THREE.DoubleSide, ...options});
const mesh = (geometry,material,x=0,y=0,z=0) => {
  const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);return m;
};
function polygon(points) {
  const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
function poly(parent,points,material,x=0,y=0,z=0) {
  const m=mesh(polygon(points),material,x,y,z);parent.add(m);return m;
}
function rectangle(parent,w,h,material,x,y,z=0) {
  const m=mesh(new THREE.PlaneGeometry(w,h),material,x,y,z);parent.add(m);return m;
}
function ellipse(parent,rx,ry,material,x,y,z=0) {
  const m=mesh(new THREE.CircleGeometry(1,24),material,x,y,z);m.scale.set(rx,ry,1);parent.add(m);return m;
}
function glow(parent,map,color,size,x,y,z,opacity=.3) {
  if(!map)return null;
  const m=rectangle(parent,size,size,B(color,{map,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}),x,y,z);
  return m;
}
function line(parent,points,material,z=0) {
  const geometry=new THREE.BufferGeometry().setFromPoints(points.map(([x,y])=>new THREE.Vector3(x,y,z)));
  const m=new THREE.Line(geometry,material);parent.add(m);return m;
}
function leaf(parent,x,y,angle,s,color,edgeColor=0xc9d9bb) {
  const group=new THREE.Group();group.position.set(x,y,1);group.rotation.z=angle;group.scale.setScalar(s);parent.add(group);
  poly(group,[[0,0],[-4,7],[-3,15],[1,21],[5,15],[5,7]],B(edgeColor));
  poly(group,[[.7,1],[-2.5,7],[-2,14],[1,18],[3.5,14],[3.5,7]],B(color),0,0,.2);
  return group;
}
function mark(parent,color,y=5) {
  const ring=mesh(new THREE.RingGeometry(21,22.3,40),B(color,{transparent:true,opacity:.3,depthWrite:false}),0,y,-2);
  ring.scale.y=.23;parent.add(ring);return ring;
}

function makeRainFlower(group,map) {
  const plant=new THREE.Group();group.add(plant);
  const stem=B(0x648fa1),stemLight=B(0xd0e1d9),edge=B(0xc9f7ff),blue=B(0x78cde4),deep=B(0x438cae);
  poly(plant,[[-2,4],[2,5],[5,45],[1,54],[-2,52],[1,42]],stem);
  poly(plant,[[-1,4],[0,5],[3,44],[1,51],[0,48]],stemLight,0,0,.2);
  leaf(plant,0,21,.87,1.05,0x478b95,0xa6d3d0);leaf(plant,2,33,-1.1,.9,0x6cb1b2,0xc3e9df);
  const flower=new THREE.Group();flower.position.set(1,55,1);plant.add(flower);
  // Six folded petals are all individually outlined by a cream torn edge.
  for(let i=0;i<6;i++){
    const petal=new THREE.Group();petal.rotation.z=i*Math.PI/3;flower.add(petal);
    poly(petal,[[-5,3],[-10,11],[-9,18],[-3,22],[3,21],[8,15],[7,8],[3,2]],edge);
    poly(petal,[[-3.5,4],[-8,11],[-7.5,17],[-2.5,20],[2.5,19],[6,14],[5,8],[2,4]],blue,0,0,.3);
    poly(petal,[[0,4],[-2,12],[-2,18],[3,16],[5,11],[2,5]],deep,0,0,.5);
  }
  ellipse(flower,6.5,6.5,B(0xf3edc0),0,0,1);ellipse(flower,3,3,B(0xffd183),0,0,1.2);
  // A droplet hangs from the outer petal like a tiny bell.
  const dew=new THREE.Group();dew.position.set(15,30,2);plant.add(dew);
  line(dew,[[0,15],[0,10]],new THREE.LineBasicMaterial({color:0xbde6ef}),0);
  poly(dew,[[0,11],[-4,4],[-4,1],[-2,-2],[2,-2],[4,1],[4,4]],B(0xc4f6ff,{transparent:true,opacity:.88}));
  rectangle(dew,1,3,B(0xffffff),-1,2,.3);
  const aura=glow(group,map,0x7edfff,122,0,49,-3,.22);
  return {animated:plant,update(time){flower.rotation.z=Math.sin(time*1.5)*.055;dew.rotation.z=Math.sin(time*2.5)*.1;if(aura)aura.material.opacity=.17+Math.sin(time*2)*.035;}};
}

function makeMistChest(group,map) {
  const chest=new THREE.Group();group.add(chest);
  const outline=B(0xc6bda0),wood=B(0x66564a),lightWood=B(0x8e7760),dark=B(0x3b4240),metal=B(0xc2b17b),metalDark=B(0x837e60);
  // Deliberately offset paper corners and uneven planks keep the box handmade.
  poly(chest,[[-32,5],[-34,32],[-30,37],[29,38],[34,33],[32,5]],outline);
  poly(chest,[[-30,7],[-31,31],[-28,35],[28,36],[31,31],[30,7]],wood,0,0,.3);
  rectangle(chest,59,2,dark,0,17,.4);rectangle(chest,60,1,dark,0,28,.4);
  poly(chest,[[22,7],[31,8],[32,32],[25,34]],dark,0,0,.5);
  const lid=new THREE.Group();lid.position.set(0,36,0);chest.add(lid);
  poly(lid,[[-34,-2],[-34,9],[-25,18],[25,18],[34,9],[34,-2]],outline);
  poly(lid,[[-31,0],[-31,8],[-24,15],[24,15],[31,8],[31,0]],lightWood,0,0,.3);
  rectangle(lid,61,1,dark,0,7,.5);
  for(const x of [-21,21]){
    rectangle(chest,5,30,metalDark,x,20,.8);rectangle(chest,2,28,metal,x-1,20,1);
    poly(lid,[[x-3,0],[x-3,13],[x+3,14],[x+3,0]],metal,0,0,.8);
    for(const y of [9,31])ellipse(chest,1,1,B(0xe2d2a0),x,y,1.1);
  }
  poly(chest,[[-7,19],[-7,29],[-4,34],[4,34],[7,29],[7,19]],metal,0,0,1.2);
  ellipse(chest,2,2,dark,0,28,1.4);rectangle(chest,2,5,dark,0,25.5,1.4);
  const treasure=glow(chest,map,0xa4e5d0,88,0,38,-1,.0);
  const aura=glow(group,map,0xb8d8ac,122,0,27,-3,.12);
  return {animated:chest,update(time,got,progress){lid.rotation.x=-progress*1.35;lid.position.y=36+progress*9;lid.rotation.z=-progress*.07;
    if(treasure)treasure.material.opacity=got?.60*progress:0;
    if(aura)aura.material.opacity=got?.12:.1+Math.sin(time*1.6)*.025;}};
}

function makeSnowCrystal(group,map) {
  const crystal=new THREE.Group();group.add(crystal);
  const iceWhite=B(0xe3fdff),iceBlue=B(0x8bd7e8),iceShade=B(0x4f8fae),iceDeep=B(0x496c96);
  // Stone foot and sharply separated facets are legible even at game scale.
  poly(group,[[-24,1],[-28,6],[-19,12],[19,13],[28,6],[24,0]],B(0x90aeba));
  poly(group,[[-24,4],[-18,10],[17,11],[24,6],[16,4]],B(0xdceef0),0,0,.2);
  const core=new THREE.Group();core.position.set(0,35,0);crystal.add(core);
  poly(core,[[0,43],[-17,17],[-13,-12],[0,-25],[15,-12],[19,17]],iceWhite);
  poly(core,[[0,40],[-14,16],[-11,-11],[0,-21],[0,15]],iceBlue,0,0,.3);
  poly(core,[[0,40],[16,16],[12,-10],[0,-21],[0,15]],iceShade,0,0,.3);
  poly(core,[[0,40],[-14,16],[0,9],[16,16]],iceWhite,0,0,.5);
  poly(core,[[0,9],[-11,-11],[0,-21],[12,-10]],iceDeep,0,0,.5);
  poly(core,[[0,36],[-2,18],[1,16],[3,21]],B(0xffffff),0,0,.7);
  for(const [x,y,scale,rotation] of [[-20,15,.45,.38],[22,12,.32,-.3]]){
    const splinter=new THREE.Group();splinter.position.set(x,y,-1);splinter.scale.setScalar(scale);splinter.rotation.z=rotation;crystal.add(splinter);
    poly(splinter,[[0,43],[-13,13],[0,-12],[13,13]],iceBlue);poly(splinter,[[0,43],[0,4],[13,13]],iceWhite,0,0,.3);
  }
  const flecks=new THREE.Group();group.add(flecks);
  for(let i=0;i<5;i++){const sparkle=mesh(new THREE.PlaneGeometry(2,2),B(0xc1f6ff,{transparent:true,opacity:.8}),Math.sin(i*2.4)*31,20+i*12,1);sparkle.rotation.z=Math.PI/4;flecks.add(sparkle);}
  const aura=glow(group,map,0x79d7fa,150,0,42,-3,.25);
  return {animated:crystal,update(time){crystal.position.y=Math.sin(time*1.65)*3;core.rotation.z=Math.sin(time*.85)*.025;
    flecks.children.forEach((f,i)=>{f.position.y=20+i*12+Math.sin(time*1.5+i)*4;f.material.opacity=.35+.4*(.5+.5*Math.sin(time*2+i));});
    if(aura)aura.material.opacity=.2+Math.sin(time*1.7)*.045;}};
}

export function createClueProp(clue,glowTex) {
  const group=new THREE.Group();group.name='clue-'+clue.id;
  const ring=mark(group,clue.id==='rain-flower'?0x95dcf2:clue.id==='mist-chest'?0xe6d2a2:0xc2eaff);
  const definition=clue.id==='rain-flower'?makeRainFlower(group,glowTex):clue.id==='mist-chest'?makeMistChest(group,glowTex):makeSnowCrystal(group,glowTex);
  // Keep material fade independent of shared scene materials and of every other prop.
  const materials=[];const seen=new Set();group.traverse(o=>{const list=Array.isArray(o.material)?o.material:[o.material];for(const m of list)if(m&&!seen.has(m)){seen.add(m);materials.push([m,m.opacity]);m.transparent=true;m.depthWrite=false;}});
  let firstGot=null;
  return {group,update(time,got=false,near=false){
    if(got&&firstGot===null)firstGot=time;if(!got)firstGot=null;
    const progress=got?Math.min(1,Math.max(0,(time-firstGot)/.65)):0;
    for(const [m,opacity]of materials)m.opacity=opacity*(got?.23:1);
    ring.material.opacity=got?.07:near?.7+Math.sin(time*4)*.18:.24;
    ring.scale.set(near?1.12:1,.23,1);
    definition.update(time,got,progress);
    // A collected prop stays visibly open/empty, which explains why E no longer picks it up.
    if(got&&clue.id!=='mist-chest')definition.animated.scale.setScalar(1-progress*.22);
  }};
}

function makeSmallFlower(parent,x,y,z,scale=1) {
  const group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);parent.add(group);
  rectangle(group,2,19,B(0x557f79),0,9);
  const petals=B(0x77aaa9),center=B(0xcbd5ad);
  for(let i=0;i<4;i++)ellipse(group,3.3,5.3,petals,Math.sin(i*Math.PI/2)*4,20+Math.cos(i*Math.PI/2)*4,.2);
  ellipse(group,2.6,2.6,center,0,20,.4);return group;
}
function makeFern(parent,x,y,z,scale=1) {
  const group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);parent.add(group);
  const leafMaterial=B(0x617e67);const trunk=B(0x8d9c7d);
  poly(group,[[-1,0],[1,0],[2,26],[0,34]],trunk);
  for(let i=0;i<3;i++)for(const s of [-1,1])poly(group,[[0,4+i*8],[s*(13-i*3),8+i*8],[s*(14-i*3),15+i*7],[0,11+i*7]],leafMaterial,0,0,.2);
  return group;
}
function makeIcicle(parent,x,y,z,scale=1) {
  const group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);parent.add(group);
  poly(group,[[-7,0],[-9,21],[0,38],[8,20],[6,0]],B(0x6fabbc));
  poly(group,[[0,2],[0,35],[6,20],[5,2]],B(0xc1e5e9),0,0,.2);return group;
}

/** Optional world ornaments; no collider or pickup behavior lives in this module. */
export function createLevelDecor(theme,platforms) {
  const group=new THREE.Group();group.name='weather-decor-'+theme;const animated=[];
  if(theme==='rain'){
    const water=B(0x8db1c0,{transparent:true,opacity:.28,depthWrite:false});
    platforms.forEach((p,i)=>{
      const x=p.x+p.w*.43,y=720-p.y;
      // Puddles sit on the platform, not across the jump edge.
      ellipse(group,Math.min(37,p.w*.11),2.5,water,x,y+1,22);
      if(i%3===1){const flower=makeSmallFlower(group,p.x+p.w*.20,y,18,.85);animated.push({type:'flower',object:flower,phase:i});}
      if(i===2||i===5){
        const lamp=new THREE.Group();lamp.position.set(p.x+p.w*.83,y,16);group.add(lamp);
        rectangle(lamp,3,48,B(0x5f717a),0,24);poly(lamp,[[-10,44],[-10,58],[0,65],[10,58],[10,44]],B(0x9da69d));
        rectangle(lamp,13,10,B(0xe6c788),0,51,1);rectangle(lamp,2,11,B(0x67797e),0,51,1.2);
      }
    });
  }else if(theme==='mist'){
    platforms.forEach((p,i)=>{
      const y=720-p.y;
      if(i%2===0){const fern=makeFern(group,p.x+p.w*.31,y,17,.78);animated.push({type:'fern',object:fern,phase:i});}
      if(i===1||i===4||i===7){
        const tree=new THREE.Group();tree.position.set(p.x+p.w*.16,y,10);group.add(tree);
        poly(tree,[[-13,0],[-6,20],[-3,75],[-9,106],[-3,111],[5,83],[8,20],[19,0],[10,1],[0,7]],B(0x4e665b));
        poly(tree,[[0,57],[-22,82],[-29,83],[-13,71],[-1,47]],B(0x4e665b),0,0,-.1);
        poly(tree,[[4,71],[17,89],[18,104],[22,103],[22,86],[5,60]],B(0x60756b),0,0,-.2);
      }
    });
    // A discarded plank and copper loop foreshadow the real locked chest.
    const p=platforms[2];if(p){const x=p.x+p.w*.82,y=720-p.y;const plank=rectangle(group,34,7,B(0x8b7b60),x,y+4,18);plank.rotation.z=-.1;
      const loop=mesh(new THREE.TorusGeometry(4,1,4,16),B(0xb6aa7e),x-7,y+9,19);group.add(loop);}
  }else if(theme==='snow'){
    const snow=B(0xd7e5ed),shade=B(0xb7d4df);
    platforms.forEach((p,i)=>{
      const y=720-p.y;
      // A thin irregular cap is drawn below the exact collision plane.
      const cap=[[3,-1],[p.w-3,-1],[p.w-7,-5],[p.w*.78,-7],[p.w*.62,-4],[p.w*.43,-7],[p.w*.20,-4],[4,-6]];
      poly(group,cap,snow,p.x,y,24);
      if(i%2===1){makeIcicle(group,p.x+p.w*.20,y,18,.55);makeIcicle(group,p.x+p.w*.20+12,y,18,.33);}
      if(i===0||i===4||i===8){const shard=poly(group,[[-4,0],[-7,-18],[0,-43],[6,-20],[5,0]],shade,p.x+p.w*.71,y-8,22);shard.rotation.z=.07;}
    });
  }
  return {group,update(time){animated.forEach(({object,phase,type})=>{object.rotation.z=Math.sin(time*(type==='flower'?1.8:1.1)+phase)*.035;});}};
}
