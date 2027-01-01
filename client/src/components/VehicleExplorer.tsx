import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { pickLocalized, useI18n } from "@/i18n/I18nProvider";
import { DISPLAY_KEY, HERO_SLOTS_KEY, heroTiles, parseDisplay, parseSlots, VEHICLES, type Vehicle } from "@shared/vehicle-display";
import { modelSlotFor } from "./vehicleModelImport";
import { ProductVisual } from "./ProductVisual";

const copy = {
  fr: ["Vue éclatée", "Assembler", "Survolez ou touchez le véhicule", "Schéma illustratif", "Toutes les pièces", "Accueil classique", "Explorer les pièces", "Fermer", "Aucune pièce dans cette famille"],
  en: ["Exploded view", "Assemble", "Hover over or tap the vehicle", "Illustrative diagram", "All parts", "Classic home", "Explore parts", "Close", "No parts in this family"],
  tr: ["Patlatılmış görünüm", "Birleştir", "Aracın üzerine gelin veya dokunun", "Temsili çizim", "Tüm parçalar", "Klasik görünüm", "Parçaları keşfedin", "Kapat", "Bu grupta parça yok"],
  ru: ["Разнесённый вид", "Собрать", "Наведите курсор или коснитесь машины", "Условная схема", "Все детали", "Классический вид", "Изучить детали", "Закрыть", "В этой группе нет деталей"],
  uk: ["Рознесений вигляд", "Зібрати", "Наведіть вказівник або торкніться машини", "Умовна схема", "Усі деталі", "Класичний вигляд", "Переглянути деталі", "Закрити", "У цій групі немає деталей"],
  ar: ["عرض تفكيكي", "تجميع", "مرّر المؤشر فوق المركبة أو المسها", "رسم توضيحي", "جميع القطع", "العرض التقليدي", "استكشف القطع", "إغلاق", "لا توجد قطع في هذه الفئة"],
};
export function useVehicleDisplay() {
  const { settings, locale } = useI18n();
  const config = parseDisplay(settings?.[DISPLAY_KEY]);
  // Choix par emplacement (facultatif) : une tuile de plateforme peut montrer
  // ou masquer son véhicule indépendamment des autres et du mode général.
  const slots = parseSlots(settings?.[HERO_SLOTS_KEY]);
  const tiles = heroTiles(config, slots);
  return { config, slots, tiles, labels: copy[locale] ?? copy.en,
    enabled: VEHICLES.filter(v => tiles.some(t => t.id === v.id && t.showcase)),
    featured: VEHICLES.find(v => v.id === config.featured) ?? VEHICLES[0] };
}

const families = ["structure", "mecanique", "transmission"] as const;
type Family = typeof families[number];

// Separate, articulated graphic layers. These are navigation illustrations,
// never a parts fitment guide or an engineering drawing.
const Studio = lazy(() => import("./VehicleStudio").catch(()=>({
  default: ({fallback}:{fallback: React.ReactNode})=><>{fallback}</>,
})));

export function Assembly({vehicle,highlight,choose,renderer}:{
  vehicle:Vehicle; highlight?:Family; choose?:(family:Family)=>void; renderer?:"diagram"|"studio";
}){
  const {config}=useVehicleDisplay();
  const {t}=useI18n();
  // Un seul modèle GLB approuvé par véhicule : sans slot au registre, le
  // studio reste sur son illustration procédurale.
  const requested=(renderer??config.renderer)==="studio"&&modelSlotFor(vehicle.id)!==null;
  const anchor=useRef<HTMLDivElement>(null);
  const [ready,setReady]=useState(false);
  const [inView,setInView]=useState(false);
  useEffect(()=>{
    if(!requested||!anchor.current||!window.WebGL2RenderingContext)return;
    const io=new IntersectionObserver(entries=>{
      const visible=entries.some(e=>e.isIntersecting);
      setInView(visible);
      if(visible){setReady(true);io.disconnect()}
    },{rootMargin:"180px"});
    io.observe(anchor.current);
    return ()=>io.disconnect();
  },[requested]);
  const fallback=<FlatAssembly vehicle={vehicle} highlight={highlight}/>;
  if(!requested)return fallback;
  // Hors champ, la scène est démontée : le canvas, le contexte WebGL et la
  // boucle de rendu sont libérés, puis remontés au retour.
  return <div ref={anchor} className="min-w-0">
    {ready&&inView?<Suspense fallback={fallback}>
      <Studio key={vehicle.id} vehicle={vehicle} fallback={fallback}
        selected={highlight ? families.indexOf(highlight) : -1}
        titles={families.map(f=>t(("cat.cat."+f) as "cat.cat.structure"))}
        choose={choose?i=>choose(families[i]):undefined}/>
    </Suspense>:fallback}
  </div>;
}

