import {useEffect,useState} from "react";
import {trpc} from "@/_core/trpc";
const types=["image/jpeg","image/png","image/webp","video/mp4"];
export function GalleryFiles({files,change}:{files:File[],change:(v:File[])=>void}){
  const [urls,setUrls]=useState<string[]>([]);
  useEffect(()=>{
    const next=files.map(f=>URL.createObjectURL(f));
    setUrls(next);
    return ()=>next.forEach(url=>URL.revokeObjectURL(url));
  },[files]);
  return <div className="mt-4 text-sm text-paper">
    <label>JPEG · PNG · WebP · MP4 (≤ 8 MiB × 8)
      <input className="block my-2" type="file" multiple accept={types.join(",")} onChange={e=>{
        const input=e.currentTarget, next=Array.from(input.files??[]);
        if(next.length>8 || next.some(f=>!types.includes(f.type)||!f.size||f.size>8388608)){
          input.value=""; change([]); input.setCustomValidity("JPEG / PNG / WebP / MP4 · 1 B – 8 MiB · ≤ 8");input.reportValidity();
        }else{input.setCustomValidity("");change(next)}
      }}/>
    </label>
    <div className="flex flex-wrap gap-2">{urls.map((src,i)=>files[i]?.type==="video/mp4"?
      <video key={src} controls className="w-44" src={src}/>:<img key={src} alt={files[i]?.name} className="w-32 object-contain" src={src}/>)}</div>
  </div>
}
export function useGalleryUpload(){
  const upload=trpc.cms.uploadMedia.useMutation();
  const utils=trpc.useUtils();
  return async (files:File[],code:string,done:()=>void)=>{
    for(const file of files){
      const dataBase64=await new Promise<string>((resolve,reject)=>{
        const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(file);
      });
      await upload.mutateAsync({filename:file.name,contentType:file.type,dataBase64,folder:"produit-"+code});
      done();
    }
    await utils.cms.publicMedia.invalidate();
  }
}
