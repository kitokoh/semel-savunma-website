import {useState} from "react";
import {trpc} from "@/_core/trpc";
import {useSupportCopy} from "./supportCopy";

type Line = {id:string; productCode:string; productId:string|null; quantity:number};
export function OrderSupport({order}:{order:{id:string;status:string;items:Line[]}}){
  const l=useSupportCopy();
  const history=trpc.support.mine.useQuery({orderId:order.id},{refetchInterval:30000});
  const [selected,select]=useState(order.items[0]?.id);
  const item=order.items.find(i=>i.id===selected)??order.items[0];
  if(!item)return null;
  return <section className="border border-hairline bg-white p-5 text-sm text-ink">
    <h3 className="mb-3 font-display text-lg font-semibold">{l.support}</h3>
    <select className="input" aria-label={l.support} value={item.id} onChange={e=>select(e.target.value)}>
      {order.items.map(i=><option key={i.id} value={i.id}>{i.productCode} × {i.quantity}</option>)}
    </select>
    <RequestForm key={item.id} item={item} shipped={["shipped","delivered"].includes(order.status)} />
    {history.error && <p role="alert">{history.error.message}</p>}
    {history.data?.filter(r=>r.itemId===item.id).map(r=><article key={r.id} className="mt-4 border-t border-hairline pt-3 [overflow-wrap:anywhere]">
      <strong>{l[r.kind]} {r.quantity && "× "+r.quantity} · {l[r.status]}</strong>
      <p className="whitespace-pre-wrap">{r.message}</p>
      {r.reply && <p className="mt-2 whitespace-pre-wrap border-s-2 border-brand ps-3"><b>{l.reply}</b><br/>{r.reply}</p>}
    </article>)}
  </section>
}
function RequestForm({item,shipped}:{item:Line;shipped:boolean}){
  const l=useSupportCopy();
  const [kind,setKind]=useState("private");
  const utils=trpc.useUtils();
  const submit=trpc.support.submit.useMutation({onSuccess:()=>{
    void utils.support.mine.invalidate();
    if(item.productId)void utils.products.reviews.invalidate({productId:item.productId});
    setKind("private");
  }});
  return <form onSubmit={e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const data=new FormData(form);
    const values={itemId:item.id,message:String(data.get("message")).trim()};
    if(!values.message || submit.isPending)return;
    submit.mutate(kind==="public"?{...values,kind,rating:Number(data.get("rating"))}:kind==="return"?{...values,kind,quantity:Number(data.get("quantity"))}:{...values,kind:"private"},{onSuccess:()=>form.reset()});
  }}>
    <fieldset disabled={submit.isPending} className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">{["private",...(shipped&&item.productId?["public"]:[]),...(shipped?["return"]:[])].map(k=>
        <button key={k} type="button" aria-pressed={kind===k} className={"btn btn--sm "+(kind===k?"btn--primary":"btn--ghost")} onClick={()=>{setKind(k);submit.reset()}}>{l[k]}</button>)}</div>
      {kind==="public" && <><p className="text-brand">{l.publicHint}</p><label>{l.rating}<select className="input" name="rating">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label></>}
      {kind==="return" && <label>{l.quantity}<input className="input" type="number" name="quantity" min={1} max={item.quantity} required defaultValue={1}/></label>}
      <label className="block">{kind==="return"?l.reason:l.message}<textarea key={kind} className="textarea mt-1 w-full" required name="message" maxLength={2000}/></label>
      <button className="btn btn--primary btn--sm">{l.send}</button>
      {submit.isSuccess && <span role="status" className="ms-3">{l.sent}</span>}
      {submit.error && <p role="alert">{submit.error.message}</p>}
    </fieldset>
  </form>
}
