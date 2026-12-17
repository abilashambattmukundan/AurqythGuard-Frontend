import { useState } from "react";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, FileSearch, MessageSquare, RefreshCw, ShieldCheck, UserRound, XCircle } from "lucide-react";
import { api } from "../../lib/api";

type Row=Record<string,unknown>;
function listOf(data:unknown):Row[]{if(Array.isArray(data))return data as Row[];if(data&&typeof data==="object"){const v=data as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as Row[];if(Array.isArray(v.data))return v.data as Row[];}return [];}
function val(row:Row,...keys:string[]){for(const k of keys){if(row[k]!==undefined&&row[k]!==null)return String(row[k]);}return "—";}
export default function InvestigationCentrePage(){
 const [selected,setSelected]=useState<string|null>(null);
 const [note,setNote]=useState("");
 const [decisionReason,setDecisionReason]=useState("");
 const [appealReason,setAppealReason]=useState("");
 const [notice,setNotice]=useState("");
 const client=useQueryClient();
 const queue=useQuery({queryKey:["investigation-cases"],queryFn:async()=>{const r=await api.get("/investigations");return listOf(r.data);}});
 const detail=useQuery({queryKey:["investigation-case",selected],queryFn:async()=>{const r=await api.get(`/investigations/${encodeURIComponent(selected!)}`);return r.data as Row;},enabled:Boolean(selected)});
 const mutation=useMutation({mutationFn:async(input:{action:string;body?:Row})=>api.post(`/investigations/${encodeURIComponent(selected!)}/${input.action}`,input.body??{}),onSuccess:async()=>{setNotice("Investigation action recorded in the audit trail.");setNote("");setDecisionReason("");setAppealReason("");await Promise.all([client.invalidateQueries({queryKey:["investigation-cases"]}),client.invalidateQueries({queryKey:["investigation-case",selected]})]);}});
 const cases=queue.data??[];
 const data=(detail.data??{}) as Row;
 const evidence=listOf(data.evidence);
 const timeline=listOf(data.timeline);
 const appeals=listOf(data.appeals);
 if(selected)return <section className="module-workspace"><button className="investigation-back" onClick={()=>{setSelected(null);setNotice("");}}><ArrowLeft size={14}/> Back to case queue</button>
  {detail.isLoading?<div className="module-skeleton"><i/><i/><i/></div>:detail.isError?<div className="module-empty"><h2>Case details unavailable</h2><button className="module-refresh" onClick={()=>detail.refetch()}>Retry</button></div>:<>
   <div className="investigation-detail-head"><div><div className="module-kicker"><ShieldCheck size={13}/> HUMAN REVIEW REQUIRED</div><h1>{val(data,"caseNumber","reference","id")}<span>.</span></h1><p>{val(data,"summary","description")}</p></div><span className={`investigation-risk ${/high|critical/i.test(val(data,"riskLevel","severity"))?"risk-high":"risk-normal"}`}>{val(data,"riskLevel","severity")}</span></div>
   <div className="investigation-detail-grid"><div className="investigation-panel"><h2><FileSearch size={15}/> Supporting evidence</h2>{evidence.length?evidence.map((item,index)=><div className="investigation-evidence" key={String(item.id??index)}><strong>{val(item,"type","evidenceType","title")}</strong><span>{val(item,"description","summary")}</span><small>{val(item,"capturedAt","createdAt")} · {val(item,"integrityStatus","source")}</small></div>):<p className="platform-loading">No evidence attached to this case.</p>}
    <h2><MessageSquare size={15}/> Event timeline</h2>{timeline.length?timeline.map((event,index)=><div className="investigation-timeline" key={String(event.id??index)}><i/><div><strong>{val(event,"event","title")}</strong><span>{val(event,"description","detail")}</span><small>{val(event,"occurredAt","createdAt")}</small></div></div>):<p className="platform-loading">No timeline events returned.</p>}
   </div><aside className="investigation-panel"><h2><UserRound size={15}/> Case subject</h2><div className="investigation-subject"><strong>{val(data,"employeeName","subjectName")}</strong><span>{val(data,"employeeId","subjectId")} · {val(data,"branchName","branch")}</span></div>
    <div className="investigation-action-list"><button onClick={()=>mutation.mutate({action:"explanations/request"})}>Request employee explanation</button><button onClick={()=>mutation.mutate({action:"customer-confirmation/request"})}>Request customer confirmation</button><button onClick={()=>mutation.mutate({action:"escalate"})}>Escalate case</button></div>
    <form className="investigation-note-form" onSubmit={e=>{e.preventDefault();mutation.mutate({action:"notes",body:{note}});}}><label>Add investigation note<textarea required value={note} onChange={e=>setNote(e.target.value)} placeholder="Record evidence-based observations…"/></label><button className="module-create" disabled={mutation.isPending||!note.trim()}>Save note</button></form>
    <form className="investigation-decision-form" onSubmit={e=>{e.preventDefault();mutation.mutate({action:"decision",body:{decision:"approve-finding",reason:decisionReason}});}}><label>Approve finding · rationale<textarea required value={decisionReason} onChange={e=>setDecisionReason(e.target.value)} placeholder="Document the evidence and reasoning…"/></label><button className="investigation-approve" disabled={mutation.isPending||!decisionReason.trim()}><CheckCircle2 size={13}/> Record finding</button></form>
    <button className="investigation-reject" onClick={()=>{if(decisionReason.trim())mutation.mutate({action:"decision",body:{decision:"reject-finding",reason:decisionReason}});else setNotice("Enter a documented rationale before rejecting a finding.");}}><XCircle size={13}/> Reject finding using rationale above</button>
    <form className="investigation-decision-form" onSubmit={e=>{e.preventDefault();mutation.mutate({action:"appeals/review",body:{decision:"reviewed",reason:appealReason}});}}><label>Appeal review notes<textarea value={appealReason} onChange={e=>setAppealReason(e.target.value)} placeholder="Record the appeal review outcome…"/></label><button className="module-refresh" disabled={mutation.isPending||!appealReason.trim()}>Record appeal review</button></form>
    {appeals.length>0&&<div className="investigation-appeals"><strong>Appeal history</strong>{appeals.map((a,index)=><p key={String(a.id??index)}>{val(a,"status","decision")} · {val(a,"createdAt","submittedAt")}</p>)}</div>}
   </aside></div>
   {notice&&<div className="customer-action-success">{notice}</div>}{mutation.isError&&<div className="customer-action-error">The action could not be completed. Verify your permissions and try again.</div>}
   <div className="investigation-human-review"><AlertTriangle size={15}/> Risk signals support review; they are not disciplinary findings. Final decisions require authorized human review and an auditable rationale.</div>
  </>}
 </section>;
 return <section className="module-workspace"><div className="module-heading"><div><div className="module-kicker"><ShieldCheck size={13}/> FRAUD CASE MANAGEMENT</div><h1>Investigation centre<span>.</span></h1><p>Review explainable risk signals, evidence, employee responses, customer confirmation, decisions and appeals.</p></div><button className="module-refresh" onClick={()=>queue.refetch()} disabled={queue.isFetching}><RefreshCw size={14}/> Refresh</button></div>
  {queue.isLoading?<div className="module-skeleton">{[1,2,3].map(n=><i key={n}/>)}</div>:queue.isError?<div className="module-empty"><h2>Investigation queue unavailable</h2><p>Check the investigation service and your review permissions.</p><button className="module-refresh" onClick={()=>queue.refetch()}>Retry</button></div>:cases.length===0?<div className="module-empty"><ShieldCheck size={22}/><h2>No investigation cases</h2><p>Cases requiring authorized review will appear here.</p></div>:<div className="investigation-queue">{cases.map((item,index)=><button className="investigation-case-row" key={String(item.id??index)} onClick={()=>{setSelected(String(item.id??item.caseId));setNotice("");}}><div className="investigation-case-icon"><AlertTriangle size={17}/></div><div><strong>{val(item,"caseNumber","reference","id")}</strong><span>{val(item,"summary","description")}</span><small>{val(item,"employeeName","subjectName")} · {val(item,"createdAt","detectedAt")}</small></div><span className={`investigation-risk ${/high|critical/i.test(val(item,"riskLevel","severity"))?"risk-high":"risk-normal"}`}>{val(item,"riskLevel","severity")}</span></button>)}</div>}
 </section>;
}
