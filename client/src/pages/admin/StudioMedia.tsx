import { useEffect, useRef, useState } from "react";
import { Film, Video } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

const copy = {
  fr: ["Filmer", "Importer une vidéo", "Utiliser cette image", "La vidéo reste sur cet appareil. Mettez en pause sur la vue souhaitée.", "Vidéo illisible ou supérieure à 128 Mio.", "Conserver l’original", "Cadrage", "Luminosité", "Prévisualiser", "Annuler", "Impossible de lire cette image."],
  en: ["Record", "Import video", "Use this frame", "The video stays on this device. Pause on the desired frame.", "Cannot play this video or it exceeds 128 MiB.", "Keep original", "Crop", "Brightness", "Preview", "Cancel", "Could not read the image."],
  tr: ["Video çek", "Video yükle", "Bu kareyi kullan", "Video cihazda kalır. İstediğiniz karede duraklatın.", "Video oynatılamıyor veya 128 MiB üzerinde.", "Orijinali kaydet", "Kırpma", "Parlaklık", "Önizle", "İptal", "Görüntü okunamadı."],
  uk: ["Зняти відео", "Вибрати відео", "Використати кадр", "Відео залишається на пристрої. Зупиніть на потрібному кадрі.", "Відео не читається або перевищує 128 МіБ.", "Зберегти оригінал", "Обрізка", "Яскравість", "Переглянути", "Скасувати", "Не вдалося прочитати зображення."],
  ru: ["Снять видео", "Выбрать видео", "Выбрать кадр", "Видео остаётся на устройстве. Остановите на нужном кадре.", "Видео не читается или превышает 128 МиБ.", "Сохранить оригинал", "Обрезка", "Яркость", "Просмотр", "Отмена", "Не удалось прочитать изображение."],
  ar: ["تصوير فيديو", "اختيار فيديو", "استخدام هذه اللقطة", "يبقى الفيديو على جهازك. أوقفه عند اللقطة المطلوبة.", "تعذر قراءة الفيديو أو حجمه أكبر من 128 ميبيبايت.", "حفظ الأصل", "اقتصاص", "السطوع", "معاينة", "إلغاء", "تعذرت قراءة الصورة."],
} as const;

const button = "relative inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/25 px-3 py-2 text-sm hover:bg-white/10 focus-within:ring-2 disabled:opacity-50";
const videoTypes = ["video/mp4", "video/webm", "video/quicktime"];

export function frameArea(width: number, height: number, crop: number) {
  if (![width,height,crop].every(Number.isFinite) || width < 1 || height < 1 || crop < 0 || crop > 35) throw Error();
  // Crop each side equally. Use the same scaling on both axes, never upscale.
  const x = Math.floor(width * crop / 100), y = Math.floor(height * crop / 100);
  const w = width - 2*x, h = height - 2*y;
  const scale = Math.min(1, 2400 / Math.max(w,h));
  return { x, y, w, h, outW: Math.max(1, Math.round(w*scale)), outH: Math.max(1, Math.round(h*scale)) };
}

function frame(source: HTMLVideoElement | HTMLImageElement, crop = 0, light = 100) {
  const [width, height] = "videoWidth" in source
    ? [source.videoWidth,source.videoHeight] : [source.naturalWidth,source.naturalHeight];
  const a = frameArea(width,height,crop);
  const canvas = document.createElement("canvas");
  canvas.width = a.outW;
  canvas.height = a.outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.drawImage(source,a.x,a.y,a.w,a.h,0,0,a.outW,a.outH);
  if (light !== 100) {
    const pixels = ctx.getImageData(0,0,a.outW,a.outH);
    for (let i=0;i<pixels.data.length;i+=4) {
      for (let c=0;c<3;c++) pixels.data[i+c] *= light/100;
    }
    ctx.putImageData(pixels,0,0);
  }
  const data = canvas.toDataURL("image/webp",0.95);
  if (!/^data:image\/(webp|png);base64,/.test(data) || data.length > 11184860) throw Error();
  return data;
}

export function VideoFrame({ onSelect, onPicking }: {onSelect:(image:string)=>void; onPicking:()=>void}) {
  const m = copy[useI18n().locale];
  const [src,setSrc] = useState("");
  const [error,setError] = useState(false);
  const [ready,setReady] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => () => { if(src) URL.revokeObjectURL(src); },[src]);
  function load(file: File) {
    setError(false);
    setReady(false);
    if(!videoTypes.includes(file.type) || file.size <= 0 || file.size > 128*1024*1024) {
      setSrc(""); setError(true); return;
    }
    onPicking();
    setSrc(URL.createObjectURL(file));
  }
  function capture(){
    const v = ref.current;
    if(!v || !ready || v.seeking || v.readyState < 2) return;
    try {
      v.pause();
      onSelect(frame(v));
      setSrc(""); setError(false);
    } catch { setError(true); }
  }
  return <>
    {[true,false].map(camera => <label key={String(camera)} className={button}>
      {camera ? <Video size={17}/> : <Film size={17}/>} {m[camera?0:1]}
      <input className="absolute inset-0 w-full cursor-pointer opacity-0" type="file"
        accept={videoTypes.join(",")} capture={camera?"environment":undefined}
        onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file)load(file);}} />
    </label>)}
    {src && <div className="w-full space-y-2 rounded-lg border border-white/15 bg-black/20 p-3">
      <p className="text-xs text-sky-100">{m[3]}</p>
      <video key={src} ref={ref} aria-label={m[3]} src={src} controls playsInline muted preload="auto"
        className="mx-auto max-h-80 w-full" onLoadedData={()=>setReady(true)}
        onSeeking={()=>setReady(false)} onSeeked={()=>setReady(true)}
        onError={()=>{setReady(false);setError(true);}}/>
      <div className="flex gap-2">
        <button type="button" className={button+" bg-blue-600"} onClick={capture} disabled={!ready}>{m[2]}</button>
        <button type="button" className={button} onClick={()=>{setSrc("");setError(false);}}>{m[9]}</button>
      </div>
    </div>}
    {error && <p role="alert" className="w-full text-amber-200">{m[4]}</p>}
  </>;
}

export function DownloadOriginal({original}:{original:string}) {
  const m = copy[useI18n().locale];
  return <a href={original} download={"semel-original."+original.slice(11,original.indexOf(";"))} className={button}>↓ {m[5]}</a>;
}

export function FrameAdjustments({ original,onChange }: {original:string;onChange:(image:string)=>void}) {
  const m = copy[useI18n().locale];
  const [crop,setCrop] = useState(0), [light,setLight] = useState(100);
  const [error,setError] = useState(false);
  const source = useRef<HTMLImageElement>(null);
  const controls = [[m[6],crop,0,35,setCrop],[m[7],light,60,140,setLight]] as const;
  function preview() {
    if(!source.current) return;
    try { onChange(frame(source.current,crop,light));setError(false); } catch {setError(true);}
  }
  return <div className="flex flex-wrap items-end gap-3 rounded-lg bg-black/15 p-3">
    <img ref={source} hidden alt="" src={original} />
    <DownloadOriginal original={original}/>
    {controls.map(([name,value,min,max,change]) =>
      <label key={name} className="grid flex-1 gap-1 text-xs">{name} · {value} %
        <input dir="ltr" className="accent-sky-400" type="range" min={min} max={max} value={value}
          onChange={e=>{change(Number(e.target.value));onChange("");}}/>
      </label>)}
    <button type="button" className={button} onClick={preview}>{m[8]}</button>
    {error && <p role="alert" className="text-amber-200">{m[10]}</p>}
  </div>;
}
