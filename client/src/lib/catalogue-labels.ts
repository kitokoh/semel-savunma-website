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
export function code128Bars(value:string):string {
  const text=value.replace(/[^\x20-\x7e]/g,"");
  if(!text)return "";
  const codes=[104,...[...text].map(c=>c.charCodeAt(0)-32),106];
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

// Fixed geometry in millimetres. Only verified catalogue data can fill the text.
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
  const qr=o.qr?`<g transform="translate(600,196)"><rect width="84" height="84" fill="white" stroke="#142447" stroke-width="2"/><text x="42" y="48" font-size="14" text-anchor="middle">QR</text></g>`:"";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 700 300" preserveAspectRatio="none">
  <rect width="700" height="300" fill="white"/>
  <rect x="${9+margin*3}" y="${9+margin*3}" width="${682-margin*6}" height="${282-margin*6}" rx="12" fill="white" stroke="#142447" stroke-width="4"/>
  <image href="${xml(logo)}" x="40" y="24" width="143" height="86"/>
  <g font-family="Arial, sans-serif" fill="#142447" font-weight="700" text-anchor="middle">
  <text x="432" y="87" font-size="49"><tspan fill="#941a21">SEMEL</tspan> SAVUNMA</text>
  <rect x="16" y="127" width="668" height="157" rx="6"/>
  <g fill="white"><text x="350" y="${technical?174:185}" font-size="47" ${identity.length>20?'textLength="600" lengthAdjust="spacingAndGlyphs"':""}>${xml(identity)}</text>
  <path stroke="white" stroke-width="2" d="M16 ${technical?187:207} H684"/>
  <text x="${technical?180:350}" y="${technical?228:262}" font-size="${technical?35:45}">NCAGE TN127</text>
  ${technical?`<text x="508" y="228" font-size="28" textLength="290" lengthAdjust="spacingAndGlyphs">${xml(item.code)}</text>
  <text x="350" y="269" font-size="26" ${title.length>34?'textLength="618" lengthAdjust="spacingAndGlyphs"':""}>${xml(title)}</text>`:""}
  ${extras.length?`<text x="350" y="292" font-size="18" fill="#142447">${xml(extras.join(" · "))}</text>`:""}
  </g></g>
  ${barcode?`<g transform="translate(40,196) scale(0.55)">${barcode}</g>`:""}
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
