import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
type Policy = { id:string; branchId?:string|null; employeeId?:string|null; mode:string; remoteDaysPerWeek:number; effectiveFrom:string; effectiveTo?:string|null; reason:string };
type Form = { branchId:string; employeeId:string; mode:"OnSite"|"Remote"|"Hybrid"; remoteDaysPerWeek:string; effectiveFrom:string; effectiveTo:string; reason:string };
const initial:Form={branchId:"",employeeId:"",mode:"OnSite",remoteDaysPerWeek:"0",effectiveFrom:"",effectiveTo:"",reason:""};
function rows(data:unknown):Policy[]{if(Array.isArray(data))return data as Policy[];if(data&&typeof data==="object"&&Array.isArray((data as {items?:unknown}).items))return (data as {items:Policy[]}).items;return []; }
export default function WorkModePolicyManagement(){
 const [form,setForm]=useState<Form>(initial); const client=useQueryClient();
 const query=useQuery({queryKey:["work-mode-policies"],queryFn:async()=>{const response=await api.get("/work-mode-policies");return rows(response.data);}});
 const mutation=useMutation({mutationFn:async()=>api.post("/work-mode-policies",{branchId:form.branchId||null,employeeId:form.employeeId||null,mode:form.mode,remoteDaysPerWeek:Number(form.remoteDaysPerWeek),effectiveFrom:form.effectiveFrom,effectiveTo:form.effectiveTo||null,reason:form.reason}),onSuccess:async()=>{setForm(initial);await client.invalidateQueries({queryKey:["work-mode-policies"]});}});
 const set=(key:keyof Form,value:string)=>setForm(current=>({...current,[key]:value}));
 const remoteDays=form.mode==="OnSite"?"0":form.mode==="Remote"?"7":form.remoteDaysPerWeek;
 const policies=query.data??[];
 return <div className="module-empty" style={{textAlign:"left"}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><ShieldCheck size={22}/><h2>Work-mode policies</h2><p>Set tenant-wide, branch-specific or employee-specific onsite, remote and hybrid work rules.</p></div><button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button></div>
  <form onSubmit={event=>{event.preventDefault();mutation.mutate();}}><div className="module-form-grid">
   <label>Scope branch ID (optional)<input value={form.branchId} onChange={event=>set("branchId",event.target.value)} placeholder="Blank applies tenant-wide"/></label>
   <label>Employee ID (optional)<input value={form.employeeId} onChange={event=>set("employeeId",event.target.value)} placeholder="Blank applies to branch or tenant"/></label>
   <label>Work mode<select value={form.mode} onChange={event=>{const mode=event.target.value as Form["mode"];setForm(current=>({...current,mode,remoteDaysPerWeek:mode==="OnSite"?"0":mode==="Remote"?"7":"3"}));}}><option value="OnSite">On-site</option><option value="Remote">Remote</option><option value="Hybrid">Hybrid</option></select></label>
   {form.mode==="Hybrid"?<label>Remote days per week<select value={remoteDays} onChange={event=>set("remoteDaysPerWeek",event.target.value)}>{[1,2,3,4,5,6].map(day=><option key={day} value={day}>{day}</option>)}</select></label>:<label>Remote days per week<input readOnly value={remoteDays}/></label>}
   <label>Effective from<input required type="date" value={form.effectiveFrom} onChange={event=>set("effectiveFrom",event.target.value)}/></label>
   <label>Effective to (optional)<input type="date" min={form.effectiveFrom||undefined} value={form.effectiveTo} onChange={event=>set("effectiveTo",event.target.value)}/></label>
   <label>Reason<input required maxLength={1000} value={form.reason} onChange={event=>set("reason",event.target.value)} placeholder="Policy rationale"/></label>
  </div>{mutation.isError&&<p className="module-form-error">Could not save the policy. Verify the scope IDs, permissions and effective dates.</p>}<button className="module-create" disabled={mutation.isPending}>{mutation.isPending?"Saving…":"Create work-mode policy"}</button></form>
  {query.isLoading?<div className="module-skeleton"><i/><i/></div>:query.isError?<div className="module-empty"><h2>Work-mode policies unavailable</h2><button className="module-refresh" onClick={()=>query.refetch()}>Retry</button></div>:policies.length===0?<div className="module-empty"><h2>No work-mode policies configured</h2></div>:<div className="schedule-list">{policies.map(policy=><article className="schedule-row" key={policy.id}><div className="schedule-icon"><ShieldCheck size={18}/></div><div className="schedule-main"><strong>{policy.mode} · {policy.remoteDaysPerWeek} remote days/week</strong><span>{policy.employeeId?"Employee "+policy.employeeId:policy.branchId?"Branch "+policy.branchId:"Tenant-wide"} · {policy.effectiveFrom}{policy.effectiveTo?" to "+policy.effectiveTo:" onward"}</span><small>{policy.reason}</small></div><span className="attendance-status complete">Policy</span></article>)}</div>}
 </div>;
}