function FlatAssembly({ vehicle, highlight }: { vehicle: Vehicle; highlight?: Family }) {
  const uid = "vx" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { labels } = useVehicleDisplay();
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = pinned || (!dismissed && hover);
  const { shape } = vehicle;
  const truck = shape === "truck", wheels = truck || shape === "utility";
  const gun = shape === "tank" || shape === "artillery";
  const positions = truck ? [195, 292, 512] : wheels ? [202, 504] :
    vehicle.id === "m113" ? [174, 264, 354, 444, 534] : [158, 236, 314, 392, 470, 548];
  const paint = (n: string) => "url(#" + uid + n + ")";
  const steel = paint("steel"), edge = paint("edge"), shadow = paint("dark"), glass = paint("glass");
  const move = (x:number, y:number, delay=0) => ({
    transform: open ? "translate("+x+"px,"+y+"px)" : "translate(0px,0px)",
    transitionDelay: delay+"ms",
  });
  const hot = (n:number) => open && highlight === families[n] ? "#57d7ff" : "#122337";
  const layer = "transition-transform duration-700 ease-in-out motion-reduce:transition-none";
  const bogie = (back:boolean) => <g className={layer} style={back ? move(22,18) : move(-20,77,65)}>
    <g transform={back ? "translate(64 -32)" : undefined}>
      {!wheels && <>
        <path d="M160 244H551Q611 244 585 288L550 316Q540 326 509 326H192Q170 326 157 311L122 283Q99 244 160 244Z" fill={shadow} stroke="#091321" strokeWidth="12"/>
        <path d="M160 245H549Q605 245 582 286L548 314Q534 324 510 324H192Q171 324 158 311L123 282Q100 245 160 245Z" fill="none" stroke="#8c9da6" strokeWidth="8" strokeDasharray="7 4"/>
      </>}
      {positions.map((x,i) => <g key={x} className={layer} style={move((i-(positions.length-1)/2)*4,back?0:5,100+i*24)}>
        <g transform={"translate("+x+" "+(wheels?285:281)+")"}>
          <ellipse cx="12" cy="-4" rx={wheels?47:34} ry={wheels?49:35} fill="#111c29"/>
          <circle r={wheels?47:34} fill={shadow} stroke={hot(2)} strokeWidth="3"/>
          <circle r={wheels?45:32} fill="none" stroke="#5b6b74" strokeDasharray="4 3" strokeWidth="4"/>
          <circle r="26" fill={steel} stroke="#bcc8cf" strokeWidth="1.5"/>
          <circle r="21" fill={shadow}/><circle r="16" fill={steel}/>
          {Array.from({length:8},(_,j)=><circle key={j} cx="12" cy="0" r="1.9" fill="#122337" transform={"rotate("+j*45+")"}/>)}
          <circle r="7" fill={edge}/>
        </g>
      </g>)}
    </g>
  </g>;
  const close = () => {setPinned(false);setDismissed(true)};
  return <button type="button" data-assembly={vehicle.id} aria-pressed={open}
    aria-label={vehicle.name+" · "+(open?labels[1]:labels[0])}
    onPointerEnter={e=>{if(e.pointerType==="mouse"){setHover(true);setDismissed(false)}}}
    onPointerLeave={()=>{setHover(false);setDismissed(false)}}
    onKeyDown={e=>{if(e.key==="Escape")close()}}
    onClick={()=>{if(open)close();else {setPinned(true);setDismissed(false)}}}
    className="relative block w-full touch-manipulation overflow-hidden rounded-sm text-start text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
    style={{background:"radial-gradient(ellipse at 47% 48%,#304960 0%,#13283e 56%,#0b192a 100%)"}}>
    <svg viewBox="0 0 760 466" className="block w-full" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        {([["steel","#d5d9ce","#83949a","#435768"],["edge","#f2f3de","#c0cbc4","#889da5"],["dark","#465564","#1a2939","#06111e"],["glass","#9de3f7","#42718b","#112a40"]] as const).map(([id,a,b,c])=>
          <linearGradient key={id} id={uid+id} x2="0.2" y2="1">
            <stop stopColor={a}/><stop offset=".45" stopColor={b}/><stop offset="1" stopColor={c}/>
          </linearGradient>)}
        <pattern id={uid+"grid"} width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 32V0H32" fill="none" stroke="#9fc8e4" strokeOpacity=".12"/></pattern>
        <radialGradient id={uid+"fade"}><stop stopColor="#030a15" stopOpacity=".85"/><stop offset="1" stopColor="#030a15" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="760" height="466" fill={paint("grid")}/>
      <g opacity=".4" stroke="#85bee0" fill="none">
        <circle cx="380" cy="228" r="188" strokeDasharray="1 9"/><path d="M28 62V28H62M698 28H732V62M28 394V428H62M698 428H732V394"/>
      </g>
      <ellipse cx="371" cy={open?402:323} rx="307" ry="29" fill={paint("fade")}/>
      <g opacity={open ? 0.75 : 0} stroke="#7cdcff" strokeWidth="1.4" fill="none" strokeDasharray="4 6" className="transition-opacity duration-300 motion-reduce:transition-none">
        <path d="M205 136V374M366 121V377M522 126V375M235 131H120L81 91H49M149 222H43M160 352H88L54 318"/>
      </g>
      <g strokeWidth="2" stroke="#132030">
        {bogie(true)}
        <g className={layer} style={move(8,-2)} stroke={hot(1)}>
          <path d="M111 217L187 180H600L661 210L590 254H147Z" fill={edge}/>
          <path d="M111 217H559L590 241L551 284H173L127 254Z" fill={steel}/>
          <path d="M559 217L624 186L661 210L590 241Z" fill={edge}/>
          <path d="M590 241L661 210L620 252L551 284Z" fill={shadow}/>
          <path d="M118 231H560L542 264H154Z" fill={shadow}/>
          {Array.from({length:7},(_,i)=><g key={i} transform={"translate("+(134+i*61)+" 224)"}>
            <path d="M0 0H58L52 30H9Z" fill={steel}/><path d="M6 4H53" stroke="#dae5e0" strokeWidth="1"/>
            <circle cx="30" cy="20" r="2" fill="#131d29"/>
          </g>)}
          <path d="M594 245L642 223" stroke="#94a6ad" strokeWidth="4"/>
          <path d="M569 222L582 216L591 222L577 228ZM608 204L621 198L630 204L617 210Z" fill="#fff3bb"/>
        </g>
        <g className={layer} style={move(-8,-77,40)} stroke={hot(0)}>
          {gun ? <>
            <path d="M240 195V213Q345 232 461 199V176Z" fill={shadow}/>
            <path d={shape==="artillery"?"M155 138L193 110H393L466 159L430 200H175Z":vehicle.id==="m60"?"M210 174Q251 119 324 128L412 144L465 172L425 199H235Z":"M174 149L315 129L439 150L487 172L415 201H219Z"} fill={steel}/>
            <path d={shape==="artillery"?"M155 138L224 104H410L449 129L387 153Z":"M210 156L283 124H383L447 146L389 169Z"} fill={edge}/>
            <path d="M389 169L447 146L486 168L426 199Z" fill={shadow}/>
            <g className={layer} style={move(34,-7,75)}>
              <path d="M431 164L657 144L660 155L434 183Z" fill={steel}/>
              <path d="M435 159L469 155L477 180L436 186ZM543 148L568 147L572 168L546 170ZM645 142L677 138L681 156L649 159Z" fill={edge}/>
              <ellipse cx="678" cy="147" rx="5" ry="9" fill={shadow}/>
            </g>
            <path d="M260 143V126L290 113H332L351 132L324 145Z" fill={shadow}/>
            <path d="M260 125L286 110H333L345 119L321 132Z" fill={edge}/>
            <path d="M274 130L312 133M328 133L342 126" stroke="#95dcf2" strokeWidth="4"/>
            {Array.from({length:4},(_,i)=><path key={i} d={"M"+(241+15*i)+" 171l6 13"} strokeWidth="7" stroke="#293945"/>)}
          </> : <>
            <path d={truck?"M129 214V118H385V214ZM407 214V124H496L542 177H562V215Z":wheels?"M141 214L162 166L231 161L273 114H421L474 163L552 177L566 216Z":"M129 215L140 130H445L551 218Z"} fill={steel}/>
            <path d={truck?"M129 118L189 91H448L385 118ZM407 124L467 94H556L496 124Z":wheels?"M273 114L331 86H483L421 114Z":"M140 130L205 101H511L445 130Z"} fill={edge}/>
            <path d={truck?"M496 124L556 94L600 147L542 177Z":wheels?"M421 114L483 86L537 134L474 163Z":"M445 130L511 101L616 188L551 218Z"} fill={glass}/>
            <path d={truck?"M542 177L600 147L625 155L562 179V215L625 182V155":wheels?"M474 163L537 134L615 148L552 177L566 216L630 184L615 148":"M143 142H435L495 209H146Z"} fill={steel}/>
            {truck?<><path d="M417 134H489L519 173H417Z" fill={glass}/>{[166,214,262,310,358].map(x=><path key={x} d={"M"+x+" 125v81"}/>)}</>:
              wheels?<path d="M252 158L282 123H336V158ZM347 123H415L451 158H347Z" fill={glass}/>:
              [176,230,284,338,392].map(x=><path key={x} d={"M"+x+" 150h35v15h-35Z"} fill={glass}/>)}
            {shape==="recovery" && <path d="M193 127L404 85L549 98L413 101L209 133Z" fill={edge}/>}
          </>}
        </g>
        {bogie(false)}
      </g>
      {open && [91,222,318].map((y,i)=><g key={i} transform={"translate(47 "+y+")"}>
        <circle r="19" fill={highlight===families[i]?"#007ba8":"#0a243b"} stroke="#89dbfc"/>
        <text textAnchor="middle" y="6" fill="white" fontSize="16" fontFamily="monospace">0{i+1}</text>
      </g>)}
    </svg>
    <span className="absolute inset-x-4 bottom-3 flex items-center justify-between gap-2 text-[11px] font-semibold md:text-xs">
      <span className="text-slate-300">{labels[3]}</span><span className="text-cyan-200">{open? "− "+labels[1] : "+ "+labels[0]}</span>
    </span>
  </button>;
}

