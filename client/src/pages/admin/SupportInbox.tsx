import {useState} from "react";
import {trpc} from "@/_core/trpc";
import {useSupportCopy} from "../client/supportCopy";

export function SupportInbox({openOrder}:{openOrder:(id:string)=>void}){
  const l=useSupportCopy();
  const [page,setPage]=useState(0);
  const inbox=trpc.support.inbox.useQuery({page},{refetchInterval:30000});
  const respond=trpc.support.respond.useMutation({onSuccess:()=>void inbox.refetch()});
  return <details className="mb-5 border border-paper/20 p-4 text-sm text-paper">
    <summary className="cursor-pointer font-semibold">{l.support} · {inbox.data?.[0]?.unread??0} {l.new}</summary>
    {inbox.error&&<p role="alert">{inbox.error.message}</p>}
    {inbox.data?.map(({ticket:r,email,reference,orderId,code})=><article key={r.id} className="mt-4 space-y-2 border-t border-paper/20 pt-4 [overflow-wrap:anywhere]">
      <button className="underline" onClick={()=>openOrder(orderId)}>{reference}</button> · {code} {r.quantity && "× "+r.quantity} · {email}
      <p className="font-semibold">{l[r.kind]} · {l[r.status]}</p>
      <p className="whitespace-pre-wrap">{r.message}</p>
      {r.reply&&<p className="whitespace-pre-wrap border-s-2 border-brand ps-3">{l.reply} · {r.reply}</p>}
      {["new","processing"].includes(r.status)&&<form key={r.updatedAt.toString()} className="flex flex-wrap items-center gap-2" onSubmit={e=>{
        e.preventDefault();
        const data=new FormData(e.currentTarget);
        respond.mutate({id:r.id,reply:String(data.get("reply")),status:data.get("status") as "processing"|"approved"|"declined"|"closed"});
      }}>
        <textarea className="textarea w-full bg-white text-ink" aria-label={l.reply} name="reply" placeholder={l.reply} required maxLength={2000} defaultValue={r.reply??""}/>
        <select className="input max-w-xs bg-white text-ink" aria-label={l.support} name="status">
          {(r.kind==="return"?["processing","approved","declined"]:["processing","closed"]).map(k=><option key={k} value={k}>{l[k]}</option>)}
        </select>
        <button className="btn btn--primary btn--sm" disabled={respond.isPending}>{l.send}</button>
        {respond.error&&respond.variables?.id===r.id&&<p role="alert">{respond.error.message}</p>}
      </form>}
    </article>)}
    <div className="mt-3 flex gap-4">
      {page>0&&<button onClick={()=>setPage(page-1)}>{l.previous}</button>}
      {(inbox.data?.[0]?.total??0)>(page+1)*20&&<button onClick={()=>setPage(page+1)}>{l.next}</button>}
    </div>
  </details>
}
