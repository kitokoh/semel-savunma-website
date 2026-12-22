export const layouts = {
  semel: {width:70,height:30},
  compact: {width:45,height:20},
  technical: {width:90,height:40},
};
export type LabelLayout=keyof typeof layouts;
export type LabelData={nsn:string;code:string;title:string;template:LabelLayout};
const xml=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");

// Fixed geometry in millimetres. Only verified catalogue data can fill the text.
export function labelSvg(item:LabelData, logo:string) {
  if(item.nsn&&!/^\d{4}-\d{2}-\d{3}-\d{4}$/.test(item.nsn))throw new Error("NSN");
  const {width,height}=layouts[item.template];
  const identity=item.nsn?"NSN "+item.nsn:item.code;
  const technical=item.template==="technical";
  const title=item.title.slice(0,48);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 700 300" preserveAspectRatio="none">
  <rect width="700" height="300" fill="white"/>
  <rect x="9" y="9" width="682" height="282" rx="12" fill="white" stroke="#142447" stroke-width="4"/>
  <image href="${xml(logo)}" x="40" y="24" width="143" height="86"/>
  <g font-family="Arial, sans-serif" fill="#142447" font-weight="700" text-anchor="middle">
  <text x="432" y="87" font-size="49"><tspan fill="#941a21">SEMEL</tspan> SAVUNMA</text>
  <rect x="16" y="127" width="668" height="157" rx="6"/>
  <g fill="white"><text x="350" y="${technical?174:185}" font-size="47" ${identity.length>20?'textLength="600" lengthAdjust="spacingAndGlyphs"':""}>${xml(identity)}</text>
  <path stroke="white" stroke-width="2" d="M16 ${technical?187:207} H684"/>
  <text x="${technical?180:350}" y="${technical?228:262}" font-size="${technical?35:45}">NCAGE TN127</text>
  ${technical?`<text x="508" y="228" font-size="28" textLength="290" lengthAdjust="spacingAndGlyphs">${xml(item.code)}</text>
  <text x="350" y="269" font-size="26" ${title.length>34?'textLength="618" lengthAdjust="spacingAndGlyphs"':""}>${xml(title)}</text>`:""}
  </g></g></svg>`;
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
  const {width,height}=layouts[item.template];
  frame.onload=async()=>{
    const doc=frame.contentDocument;
    if(!doc||!frame.contentWindow)return;
    await doc.fonts.ready;
    frame.contentWindow.onafterprint=()=>frame.remove();
    frame.contentWindow.print();
  };
  frame.srcdoc=`<!doctype html><html><meta charset="utf-8"><title>SEMEL ${item.nsn}</title>
    <style>@page{size:${width}mm ${height}mm;margin:0}body{margin:0;print-color-adjust:exact}svg{display:block}</style><body>${svg}</body></html>`;
  document.body.appendChild(frame);
  setTimeout(()=>frame.remove(),120000);
}
