import { useEffect, useRef, useState, type ReactNode } from "react";
import * as T from "three";
import type { Vehicle } from "@shared/vehicle-display";
import { useI18n } from "@/i18n/I18nProvider";
import { createGround, createLighting, createModel } from "./vehicleStudioStage";
import { modelSlotFor } from "./vehicleModelImport";

const words = {
  fr:["Faire glisser pour tourner","Agrandir","Réduire","Plein écran","Quitter le plein écran","Olive","Sable","Acier","Illustration 3D","Séparer","Assembler","Finition visuelle","Mode carte","Vue éclatée · utilisez les flèches pour explorer","Vue assemblée"],
  tr:["Döndürmek için sürükleyin","Yaklaştır","Uzaklaştır","Tam ekran","Tam ekrandan çık","Zeytin","Kum","Çelik","Temsili 3B çizim","Parçala","Birleştir","Görsel kaplama","Harita modu","Patlatılmış görünüm · gezmek için ok tuşlarını kullanın","Birleştirilmiş görünüm"],
  en:["Drag to rotate","Zoom in","Zoom out","Full screen","Exit full screen","Olive","Sand","Steel","3D illustration","Explode","Assemble","Visual finish","Map mode","Exploded view · use the arrow keys to explore","Assembled view"],
  ar:["اسحب للتدوير","تكبير","تصغير","ملء الشاشة","مغادرة ملء الشاشة","زيتوني","رملي","فولاذي","رسم ثلاثي الأبعاد","تفكيك","تجميع","اللون التوضيحي","وضع الخريطة","عرض تفكيكي · استخدم الأسهم للتنقل","العرض المجمّع"],
  ru:["Потяните для поворота","Приблизить","Отдалить","На весь экран","Свернуть","Оливковый","Песочный","Стальной","3D-иллюстрация","Разобрать","Собрать","Цвет модели","Режим карты","Разнесённый вид · стрелки для навигации","Собранный вид"],
  uk:["Потягніть, щоб повернути","Наблизити","Віддалити","На весь екран","Вийти","Оливковий","Пісочний","Сталевий","3D-ілюстрація","Розібрати","Зібрати","Колір моделі","Режим карти","Рознесений вигляд · стрілки для навігації","Зібраний вигляд"],
};

type Props = { vehicle:Vehicle; fallback:ReactNode; selected:number; choose?:(i:number)=>void; titles:string[] };
type Input = { angle:number; manual:boolean|null; over:boolean; zoom:number; paint:number; selected:number; card:boolean };
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max));

const ANCHORS: [number,number,number][] = [[.11,1.28,1.18],[-1.72,.05,1.47],[1.36,-.59,1.39]];

/**
 * Scène 3D d'un seul véhicule. `card` coupe toute interception du pointeur :
 * la carte reste un bouton, le canvas n'est plus qu'un décor.
 */
