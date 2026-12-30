import { encode } from "uqr";
export const layouts = {
  semel: {width:70,height:30},
  compact: {width:45,height:20},
  technical: {width:90,height:40},
};
export type LabelLayout=keyof typeof layouts;
/** Champs optionnels : jamais inventés, affichés seulement s'ils sont fournis. */
export type LabelOptional={lot?:string;serial?:string;location?:string;barcode?:string;qr?:string};
export type LabelData={nsn:string;code:string;title:string;template:LabelLayout;optional?:LabelOptional;marginMm?:number;sizeMm?:{width:number;height:number}};
/** Dimensions effectives : taille personnalisée bornée (20–300 mm) sinon gabarit du modèle. */
export function resolveSize(item:LabelData):{width:number;height:number}{
  const preset=layouts[item.template];
  const s=item.sizeMm;
  if(!s||!Number.isFinite(s.width)||!Number.isFinite(s.height))return preset;
  return {width:Math.min(300,Math.max(20,Math.round(s.width))),height:Math.min(300,Math.max(20,Math.round(s.height)))};
}
const xml=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");

// Code 128B minimal (jeu ASCII imprimable). Retourne des barres en unités de module.
const C128=["212222","222122","222221","121223","121322","131222","122213","122312","132212","221213","221312","231212","112232","122132","122231","113222","123122","123221","223211","221132","221231","213212","223112","312131","311222","321122","321221","312212","322112","322211","212123","212321","232121","111323","131123","131321","112313","132113","132311","211313","231113","231311","112133","112331","132131","113123","113321","133121","313121","211331","231131","213113","213311","213131","311123","311321","331121","312113","312311","332111","314111","221411","431111","111224","111422","121124","121421","141122","141221","112214","112412","122114","122411","142112","142211","241211","221114","413111","241112","134111","111242","121142","121241","114212","124112","124211","411212","421112","421211","212141","214121","412121","111143","111341","131141","114113","114311","411113","411311","113141","114131","311141","411131","211412","211214","211232","2331112"];
/** Caractères encodables en Code 128B : ASCII imprimable 32–126. */
export const barcodeText=(value:string)=>/^[\x20-\x7e]+$/.test(value) ? value : "";
/** Largeur du code 128B en modules (barres, espaces et arrêt compris). */
export const code128Modules=(value:string)=>{const text=barcodeText(value);return text?35+11*text.length:0;};
export function code128Bars(value:string):string {
  const text=barcodeText(value);
  if(!text)return "";
  const values=[...text].map(c=>c.charCodeAt(0)-32);
  const checksum=values.reduce((total,value,i)=>total+(i+1)*value,104)%103;
  const codes=[104,...values,checksum,106];
  let x=0;const bars:string[]=[];
  for(const code of codes){
    const pattern=C128[code];
    for(let i=0;i<pattern.length;i++){
      const w=Number(pattern[i]);
      if(i%2===0)bars.push(`<rect x="${x}" y="0" width="${w}" height="40"/>`);
      x+=w;
    }
  }
  return `<g fill="#142447" transform="translate(0,0)">${bars.join("")}</g>`;
}

// Les distances minimales sont vérifiées en millimètres, y compris sur une taille personnalisée.
function codeLayout(item:LabelData) {
  const {width,height}=resolveSize(item);
  const px=width/700, py=height/300;
  const offset=Math.max(16,13+Math.max(0,Math.min(item.marginMm??0,Math.min(width,height)/4))*3);
  const value=item.optional?.barcode??"";
  const modules=code128Modules(value);
  // Zone blanche de dix modules de part et d'autre du Code 128.
  const moduleMm=Math.min(0.42, (700-2*offset)*px/(modules+20));
  const payload=item.optional?.qr;
  const matrix=payload && payload.length<=300 ? encode(payload,{ecc:"M",border:4}) : null;
  // La matrice reste carrée physiquement, même si le SVG est étiré.
  const sideMm=Math.max(0,Math.min((126-offset)*py,134*px));
  const invalid = Boolean(value && (!modules || moduleMm<0.2 || 56*py<3.6))
    || Boolean(payload && (!matrix || sideMm/matrix.size<0.24))
    || Boolean((value || payload) && offset>28);
  return {invalid, moduleMm, modules, matrix, sideMm, px, py};
}

export function labelCodesFit(item:LabelData){ return !codeLayout(item).invalid; }

