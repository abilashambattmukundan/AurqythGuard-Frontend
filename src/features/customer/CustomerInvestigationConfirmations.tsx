import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
type Row=Record<string,unknown>;
function rowsOf(data:unknown):Row[]{return data&&typeof data==="object"&&Array.isArray((data as {items?:unknown}).items)?(data as {items:Row[]}).items:[];}
function val(row:Row,key:string):string{const v=row[key];return v===undefined||v===null||v===""?"—":String(v);}
export default function CustomerInvestigationConfirmations(){
 const client=useQueryClient();const [responses,setResponses]=useState<Record<string,string>>({});
 const query=useQuery({queryKey:["customer-investigation-confirmations"],queryFn:async()=>rowsOf((await api.get("/customer/investigation-confirmations")).data)});
 const respond=useMutation({mutationFn:async({id,confirmed}:{id:string;confirmed:boolean})=>api.post(`/customer/investigation-confirmations/${encodeURIComponent(id)}/response`,{confirmed,response:(responses[id]??"").trim()||null}),onSuccess:async(_data,vars)=>{setResponses(v=>({...v,[vars.id]:""}));await client.invalidateQueries({queryKey:["customer-investigation-confirmations"]});}});
 if(query.isLoading)return <section className="customer-card"><p className="customer-loading">Checking investigation confirmations…</p></section>;
 if(query.isError)return <section className="customer-card"><p className="customer-action-error">Investigation confirmations could not be loaded.</p></section>;
 if(!(query.data?.length))return <section className="customer-card customer-investigation-confirmations"><div className="customer-kicker"><ShieldCheck size={13}/> CUSTOMER CONFIRMATION</div><h2>Investigation requests</h2><p>No current or previous investigation confirmation requests are available for this account.</p></section>;
 return <section className="customer-card customer-investigation-confirmations"><div className="customer-card-head"><div><div className="customer-kicker"><ShieldCheck size={13}/> CUSTOMER CONFIRMATION</div><h2>Investigation requests</h2><p>Respond only to requests addressed to your verified customer account.</p></div></div>
 {query.data.map(row=><article className="customer-location" key={val(row,"id")}><MessageSquare size={17}/><div><strong>{val(row,"question")}</strong><span>{val(row,"status")} · Requested {val(row,"createdAt")==="—"?"—":new Date(val(row,"createdAt")).toLocaleString()} · Due {new Date(val(row,"dueAt")).toLocaleString()}{val(row,"respondedAt")!=="—"?` · Responded ${new Date(val(row,"respondedAt")).toLocaleString()}`:""}</span>{val(row,"response")!=="—"&&<small>Your response: {val(row,"response")}</small>}{val(row,"cancelledAt")!=="—"&&<small>Cancelled {new Date(val(row,"cancelledAt")).toLocaleString()} · {val(row,"cancellationReason")}</small>}{val(row,"status")==="Pending"&&<form className="customer-contact-form" onSubmit={e=>{e.preventDefault();respond.mutate({id:val(row,"id"),confirmed:true});}}><label>Optional note<textarea maxLength={2000} value={responses[val(row,"id")]??""} onChange={e=>setResponses(v=>({...v,[val(row,"id")]:e.target.value}))}/></label><div><button type="button" className="customer-reject" disabled={respond.isPending} onClick={()=>respond.mutate({id:val(row,"id"),confirmed:false})}>Do not confirm</button><button type="submit" className="customer-confirm" disabled={respond.isPending}><CheckCircle2 size={13}/> Confirm</button></div></form>}</div></article>)}
 {respond.isError&&<p className="customer-action-error">Your confirmation could not be saved. Check the request deadline and retry.</p>}
 </section>;
}