function mount(canvas: HTMLCanvasElement, vehicle: Vehicle, control: Input,
  markers: (HTMLButtonElement|null)[], fallback:()=>void, onOpen:(next:boolean)=>void) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-5,5,3,-3,.1,60);
  camera.position.set(4.9,3.8,11);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const model=createModel(vehicle);
  scene.add(model.root);
  const lighting=createLighting(scene);
  const ground=createGround();
  scene.add(ground.mesh);
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let alive=true,visible=true,raf=0,last=0;
  let amount=0,speed=0,spin=control.angle,zoom=1,open=false;
  const v=new T.Vector3();
  function refresh(){
    if(alive && visible && !raf && !document.hidden)raf=requestAnimationFrame(draw);
  }
  function draw(time:number){
    raf=0;
    if(!alive||!visible||document.hidden)return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const dt=clamp((time-last)/1000,1/120,1/30);
    last=time;
    const scrub=motion.matches?0:clamp((window.innerHeight*.17-rect.top)/(.52*rect.height),0,1);
    const target=control.manual===null?(control.over?1:scrub):Number(control.manual);
    const intended=control.zoom*(control.over&&!motion.matches?1.045:1);
    if(motion.matches){amount=target;speed=0;spin=control.angle;zoom=intended;}
    else{
      speed+=(132*(target-amount)-18*speed)*dt;
      amount+=speed*dt;
      spin+=(control.angle-spin)*dt*11;
      zoom+=(intended-zoom)*dt*9;
    }
    if(open!==(target>.5)){open=!open;onOpen(open)}
    const ratio=rect.width/rect.height;
    const height=Math.max(5.55+amount*1.37,9.15/ratio)/zoom;
    camera.top=height/2;camera.bottom=-height/2;camera.left=-height*ratio/2;camera.right=-camera.left;
    camera.updateProjectionMatrix();
    model.root.rotation.y=spin;
    model.root.position.set(0,-.24-.09*amount,0);
    model.pose(amount);
    model.finish(control.paint,control.selected);
    ground.mesh.position.y=-1.375-amount*.88;
    ground.material.uniforms.phase.value=amount;
    for(const [idx,g] of model.groups.entries()){
      const el=markers[idx];
      if(!el)continue;
      g.updateWorldMatrix(true,false);
      v.set(...ANCHORS[idx]).applyMatrix4(g.matrixWorld).project(camera);
      el.style.left=clamp((v.x+1)*50,6,94)+"%";
      el.style.top=clamp((1-v.y)*50,10,90)+"%";
    }
    renderer.render(scene,camera);
    if(Math.abs(target-amount)+Math.abs(speed)+Math.abs(control.angle-spin)+Math.abs(intended-zoom)>.001)refresh();
  }
  const resize=new ResizeObserver(()=>{
    if(canvas.clientWidth&&canvas.clientHeight){
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
      refresh();
    }
  });
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible)refresh();
  });
  const onLost=(event: Event)=>{event.preventDefault();fallback()};
  canvas.addEventListener("webglcontextlost",onLost);
  resize.observe(canvas);observer.observe(canvas);
  window.addEventListener("scroll",refresh,{passive:true});
  document.addEventListener("visibilitychange",refresh);
  motion.addEventListener("change",refresh);
  renderer.setSize(canvas.clientWidth||1,canvas.clientHeight||1,false);
  refresh();
  return {refresh,dispose(){
    alive=false;
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll",refresh);
    document.removeEventListener("visibilitychange",refresh);
    motion.removeEventListener("change",refresh);
    canvas.removeEventListener("webglcontextlost",onLost);
    resize.disconnect();observer.disconnect();
    model.dispose();
    ground.dispose();
    lighting.dispose();
    scene.remove(model.root);
    renderer.dispose();
    renderer.forceContextLoss?.();
  }};
}

