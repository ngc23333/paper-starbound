import * as THREE from '../vendor/three.module.js';

// Preserve the supplied artwork and its natural pixel aspect. Physics dimensions are
// a forgiving collider, NEVER the dimensions used to stretch the image.
// Only local joint regions bend; the whole sprite always has unit scale.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const rotate=(x,y,px,py,c,s,w)=>{const dx=x-px,dy=y-py;return [x+(px+dx*c-dy*s-x)*w,y+(py+dx*s+dy*c-y)*w];};
export class PaperHero {
  constructor(){
    this.root=new THREE.Group();this.visual=new THREE.Group();this.root.add(this.visual);
    this.height=132;this.walkPhase=0;this.walkBlend=0;this.sourceWidth=1199;this.sourceHeight=1312;
    this.material=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,alphaTest:.035,side:THREE.DoubleSide,depthWrite:false});
    this.geometry=new THREE.PlaneGeometry(1,1,80,96);
    this.sprite=new THREE.Mesh(this.geometry,this.material);this.sprite.frustumCulled=false;this.visual.add(this.sprite);this.sprite.visible=false;
    this.buildGeometry();
    this.ready=new THREE.TextureLoader().loadAsync('assets/paper-hero.png').then(texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
      this.sourceWidth=texture.image.width;this.sourceHeight=texture.image.height;
      this.texture=texture;this.material.map=texture;this.material.needsUpdate=true;this.buildGeometry();this.sprite.visible=true;
    });
  }
  buildGeometry(){
    const uv=this.geometry.attributes.uv,positions=this.geometry.attributes.position;
    this.sourceAspect=this.sourceWidth/this.sourceHeight;
    this.pixelScale=this.height/this.sourceHeight;
    this.source=new Float32Array(uv.count*2);
    for(let i=0;i<uv.count;i++){
      const x=uv.getX(i)*this.sourceWidth,y=(1-uv.getY(i))*this.sourceHeight;
      this.source[i*2]=x;this.source[i*2+1]=y;
      positions.setXYZ(i,(x-this.sourceWidth/2)*this.pixelScale,(this.sourceHeight-y)*this.pixelScale,0);
    }
    positions.needsUpdate=true;
  }
  update(p,time,dt){
    const speed=Math.abs(p.vx||0),run=!!p.on&&speed>18,dash=p.dashTime>0,air=!p.on;
    const blend=1-Math.exp(-15*Math.max(0,Math.min(.05,dt)));
    this.walkBlend+=((run?Math.min(speed/360,1):0)-this.walkBlend)*blend;
    if(run)this.walkPhase+=speed*Math.max(0,dt)*.038;
    const stride=Math.sin(this.walkPhase)*this.walkBlend;
    const jump=air?Math.max(0,Math.min(1,-(p.vy||0)/660)):0;
    const legA=air?-.14-jump*.10:stride*.20,legB=air?.13+jump*.08:-stride*.20;
    const kneeA=air?.18:Math.max(0,-stride)*.20,kneeB=air?.12:Math.max(0,stride)*.20;
    const attack=p.slash>0?(1-Math.min(1,p.slash/.20)):0;
    const armA=-stride*.10,armB=p.slash>0?-.55*Math.sin(attack*Math.PI):stride*.12+(air?-.13:0);
    const rotations=[legA,legB,kneeA,kneeB,armA,armB,Math.sin(time*5)*(.015+speed*.00007)].map(a=>[Math.cos(a),Math.sin(a)]);
    this.visual.scale.set(p.face<0?-1:1,1,1);
    this.visual.rotation.z=dash?-.10:0;
    this.visual.position.y=0;
    this.visual.visible=!(p.inv>0&&Math.floor(time*18)%2===1);
    const positions=this.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const sx=this.source[i*2],sy=this.source[i*2+1];
      let x=sx,y=sy;
      const legs=smooth(865,965,sy),right=smooth(545,610,sx);
      let r=rotations[0];[x,y]=rotate(x,y,475,890,r[0],r[1],legs*(1-right));
      r=rotations[1];[x,y]=rotate(x,y,645,890,r[0],r[1],legs*right);
      r=rotations[2];[x,y]=rotate(x,y,410,1085,r[0],r[1],smooth(1000,1120,sy)*(1-right));
      r=rotations[3];[x,y]=rotate(x,y,695,1065,r[0],r[1],smooth(1000,1120,sy)*right);
      const armMask=(cx,cy,rx,ry)=>Math.max(0,1-Math.pow((sx-cx)/rx,2)-Math.pow((sy-cy)/ry,2));
      r=rotations[4];[x,y]=rotate(x,y,420,460,r[0],r[1],armMask(470,585,165,185));
      r=rotations[5];[x,y]=rotate(x,y,715,495,r[0],r[1],armMask(804,660,140,175));
      r=rotations[6];[x,y]=rotate(x,y,382,735,r[0],r[1],armMask(374,825,115,130));
      positions.setXYZ(i,(x-this.sourceWidth/2)*this.pixelScale,(this.sourceHeight-y)*this.pixelScale,0);
    }
    positions.needsUpdate=true;
  }
  dispose(){this.geometry.dispose();this.material.dispose();this.texture?.dispose();this.root.clear();}
}