function Parts({ vehicle, family }: {vehicle: Vehicle; family?: Family}) {
  const {locale,t} = useI18n();
  const {labels} = useVehicleDisplay();
  const parts = trpc.products.paged.useQuery(
    {categorySlug:vehicle.slug, family:family??null, page:1, pageSize:12},
    {staleTime:60_000},
  );
  const href = "/urunler?kategori="+vehicle.slug+(family?"&aile="+family:"");
  const items = [...(parts.data?.items ?? [])].sort((a,b)=>Number(!!b.imageKey)-Number(!!a.imageKey)).slice(0,3);
  return <div className="mt-6 border-t border-white/15 pt-4">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <span className="text-xs text-slate-300" aria-live="polite">
        {parts.data?.total===0 ? labels[8] : vehicle.name + (parts.data?"  ·  "+parts.data.total:"")}
      </span>
      <Link href={href} className="text-sm font-semibold text-cyan-200 hover:underline">{t("feat.cta")} ↗</Link>
    </div>
    <div className="mt-3 grid gap-2 md:grid-cols-3">
      {items.map(p=><Link key={p.id} href={"/urun/"+encodeURIComponent(p.stockCode??p.code)}
        className="flex min-w-0 items-center gap-3 rounded border border-white/15 bg-white/[0.04] p-2 text-start hover:border-cyan-300 focus-visible:outline-2">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-sm bg-white">
          <ProductVisual src={p.imageKey} alt="" category={p.category} code={p.stockCode??p.code} photoPendingLabel={t("cat.photoPending")}/>
        </div>
        <div className="min-w-0">
          <span dir="ltr" className="block truncate font-mono text-[11px] text-cyan-200">{p.nsn?"NSN "+p.nsn:p.stockCode??p.code}</span>
          <span className="line-clamp-2 text-sm leading-tight text-white">{pickLocalized(p,"name",locale)}</span>
        </div>
      </Link>)}
    </div>
  </div>;
}

