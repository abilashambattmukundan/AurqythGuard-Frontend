import { useState } from "react";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, Download, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../../lib/api";

type AttendanceRow=Record<string,unknown>;
function listOf(data:unknown):AttendanceRow[]{if(Array.isArray(data))return data as AttendanceRow[];if(data&&typeof data==="object"){const v=data as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as AttendanceRow[];if(Array.isArray(v.data))return v.data as AttendanceRow[];}return [];}
function val(row:AttendanceRow,...keys:string[]){for(const k of keys){if(row[k]!==undefined&&row[k]!==null)return String(row[k]);}return "—";}
export default function AttendanceManagementPage(){
 const [tab,setTab]=useState<"records"|"corrections"|"exceptions">("records");
 const [reason,setReason]=useState<Record<string,string>>({});
 const client=useQueryClient();
 const endpoint=tab==="records"?"/attendance":tab==="corrections"?"/attendance/corrections":"/attendance/exceptions";
 const query=useQuery({queryKey:["attendance-management",tab],queryFn:async()=>{const r=await api.get(endpoint);return listOf(r.data);}});
 const decision=useMutation({mutationFn:async(input:{id:string;decision:"approve"|"reject";reason:string})=>api.post(`/attendance/corrections/${encodeURIComponent(input.id)}/${input.decision}`,{reason:input.reason}),onSuccess:()=>client.invalidateQueries({queryKey:["attendance-management"]})});
 const records=query.data??[];
 return <section className="module-workspace"><div className="module-heading"><div><div className="module-kicker"><Clock3 size={13}/> TIME & ATTENDANCE CONTROL</div><h1>Attendance management<span>.</span></h1><p>Review employee attendance, correction requests and schedule exceptions with an auditable approval trail.</p></div><button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button></div>
  <div className="attendance-tabs">{(["records","corrections","exceptions"] as const).map(t=><button key={t} className={tab===t?"selected":""} onClick={()=>setTab(t)}>{t==="records"?"Attendance records":t==="corrections"?"Correction requests":"Exceptions"}</button>)}</div>
  <div className="device-security-note"><ShieldCheck size={15}/><span>Approval decisions are recorded. Managers cannot approve changes outside their tenant, branch or assigned review scope.</span></div>
  {query.isLoading?<div className="module-skeleton">{[1,2,3].map(n=><i key={n}/>)}</div>:query.isError?<div className="module-empty"><h2>Attendance data unavailable</h2><p>Check the attendance API and your access permissions.</p><button className="module-refresh" onClick={()=>query.refetch()}>Retry</button></div>:records.length===0?<div className="module-empty"><Clock3 size={22}/><h2>No {tab==="records"?"attendance records":tab==="corrections"?"correction requests":"exceptions"} to display</h2><p>Records from the attendance service will appear here.</p></div>:<div className="attendance-list">{records.map((row,index)=>{const id=String(row.id??row.requestId??index);const pending=/pending|submitted|review/i.test(val(row,"status","approvalStatus"));return <article className="attendance-row" key={id}><div className="attendance-avatar">{val(row,"employeeName","employee").split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div><div className="attendance-main"><strong>{val(row,"employeeName","employee")}</strong><span>{tab==="records"?val(row,"attendanceDate","date"):tab==="corrections"?val(row,"requestedChange","correctionType"):val(row,"exceptionType","reason")}</span><small>{val(row,"branchName","branch")} · {val(row,"checkInAt","submittedAt","createdAt")}</small></div><span className={`attendance-status ${pending?"pending":"complete"}`}>{val(row,"status","approvalStatus")}</span>
    {tab==="corrections"&&pending&&<div className="attendance-review"><input value={reason[id]??""} onChange={e=>setReason(v=>({...v,[id]:e.target.value}))} placeholder="Decision reason required"/><button disabled={!reason[id]?.trim()||decision.isPending} onClick={()=>decision.mutate({id,decision:"approve",reason:reason[id]})}><CheckCircle2 size={13}/> Approve</button><button className="attendance-reject" disabled={!reason[id]?.trim()||decision.isPending} onClick={()=>decision.mutate({id,decision:"reject",reason:reason[id]})}><XCircle size={13}/> Reject</button></div>}
  </article>;})}</div>}
  {decision.isError&&<div className="customer-action-error">The attendance decision could not be saved.</div>}{decision.isSuccess&&<div className="customer-action-success">The review decision was recorded.</div>}
 </section>;
}