export default function VehicleStudio({vehicle,selected,fallback,choose,titles}:Props){
  const {locale}=useI18n();
  const l=words[locale]??words.en;
  const holder=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
  const markers=useRef<(HTMLButtonElement|null)[]>([]);
  const [failed,setFailed]=useState(false),[expanded,setExpanded]=useState(false),[paint,setPaint]=useState(0);
  const [full,setFull]=useState(false),[card,setCard]=useState(false);
  const pointer=useRef<{x:number;y:number;angle:number;moved:boolean}|null>(null);
  const params=useRef<Input>({angle:0,manual:null,over:false,zoom:1,paint:0,selected,card:false});
  const view=useRef<ReturnType<typeof mount>|null>(null);
  const update=(patch:Partial<Input>)=>{Object.assign(params.current,patch);view.current?.refresh()};
  const toggle=()=>update({manual:!expanded});
  useEffect(()=>{
    if(!canvas.current||failed)return;
    const change=()=>setFull(document.fullscreenElement===holder.current);
    try {
      view.current=mount(canvas.current,vehicle,params.current,markers.current,()=>setFailed(true),setExpanded);
    }catch{setFailed(true);return}
    document.addEventListener("fullscreenchange",change);
    return ()=>{document.removeEventListener("fullscreenchange",change);view.current?.dispose();view.current=null};
  },[vehicle,failed]);
  useEffect(()=>{
    params.current.selected=selected;
    params.current.manual=selected>=0?true:null;
    view.current?.refresh();
  },[selected]);
  // Le modèle GLB local n'est jamais activé sans slot approuvé par le PM.
  useEffect(()=>{
    if(!modelSlotFor(vehicle.id)) return;
    // Le raccordement au chargeur GLB est laissé au PM : le contrat et
    // l'audit sont prêts, l'activation attend son accord.
  },[vehicle.id]);
  if(failed)return <>{fallback}</>;
  const control="grid size-9 place-items-center rounded border border-slate-500/50 bg-slate-950/50 text-lg text-white hover:border-cyan-200 focus-visible:outline-2";
  const closeFull=()=>{
    if(document.fullscreenElement===holder.current)void document.exitFullscreen().catch(()=>setFull(false));
    else setFull(false);
  };
  const live = card ? l[14] : expanded ? l[13] : l[12];
  return <div ref={holder} data-studio={vehicle.id}
      style={{ background:"radial-gradient(ellipse at 54% 43%,#325068,#12293f 54%,#071422 96%)" }}
      className={full?"fixed inset-0 z-[100] flex h-dvh w-screen flex-col justify-center overflow-hidden":"relative w-full overflow-hidden rounded border border-white/10"}>
    <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white">
      <span className="font-mono text-[10px] tracking-wider text-cyan-100">3D &nbsp; / &nbsp; <bdi>{vehicle.name}</bdi></span>
      <div className="flex gap-1">
        <button type="button" aria-label={l[2]} className={control} onClick={()=>update({zoom:Math.max(.75,params.current.zoom-.15)})}>−</button>
        <button type="button" aria-label={l[1]} className={control} onClick={()=>update({zoom:Math.min(1.5,params.current.zoom+.15)})}>+</button>
        <button type="button" aria-label={full?l[4]:l[3]} className={control} onClick={()=>{
          if(full){closeFull();return;}
          if(holder.current?.requestFullscreen) void holder.current.requestFullscreen().catch(()=>setFull(true));
          else setFull(true);
        }}>⛶</button>
      </div>
    </div>
    <div dir="ltr" onPointerEnter={e=>{if(e.pointerType==="mouse"&&!card)update({over:true})}}
      onPointerLeave={e=>{if(e.pointerType==="mouse")update({over:false,manual:selected>=0?true:null})}}
      className={full?"relative min-h-0 flex-1":"relative aspect-[1.4] w-full md:aspect-[1.65]"}>
      <canvas ref={canvas}
        className={"absolute inset-0 block size-full touch-pan-y outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-cyan-200 "+(card?"pointer-events-none cursor-default":"cursor-grab active:cursor-grabbing")}
        {...(card ? { "aria-hidden": true } : {})}
        role={card?undefined:"button"} aria-label={card?undefined:l[8]+" · "+l[0]} aria-pressed={card?undefined:expanded} tabIndex={card?-1:0}
        onKeyDown={e=>{
          if(card)return;
          if(e.key==="Escape"){if(full)closeFull();else update({manual:false});return}
          if(e.key==="Enter"||e.key===" "){e.preventDefault();toggle()}
          if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
            e.preventDefault();update({angle:params.current.angle+(e.key==="ArrowRight"? .25:-.25)});
          }
        }}
        onPointerDown={e=>{
          if(card||!e.isPrimary)return;
          pointer.current={x:e.clientX,y:e.clientY,angle:params.current.angle,moved:false};
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e=>{
          const p=pointer.current;
          if(card||!p||!e.isPrimary)return;
          const dx=e.clientX-p.x;
          if(Math.abs(dx)>4||Math.abs(e.clientY-p.y)>6)p.moved=true;
          if(p.moved)update({angle:p.angle+dx/100});
        }}
        onPointerCancel={()=>{pointer.current=null}}
        onPointerUp={e=>{if(e.isPrimary&&pointer.current&&!pointer.current.moved&&!card)toggle();pointer.current=null}}
      />
      {choose && !card && titles.map((title,i)=><button key={i} type="button" aria-label={title} title={title} onKeyDown={e=>{if(e.key==="Escape")closeFull()}}
        ref={el=>{markers.current[i]=el}} aria-pressed={selected===i}
        onClick={()=>{update({manual:true});choose(i)}}
        className="absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-cyan-100 bg-slate-950/85 font-mono text-xs text-white shadow-[0_0_0_5px_#79e5ff24] hover:scale-110 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950">
        0{i+1}
      </button>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3">
      <div role="group" aria-label={l[11]} className="flex gap-1">
        {["#899684","#cab48b","#708499"].map((color,i)=><button key={i} type="button" title={l[i+5]} aria-label={l[i+5]} aria-pressed={paint===i}
          className="grid size-9 place-items-center rounded-full border border-transparent aria-pressed:border-cyan-200" onClick={()=>{setPaint(i);update({paint:i})}}>
          <span style={{backgroundColor:color}} className="size-6 rounded-full border border-white/25"/>
        </button>)}
      </div>
      <span className="order-last w-full text-center text-xs text-slate-300 xl:order-none xl:w-auto" aria-live="polite">{live}</span>
      <div className="flex gap-1">
        <button type="button" aria-pressed={card} aria-label={l[12]} title={l[12]}
          onClick={()=>{const next=!card;setCard(next);update({card:next,manual:next?false:params.current.manual,over:false})}}
          className="grid size-10 place-items-center rounded border border-white/25 px-2 text-xs font-semibold text-white aria-pressed:border-cyan-200 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950">
          ⌗
        </button>
        <button type="button" aria-pressed={expanded} onClick={toggle} className="min-h-10 rounded border border-cyan-100/50 px-3 text-xs font-semibold text-cyan-100 hover:bg-white/10">
          {expanded?l[10]:l[9]}
        </button>
      </div>
    </div>
  </div>;
}