export function VehicleExplorer({vehicle,hero=false,onClose,switchRef}:{vehicle:Vehicle;hero?:boolean;onClose?:()=>void;switchRef?:React.Ref<HTMLButtonElement>}) {
  const {t} = useI18n();
  const {labels,config} = useVehicleDisplay();
  const immersive = hero && config.renderer==="studio";
  const [family,setFamily] = useState<Family>();
  const Title = hero ? "h1" : "h2";
  return <section aria-label={vehicle.name+" · "+labels[0]} data-explorer={vehicle.id}
    className={immersive?"grid min-h-[calc(100svh-7rem)] content-center bg-[#0b192a] py-7 text-white":"bg-[#0b192a] py-6 text-white md:py-10"}>
    <div className="wrap">
      <div className="grid items-center gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-[0.14em] text-cyan-200">{labels[0]}</span>
            {onClose&&<button ref={switchRef} type="button" className="px-2 py-2 text-xs text-slate-200 hover:text-white hover:underline" onClick={onClose}>{hero?labels[5]:labels[7]} ×</button>}
          </div>
          <Title dir="ltr" className={immersive?"mt-3 font-display text-[clamp(2.8rem,6vw,6.75rem)] leading-[0.98] font-semibold tracking-tighter text-white":"mt-2 font-display text-4xl leading-none font-semibold tracking-tight text-white md:text-5xl xl:text-6xl"}>{vehicle.name}</Title>
          <p className="mt-3 text-sm text-slate-300">{labels[2]}</p>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t("cat.family")}>
            {([undefined,...families] as const).map((f,i)=><button type="button" key={f??"all"}
              aria-pressed={family===f} onClick={()=>setFamily(f)}
              className="rounded-sm border border-white/20 px-3 py-2 text-sm font-medium text-slate-100 hover:border-cyan-200 aria-pressed:border-cyan-200 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950">
              {f?<><span aria-hidden="true" className="me-2 font-mono text-xs opacity-75">0{i}</span>{t(("cat.cat."+f) as "cat.cat.structure")}</>:labels[4]}
            </button>)}
          </div>
          {hero && <Link className="mt-5 hidden text-sm text-white underline underline-offset-4 md:inline-block" href="/urunler">{t("hero.cta1")} →</Link>}
        </div>
        <Assembly vehicle={vehicle} highlight={family} choose={setFamily}/>
      </div>
      <Parts key={vehicle.id+(family??"")} vehicle={vehicle} family={family}/>
    </div>
  </section>;
}

export function CategoryExplorer({slug}:{slug:string|null}) {
  const {enabled} = useVehicleDisplay();
  const vehicle = enabled.find(v=>v.slug===slug);
  return vehicle?<VehicleExplorer key={vehicle.id} vehicle={vehicle}/>:null;
}
