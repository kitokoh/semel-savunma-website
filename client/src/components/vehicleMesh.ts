import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vehicle } from "@shared/vehicle-display";

// Stylised navigation models. Dimensions are in scene units, not engineering data.
export const finishes = [0x899684, 0xcab48b, 0x708499] as const;
export function buildVehicle(vehicle: Vehicle) {
  const materials: T.MeshStandardMaterial[] = [];
  const metal = (color:number, roughness=.47, metalness=.45) => {
    const m = new T.MeshStandardMaterial({color,roughness,metalness});
    materials.push(m);
    return m;
  };
  const coat=metal(finishes[0]), cap=metal(0x637461,.45), rubber=metal(0x171f27,.82,.12);
  const trim=metal(0x394957,.5,.67), alloy=metal(0xa9b8be,.34,.72);
  const glass=metal(0x1e4059,.19,.76), lamp=metal(0xffecc4,.14,.24);
  lamp.emissive.setHex(0xffdfac).multiplyScalar(.85);
  const mark=metal(0xed9856,.32,.24);
  const panelColors=Array.from({length:3},()=>coat.clone());
  materials.push(...panelColors);
  const root=new T.Group(), upper=new T.Group(), body=new T.Group(), rear=new T.Group(), near=new T.Group();
  root.add(upper, body, rear, near);
  const bins=new Map<T.Group,Map<T.Material,T.BufferGeometry[]>>();
  function add(g:T.Group,m:T.Material,geom:T.BufferGeometry,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    const shape=geom.index?geom.toNonIndexed():geom;
    if(shape!==geom)geom.dispose();
    shape.deleteAttribute("uv");
    shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz))).translate(x,y,z);
    if(!bins.has(g))bins.set(g,new Map());
    const groups=bins.get(g)!;
    if(!groups.has(m))groups.set(m,[]);
    groups.get(m)!.push(shape);
  }
  function block(g:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=0,tilt=0){
    const geom=r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d);
    add(g,m,geom,x,y,z,0,0,tilt);
  }
  function disc(g:T.Group,m:T.Material,x:number,y:number,z:number,r:number,h:number,axis:"x"|"y"|"z"="z",ends=28){
    add(g,m,new T.CylinderGeometry(r,r,h,ends),x,y,z,axis==="z"?Math.PI/2:0,0,axis==="x"?-Math.PI/2:0);
  }
  function profile(g:T.Group,m:T.Material,pts:number[][],depth:number){
    const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:2});
    add(g,m,geo,0,0,-depth/2);
  }
  const truck=vehicle.shape==="truck", light=vehicle.shape==="utility", wheeled=truck||light;
  const turret=vehicle.shape==="tank"||vehicle.shape==="artillery";
  const variant=vehicle.id;
  for(const sign of [-1,1]){
    const g=sign===1?near:rear;
    const z=sign*1.08;
    const axles=truck?[-2.14,-.99,2.03]:light?[-1.86,1.86]:Array.from({length:variant==="m113"?5:6},(_,i)=>-2.12+4.24*i/(variant==="m113"?4:5));
    if(!wheeled){
      const belt=new T.Shape();
      belt.moveTo(-2.16,-1.04);belt.lineTo(2.16,-1.04);
      belt.lineTo(2.73,-.52);belt.quadraticCurveTo(3.14,.05,2.49,.07);
      belt.lineTo(-2.49,.07);belt.quadraticCurveTo(-3.14,.05,-2.73,-.52);
      belt.closePath();
      const hole=new T.Path();
      hole.moveTo(-2.10,-.91);hole.lineTo(-2.60,-.42);hole.quadraticCurveTo(-2.88,-.07,-2.42,-.07);
      hole.lineTo(2.42,-.07);hole.quadraticCurveTo(2.88,-.07,2.60,-.42);hole.lineTo(2.10,-.91);hole.closePath();
      belt.holes.push(hole);
      add(g,rubber,new T.ExtrudeGeometry(belt,{depth:.57,bevelEnabled:false}),0,0,z-.285);
      const path=belt.getSpacedPoints(86);
      for(let i=0;i<path.length-1;i++){
        const a=path[i],b=path[i+1];
        block(g,trim,(a.x+b.x)/2,(a.y+b.y)/2,z,.113,.054,.63,0,Math.atan2(b.y-a.y,b.x-a.x));
      }
      for(const x of [-2.54,2.54]){
        disc(g,trim,x,-.25,z,.251,.53);
        disc(g,cap,x,-.25,z+.275*sign,.19,.055);
        disc(g,alloy,x,-.25,z+.31*sign,.085,.04);
      }
    }
    for(const x of axles){
      const radius=wheeled? .53:.395, y=wheeled?-.58:-.535;
      disc(g,rubber,x,y,z,radius,.465);
      if(wheeled){
        for(let k=0;k<30;k++){
          const angle=Math.PI*k/15;
          block(g,rubber,x+.538*Math.cos(angle),y+.538*Math.sin(angle),z,.064,.091,.49,0,angle);
        }
      }
      disc(g,cap,x,y,z+sign*.24,.317,.07);
      disc(g,trim,x,y,z+sign*.276,.26,.025);
      disc(g,coat,x,y,z+sign*.296,.21,.042);
      disc(g,alloy,x,y,z+sign*.335,.084,.055,"z",12);
      for(let k=0;k<8;k++){
        const angle=Math.PI*k/4;
        disc(g,alloy,x+.156*Math.cos(angle),y+.156*Math.sin(angle),z+sign*.32,.021,.034,"z",6);
      }
    }
    if(!wheeled){
      for(let i=0;i<7;i++){
        const x=-2.38+.77*i;
        block(body,coat,x,.065,1.40*sign,.742,.43,.12,.028);
        block(body,cap,x,.23,1.468*sign,.63,.044,.03);
        for(const dx of [-.27,.27])disc(body,alloy,x+dx,-.07,sign*1.47,.03,.025,"z",6);
      }
    }
    block(body,cap,0,.32,1.22*sign,5.97,.114,.51,.022);
    for(const x of [2.22,2.53])block(body,trim,x,.403,sign*1.24,.22,.089,.24,.022);
    block(body,trim,2.91,.16,1.05*sign,.19,.22,.398,.035);
    disc(body,lamp,3.02,.18,sign*1.07,.073,.045,"x",16);
    block(body,mark,-2.88,.12,1.09*sign,.06,.1,.24);
  }
  profile(body,coat,[[-2.85,.26],[-2.75,-.28],[2.35,-.28],[2.96,.16],[2.79,.32],[-2.54,.38]],2.48);
  block(body,trim,-.18,-.287,0,4.52,.24,1.6,.04);
  block(body,cap,2.88,.02,0,.16,.23,1.79,.024,-.51);
  for(let i=0;i<11;i++)block(body,trim,-2.61+i*.103,.412,0,.06,.07,1.52,0,.14);
  for(const z of [-.96,.96])block(body,trim,-2.1,.423,z,1.02,.08,.21,.012);
  // Recessed deck panels and rails break up the specular highlight.
  for (const z of [-.67,.67]) {
    block(body,coat,1.72,.39,z,1.47,.055,.91,.018);
    for(let i=0;i<8;i++)block(body,trim,1.46+i*.109,.427,z,.034,.023,.57);
    block(body,trim,1.07,.446,z,.058,.06,.43);
    for(const x of [1.11,2.35])for(const dz of [-.376,.376])disc(body,alloy,x,.42,z+dz,.039,.03,"y",8);
  }
  if(turret) {
    disc(upper,trim,-.19,.455,0,1.03,.18,"y");
    disc(upper,cap,-.19,.531,0,1.115,.12,"y");
    const tall=variant==="m109",long=variant==="m1";
    profile(upper,coat,tall?[[-1.94,.61],[-1.83,1.49],[.42,1.48],[.94,.96],[.66,.61]]:
      long?[[-2.04,.69],[-2.21,1.21],[.31,1.24],[1.44,.83],[1.2,.62]]:
      [[-1.68,.74],[-1.33,1.12],[-.89,1.32],[.38,1.29],[1.13,.94],[1.06,.68],[.43,.58],[-1.08,.58]],2.03);
    for(const sign of [-1,1]){
      block(upper,cap,-.59,.94,1.065*sign,1.455,.38,.13,.042);
      for(let i=0;i<6;i++)block(upper,trim,-1.16+i*.113,.921,1.139*sign,.057,.195,.038,0,.25);
      block(upper,mark,-.06,.95,sign*1.143,.069,.26,.019);
      block(upper,alloy,.05,.95,sign*1.143,.055,.26,.019);
      block(upper,cap,-1.58,.81,sign*.72,.8,.29,.53,.038);
    }
    const top=tall?1.57:1.37;
    for(const [x,z,scale] of [[-.55,.43,1],[-.28,-.49,.75]]){
      disc(upper,trim,x,top,z,.41*scale,.17,"y",12);
      disc(upper,glass,x,top+.079,z,.369*scale,.109,"y",12);
      disc(upper,coat,x,top+.171,z,.413*scale,.08,"y",12);
      block(upper,trim,x,top+.242,z,.28,.072,.08,.017);
    }
    const len=variant==="leo"?2.96:2.68;
    block(upper,cap,1.019,.902,0,.508,.469,.782,.09);
    disc(upper,trim,1.34,.948,0,.188,.29,"x");
    disc(upper,coat,1.46+len/2,.948,0,.089,len,"x");
    for(const [x,d,r] of [[1.6,.31,.136],[2.68,.44,.132],[1.39+len,.291,.126]]){
      disc(upper,cap,x,.948,0,r,d,"x");
      disc(upper,trim,x+d/2,.948,0,r+.006,.026,"x");
    }
  }else if(wheeled) {
    if(truck){
      block(upper,coat,-1.01,.94,0,3.34,1.04,2.32,.087);
      for(let k=0;k<7;k++)block(upper,cap,-2.47+k*.485,.958,0,.067,1.1,2.366,.03);
    }
    const start=truck? .78:-1.78;
    const height=variant==="mrap"?1.76:1.46;
    profile(upper,coat,[[start,.4],[start+.11,height],[1.52,height],[2.01,.89],[2.76,.76],[2.76,.41]],2.19);
    for(const z of [-1.119,1.119]){
      const count=truck?1:3;
      const width=(1.56-start)/count;
      for(let k=0;k<count;k++){
        block(upper,glass,start+width*(k+.56),height-.321,z,width-.156,.38,.074,.022);
        block(upper,cap,start+width*(k+.56),.69,z,width-.12,.374,.08,.02);
      }
    }
    block(upper,glass,1.775,(height+.909)/2,0,.084,.55,1.89,.018,.65);
    for(let k=0;k<10;k++)block(upper,trim,2.8,.611,-.6+k*.134,.078,.21,.073);
  }else{
    profile(upper,coat,[[-2.66,.41],[-2.55,1.45],[1.47,1.45],[2.73,.41]],2.27);
    for(const z of [-1.168,1.168]){
      for(let k=0;k<6;k++){
        block(upper,cap,-2.11+k*.584,.89,z,.526,.784,.068,.017);
        block(upper,glass,-2.11+k*.584,1.14,z*1.04,.344,.142,.055,.02);
      }
    }
    for(const x of [-1.75,.84])disc(upper,cap,x,1.533,0,.46,.126,"y",12);
    if(vehicle.shape==="recovery")block(upper,trim,-.44,1.74,0,3.981,.162,.309,.042,.078);
    if(variant==="m2")disc(upper,trim,.113,1.61,0,.676,.296,"y",10);
  }
  for(const [group,batches] of bins)for(const [mat,shapes] of batches){
    const geometry=mergeGeometries(shapes);
    for(const shape of shapes)shape.dispose();
    const family=group===upper?0:group===body?1:2;
    group.add(new T.Mesh(geometry,mat===coat?panelColors[family]:mat));
  }
  bins.clear();
  return {
    root, groups:[upper,body,near],
    pose(progress:number){
      upper.position.set(-.28*progress,1.27*progress,0);
      body.position.set(0,.035*progress,0);
      near.position.set(-.24*progress,-.77*progress,.83*progress);
      rear.position.set(.24*progress,-.54*progress,-.88*progress);
    },
    finish(index:number,selected=-1){
      coat.color.setHex(finishes[index]??finishes[0]);
      panelColors.forEach((material,i)=>{
        material.color.copy(coat.color);
        material.emissive.setHex(selected===i?0x08547c:0x000000);
      });
      cap.color.copy(coat.color).multiplyScalar(.68);
    },
    dispose(){
      root.traverse(obj=>{if(obj instanceof T.Mesh)obj.geometry.dispose()});
      materials.forEach(m=>m.dispose());
    }
  };
}