function qrGraphic(layout:ReturnType<typeof codeLayout>,right:number,top:number) {
  const {matrix,sideMm,px,py}=layout;
  if(!matrix || layout.invalid)return "";
  const w=sideMm/px, h=sideMm/py;
  const commands:string[]=[];
  matrix.data.forEach((line,y)=>line.forEach((dark,x)=>{
    if(dark)commands.push(`M${x} ${y}h1v1h-1z`);
  }));
  return `<g aria-label="QR" data-modules="${matrix.size}" transform="translate(${right-w},${top}) scale(${w/matrix.size},${h/matrix.size})"><rect width="${matrix.size}" height="${matrix.size}" fill="white"/><path fill="black" shape-rendering="crispEdges" d="${commands.join("")}"/></g>`;
}

// Géométrie en unités du viewBox (700×300), converties en mm par le viewBox.
// Zone utile de l'étiquette : cadre 9..691 × 9..291 (marge comprise), bordure 4.
const FULL={left:16,right:684,top:16,bottom:284};
// Largeur approximative en caractères gras : glyphes de 0,62 em, majuscules larges
// et ponctuation comprises. Sert uniquement à décider d'une réduction (textLength).
const widthEm=(s:string)=>[...s].reduce((w,c)=>w+(c==="·"?0.55:/[A-Z0-9]/.test(c)?0.68:0.60),0);
// Bandeau blanc de secours sous le code-barres et les champs : les glyphes plus
// hauts que prévu (accents, lettres turques) restent lisibles au lieu de tomber
// sur les barres ou hors de l'étiquette.
export function labelSvg(item:LabelData, logo:string) {
  if(item.nsn&&!/^\d{4}-\d{2}-\d{3}-\d{4}$/.test(item.nsn))throw new Error("NSN");
  const {width,height}=resolveSize(item);
  const margin=Math.max(0,Math.min(item.marginMm??0,Math.min(width,height)/4));
  const identity=item.nsn?"NSN "+item.nsn:item.code;
  const technical=item.template==="technical";
  const title=item.title.slice(0,48);
  const o=item.optional??{};
  const extras=[
    o.lot?`LOT ${o.lot}`:"",o.serial?`S/N ${o.serial}`:"",o.location?`LOC ${o.location}`:""
  ].filter(Boolean);
  const barcode=o.barcode?code128Bars(o.barcode):"";
  const layout=codeLayout(item);
  const inset=9+margin*3;
  const usable={left:Math.max(FULL.left,inset+4),right:Math.min(FULL.right,700-inset-4),top:Math.max(FULL.top,inset+4),bottom:Math.min(FULL.bottom,300-inset-4)};
  // Bandeau bas : les champs optionnels occupent la dernière ligne ; le code-barres
  // est posé au-dessus, sur le bandeau blanc. Le bandeau est dessiné AVANT les
  // textes : il ne masque donc ni NCAGE ni les champs optionnels. La zone foncée
  // s'arrête au-dessus du bandeau pour que chaque texte garde un fond contrasté.
  const extrasH=extras.length?22:0;
  const extrasY=usable.bottom-extrasH;
  const qr=qrGraphic(layout,usable.right,usable.top);
  const barH=o.barcode?56:0;
  const barY=extrasY-barH;
  const scale=layout.moduleMm/layout.px;
  const left=(700-layout.modules*scale)/2;
  const bar=barcode&&!layout.invalid?`<g transform="translate(${left},${barY}) scale(${scale},1.4)">${barcode}</g>`:"";
  const reserveRight=usable.right;
  const bandHeight=barH+extrasH;
  const band=`<rect x="${usable.left}" y="${barY}" width="${Math.max(0,reserveRight-usable.left)}" height="${bandHeight}" fill="white"/>`;
  // Zone foncée : de y=127 jusqu'au bandeau blanc, sans recouvrement.
  const panelBottom=Math.max(160,barY-4);
  const room=panelBottom-127;
  const identitySize=Math.min(47,room*(technical?0.38:0.48));
  const identityY=127+room*(technical?0.41:0.5);
  const ruleY=identityY+room*0.075;
  const ncageY=127+room*(technical?0.70:0.89);
  const titleY=127+room*0.95;
  // Textes : l'identité et le titre se réduisent si leur largeur estimée dépasse la zone.
  const identityMax=usable.right-usable.left-12;
  const identityFit=widthEm(identity)*identitySize>identityMax?identityMax:0;
  const titleMax=reserveRight-usable.left-12;
  const titleFit=widthEm(title)*26>titleMax?titleMax:0;
  const extrasText=extras.join(" · ");
  const extrasFit=widthEm(extrasText)*18>reserveRight-usable.left-12?reserveRight-usable.left-12:0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 700 300" preserveAspectRatio="none">
  <rect width="700" height="300" fill="white"/>
  <rect x="${9+margin*3}" y="${9+margin*3}" width="${682-margin*6}" height="${282-margin*6}" rx="12" fill="white" stroke="#142447" stroke-width="4"/>
  <image href="${xml(logo)}" x="40" y="24" width="143" height="86"/>
  <g font-family="Arial, sans-serif" fill="#142447" font-weight="700" text-anchor="middle">
  <text x="${qr?349:432}" y="87" font-size="${qr?39:49}" textLength="${qr?330:458}" lengthAdjust="spacingAndGlyphs"><tspan fill="#941a21">SEMEL</tspan> SAVUNMA</text>
  <rect x="${usable.left}" y="127" width="${usable.right-usable.left}" height="${panelBottom-127}" rx="6"/>
  ${band}
  <g fill="white"><text x="350" y="${identityY}" font-size="${identitySize}" ${identityFit?`textLength="${identityFit}" lengthAdjust="spacingAndGlyphs"`:""}>${xml(identity)}</text>
  <path stroke="white" stroke-width="2" d="M${usable.left} ${ruleY} H${usable.right}"/>
  <text x="${technical?180:350}" y="${ncageY}" font-size="${Math.min(technical?26:38,room*(technical?0.19:0.29))}">NCAGE TN127</text>
  ${technical?`<text x="508" y="${ncageY}" font-size="${Math.min(22,room*0.19)}" textLength="290" lengthAdjust="spacingAndGlyphs">${xml(item.code)}</text>
  ${title?`<text x="350" y="${titleY}" font-size="${Math.min(26,room*0.19)}" ${titleFit?`textLength="${titleFit}" lengthAdjust="spacingAndGlyphs"`:""}>${xml(title)}</text>`:""}`:""}
  ${extras.length?`<text x="${(usable.left+reserveRight)/2}" y="${usable.bottom-3}" font-size="18" fill="#142447" ${extrasFit?`textLength="${extrasFit}" lengthAdjust="spacingAndGlyphs"`:""}>${xml(extrasText)}</text>`:""}
  </g></g>
  ${bar}
  ${qr}
  </svg>`;
}
/**
 * Document imprimé : une seule étiquette, à la taille exacte du modèle, sans
 * marge ni en-tête/pied de page. Le titre du document reprend le NSN vérifié
 * (ou le code) et le modèle, pour retrouver la bonne étiquette dans la file
 * d'impression.
 */
export function printPage(svg:string,item:LabelData,width:number,height:number){
  const title=`SEMEL ${item.nsn||item.code} · ${item.template}`;
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${xml(title)}</title>
    <style>@page{size:${width}mm ${height}mm;margin:0}html,body{margin:0;padding:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}svg{display:block}</style><body>${svg}</body></html>`;
}

export async function outputLabel(item:LabelData,print:boolean){
  if(!labelCodesFit(item))throw new Error("LABEL_CODE_SIZE");
  const response=await fetch("/images/logo-semel-mark.png");
  if(!response.ok)throw new Error("logo");
  const blob=await response.blob();
  const logo=await new Promise<string>((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(blob);
  });
  const svg=labelSvg(item,logo);
  if(!print){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
    a.download="SEMEL-"+(item.nsn||item.code.replace(/[^A-Za-z0-9-]/g,"_"))+"-"+item.template+".svg";
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    return;
  }
  const frame=document.createElement("iframe");
  frame.style.cssText="position:fixed;left:-10000px;top:0;border:0";
  const {width,height}=resolveSize(item);
  const page=printPage(svg,item,width,height);
  frame.onload=async()=>{
    const doc=frame.contentDocument;
    if(!doc||!frame.contentWindow)return;
    await doc.fonts.ready;
    frame.contentWindow.onafterprint=()=>frame.remove();
    frame.contentWindow.print();
  };
  frame.srcdoc=page;
  document.body.appendChild(frame);
  setTimeout(()=>frame.remove(),120000);
}
