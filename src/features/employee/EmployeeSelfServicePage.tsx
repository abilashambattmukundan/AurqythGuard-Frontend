import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useMutation,useQuery,useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Clock3, FileSignature, MapPin, ShieldCheck, Wallet, Ticket, Navigation, Download } from "lucide-react";
import { api } from "../../lib/api";
import InvestigationEmployeeRequests from "./InvestigationEmployeeRequests";
import { validateSupportTicketDraft, validateSupportComment } from "../support/supportPolicy";
type Tab="attendance"|"requests"|"payslips"|"documents"|"tickets";
type Row=Record<string,unknown>;
function rowsOf(data:unknown):Row[]{if(Array.isArray(data))return data as Row[];if(data&&typeof data==="object"){const d=data as {items?:unknown;data?:unknown};if(Array.isArray(d.items))return d.items as Row[];if(Array.isArray(d.data))return d.data as Row[];}return [];}
function val(row:Row,...keys:string[]){for(const k of keys)if(row[k]!==undefined&&row[k]!==null&&row[k]!=="")return String(row[k]);return "—";}
export default function EmployeeSelfServicePage({initialTab="attendance",initialRequestType="leave"}:{initialTab?:Tab;initialRequestType?:string}){
 const [tab,setTab]=useState<Tab>(initialTab);const [requestType,setRequestType]=useState(initialRequestType);const [request,setRequest]=useState({fromDate:"",toDate:"",reason:"",amount:""});const [geoError,setGeoError]=useState("");const [ticketForm,setTicketForm]=useState({subject:"",category:"access",priority:"normal",description:""});const [selectedTicketId,setSelectedTicketId]=useState<string|null>(null);const [ticketComment,setTicketComment]=useState("");const [signatoryName,setSignatoryName]=useState("");const [acknowledgementText,setAcknowledgementText]=useState("I acknowledge that I have read and received this document.");const client=useQueryClient();
 useEffect(()=>{setTab(initialTab);setRequestType(initialRequestType);},[initialTab,initialRequestType]);
 const attendanceQuery=useQuery({queryKey:["my-attendance"],queryFn:async()=>{const r=await api.get("/attendance/me");return rowsOf(r.data);},enabled:tab==="attendance"});
 const requestsQuery=useQuery({queryKey:["my-requests",requestType],queryFn:async()=>{const r=await api.get(requestType==="claim"?"/expenses/me":"/leave/me");return rowsOf(r.data);},enabled:tab==="requests"});
 const payslipsQuery=useQuery({queryKey:["my-payslips"],queryFn:async()=>{const r=await api.get("/payroll/me");return rowsOf(r.data);},enabled:tab==="payslips"});
 const payslipDownloadMutation=useMutation({mutationFn:async(id:string)=>api.get(`/payroll/me/${encodeURIComponent(id)}/pdf`,{responseType:"blob"}),onSuccess:(response,id)=>{const url=URL.createObjectURL(response.data);const link=document.createElement("a");link.href=url;link.download=`payslip-${id}.pdf`;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);}});

 const documentsQuery=useQuery({queryKey:["my-documents"],queryFn:async()=>{const r=await api.get("/documents/me");return rowsOf(r.data);},enabled:tab==="documents"});
 const documentAssignmentsQuery=useQuery({queryKey:["my-document-assignments"],queryFn:async()=>{const r=await api.get("/document-assignments/me");return rowsOf(r.data);},enabled:tab==="documents"});
 const ticketsQuery=useQuery({queryKey:["my-support-tickets"],queryFn:async()=>{const r=await api.get("/support/tickets/me");return rowsOf(r.data);},enabled:tab==="tickets"});
 const ticketDetail=useQuery({queryKey:["my-support-ticket",selectedTicketId],queryFn:async()=>{const r=await api.get(`/support/tickets/${encodeURIComponent(selectedTicketId!)}`);return r.data as Row;},enabled:tab==="tickets"&&Boolean(selectedTicketId)});
 const acknowledgeDocument=useMutation({
  mutationFn:async(assignmentId:string)=>{
   if(!signatoryName.trim()||!acknowledgementText.trim())throw new Error("Enter your signatory name and acknowledgement statement.");
   return api.post(`/document-assignments/${encodeURIComponent(assignmentId)}/acknowledge`,{signatoryName:signatoryName.trim(),acknowledgementText:acknowledgementText.trim()});
  },
  onSuccess:async()=>{setSignatoryName("");await client.invalidateQueries({queryKey:["my-document-assignments"]});},
 });
 const createTicket=useMutation({mutationFn:async()=>{const validation=validateSupportTicketDraft(ticketForm);if(validation)throw new Error(validation);return api.post("/support/tickets",ticketForm);},onSuccess:async()=>{setTicketForm({subject:"",category:"access",priority:"normal",description:""});await client.invalidateQueries({queryKey:["my-support-tickets"]});}});
const addTicketComment = useMutation({
  mutationFn: async () => {
    if (!selectedTicketId) {
      throw new Error("Select a ticket.");
    }

    const validation = validateSupportComment(ticketComment);
    if (validation) throw new Error(validation);

    return api.post(
      `/support/tickets/${encodeURIComponent(selectedTicketId)}/messages`,
      {
        body: ticketComment.trim(),
        isInternal: false,
      }
    );
  },
  onSuccess: async () => {
    setTicketComment("");

    await Promise.all([
      client.invalidateQueries({
        queryKey: ["my-support-ticket", selectedTicketId],
      }),
      client.invalidateQueries({
        queryKey: ["my-support-tickets"],
      }),
    ]);
  },
}); const attendanceMutation=useMutation({mutationFn:async(action:"CheckIn"|"CheckOut")=>new Promise<unknown>((resolve,reject)=>{if(!navigator.geolocation){reject(new Error("Location is not available on this device."));return;}navigator.geolocation.getCurrentPosition(async position=>{try{const response=await api.post("/attendance/events",{eventType:action,occurredAt:new Date().toISOString(),source:"Gps",idempotencyKey:crypto.randomUUID(),latitude:position.coords.latitude,longitude:position.coords.longitude,accuracyMeters:position.coords.accuracy});resolve(response.data);}catch(error){reject(error);}},error=>reject(error),{enableHighAccuracy:true,timeout:15000,maximumAge:0});}),onSuccess:()=>{setGeoError("");client.invalidateQueries({queryKey:["my-attendance"]});},onError:(error)=>setGeoError(error instanceof Error?error.message:"Location check-in failed.")});
 const requestMutation=useMutation({mutationFn:async()=>requestType==="claim"?api.post("/expenses",{amount:Number(request.amount),currency:"INR",description:request.reason}):api.post("/leave",{startDate:request.fromDate,endDate:request.toDate||request.fromDate,leaveType:"Annual",reason:request.reason}),onSuccess:async()=>{setRequest({fromDate:"",toDate:"",reason:"",amount:""});await client.invalidateQueries({queryKey:["my-requests"]});}});
 const downloadMutation=useMutation({mutationFn:async(id:string)=>api.get("/documents/"+encodeURIComponent(id),{responseType:"blob"}),onSuccess:(response,id)=>{const url=URL.createObjectURL(response.data);const a=document.createElement("a");a.href=url;a.download="employee-document-"+id;a.click();URL.revokeObjectURL(url);}});
 const attendanceRows=attendanceQuery.data??[];
 const latestCheckIn=[...attendanceRows].reverse().find(row=>String(row.eventType).toLowerCase()==="checkin");
 const latestCheckOut=[...attendanceRows].reverse().find(row=>String(row.eventType).toLowerCase()==="checkout");
 const checkOutAfterLatestCheckIn=Boolean(latestCheckIn&&latestCheckOut&&Date.parse(String(latestCheckOut.occurredAt))>=Date.parse(String(latestCheckIn.occurredAt)));
 const attendance={checkInAt:latestCheckIn?.occurredAt,checkOutAt:checkOutAfterLatestCheckIn?latestCheckOut?.occurredAt:undefined,status:latestCheckIn?.status??"No check-in recorded"};
 const submitRequest=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();requestMutation.mutate();};
 const checkLocation=(action:"check-in"|"check-out")=>{setGeoError("");attendanceMutation.mutate(action==="check-in"?"CheckIn":"CheckOut");};
 const tabItems:[Tab,string,typeof Clock3][]=[["attendance","My attendance",Clock3],["requests","My requests",CalendarCheck],["payslips","My payroll",Wallet],["documents","My documents",FileSignature],["tickets","Helpdesk",Ticket]];
 return <section className="employee-self-service"><div className="employee-self-heading"><div><div className="module-kicker"><ShieldCheck size={13}/> EMPLOYEE SELF-SERVICE</div><h1>My work, <em>in control.</em></h1><p>Attendance, leave, expenses, payroll records and employee documents in one secure workspace.</p></div><span className="employee-self-badge">EMPLOYEE PORTAL</span></div>
 <div className="employee-self-tabs">{tabItems.map(([id,label,Icon])=><button key={id} className={tab===id?"selected":""} onClick={()=>setTab(id)}><Icon size={14}/>{label}</button>)}</div>
 {tab==="attendance"&&<div className="employee-self-card"><div className="employee-self-card-head"><div><h2>Attendance</h2><p>Capture a fresh GPS reading. The server validates employee, tenant and attendance policy.</p></div><span className="employee-self-status">{val(attendance,"status")}</span></div>
 <div className="employee-office-summary"><MapPin size={18}/><div><strong>Current location</strong><span>GPS coordinates are sent directly to the attendance API for server-side validation.</span><small>Only a fresh location reading is used for each event.</small></div></div>
 <div className="employee-attendance-actions"><button className="module-create" disabled={attendanceMutation.isPending||(Boolean(attendance.checkInAt)&&!Boolean(attendance.checkOutAt))} onClick={()=>checkLocation("check-in")}><Navigation size={14}/> {attendanceMutation.isPending?"Checking…":"Check in"}</button><button className="employee-checkout" disabled={attendanceMutation.isPending||!attendance.checkInAt||Boolean(attendance.checkOutAt)} onClick={()=>checkLocation("check-out")}>Check out</button></div>
 <div className="employee-attendance-times"><div><span>Latest check-in</span><strong>{val(attendance,"checkInAt")}</strong></div><div><span>Latest check-out</span><strong>{val(attendance,"checkOutAt")}</strong></div><div><span>Events loaded</span><strong>{attendanceRows.length}</strong></div></div>
 <div className="hr-policy-note">The backend validates the authenticated employee and tenant, records an idempotent attendance event, and applies its configured attendance rules. Browser GPS availability and accuracy remain device-dependent.</div>
 {attendanceMutation.isError&&<div className="hr-inline-error">{geoError||"Attendance could not be recorded."}</div>}{attendanceMutation.isSuccess&&<div className="hr-inline-success">Attendance event recorded.</div>}
 {attendanceQuery.isError&&<div className="hr-inline-error">Attendance history could not be loaded. Check your account's employee association.</div>}
 </div>}
 {tab==="requests"&&<div className="employee-self-card"><div className="employee-self-card-head"><div><h2>Leave & expense requests</h2><p>Submit a leave request or an expense claim and follow its server-side approval state.</p></div></div>
 <div className="hr-subtabs">{["leave","claim"].map(t=><button key={t} className={requestType===t?"selected":""} onClick={()=>setRequestType(t)}>{t==="claim"?"Expense claim":"Leave request"}</button>)}</div>
 <form className="hr-form-grid" onSubmit={submitRequest}>{requestType!=="claim"?<><label>From date<input type="date" required value={request.fromDate} onChange={e=>setRequest(v=>({...v,fromDate:e.target.value}))}/></label><label>To date<input type="date" required value={request.toDate} onChange={e=>setRequest(v=>({...v,toDate:e.target.value}))}/></label></>:<label>Claim amount (₹)<input type="number" min="0.01" step="0.01" required value={request.amount} onChange={e=>setRequest(v=>({...v,amount:e.target.value}))}/></label>}<label className="hr-wide">{requestType==="claim"?"Expense description":"Reason"}<textarea required value={request.reason} onChange={e=>setRequest(v=>({...v,reason:e.target.value}))}/></label><div className="hr-form-actions"><button className="module-create" disabled={requestMutation.isPending}>{requestMutation.isPending?"Submitting…":"Submit "+(requestType==="claim"?"expense claim":"leave request")}</button></div></form>
 <div className="hr-policy-note">The current backend supports leave and expense submission. Supporting proof attachments, permission requests and resignation workflows are not yet exposed by its API.</div>
 {requestMutation.isError&&<div className="hr-inline-error">Request submission failed. Check required details and try again.</div>}
 <h3 className="hr-list-title">My request history</h3>{requestsQuery.isLoading?<div className="platform-loading">Loading requests…</div>:requestsQuery.isError?<div className="hr-inline-error">Request history could not be loaded.</div>:<div className="hr-request-list">{(requestsQuery.data??[]).map((r,i)=><article className="hr-request-row" key={String(r.id??i)}><div className="hr-request-main"><strong>{val(r,"leaveType","description")}</strong><span>{val(r,"reason","description")}</span><small>{val(r,"startDate","createdAt")} · {val(r,"state","status")}</small></div><span className="attendance-status pending">{val(r,"state","status")}</span></article>)}</div>}
 </div>}
 {tab==="payslips"&&<div className="employee-self-card"><h2>My payroll records</h2>{payslipsQuery.isLoading?<div className="platform-loading">Loading payroll…</div>:payslipsQuery.isError?<div className="hr-inline-error">Payroll records could not be loaded.</div>:<div className="hr-request-list">{(payslipsQuery.data??[]).map((p,i)=><article className="hr-request-row" key={String(p.id??i)}><div className="hr-request-main"><strong>{val(p,"year")} · {val(p,"month")}</strong><span>Net amount: {val(p,"netAmount")} {val(p,"currency")}</span><small>{val(p,"state")}</small></div>{String(p.state??"").toLowerCase()==="published"&&<button type="button" className="module-create" disabled={payslipDownloadMutation.isPending} onClick={()=>payslipDownloadMutation.mutate(String(p.id))}><Download size={13}/> Download payslip</button>}</article>)}</div>}{payslipDownloadMutation.isError&&<div className="hr-inline-error">Payslip download failed. Only published payroll records belonging to your account are available.</div>}<div className="hr-policy-note">Only published payroll records belonging to your authenticated employee account can be downloaded.</div></div>}
 {tab==="documents"&&<div className="employee-self-card">
 <div className="employee-self-card-head"><div><h2>Assigned policies & acknowledgements</h2><p>Review the exact document version assigned to your employee account. Acknowledgement is recorded with a timestamp and evidence hash.</p></div></div>
 {documentAssignmentsQuery.isLoading?<div className="platform-loading">Loading assigned documents…</div>
  :documentAssignmentsQuery.isError?<div className="hr-inline-error">Assigned documents could not be loaded.</div>
  :(documentAssignmentsQuery.data??[]).length===0?<div className="hr-empty">You have no assigned policy documents.</div>
  :<div className="hr-request-list">{(documentAssignmentsQuery.data??[]).map((assignment,index)=>{
   const assignmentId=String(assignment.id??index);const acknowledged=String(assignment.state??"").toLowerCase()==="acknowledged";
   return <article className="hr-request-row" key={assignmentId}>
    <div className="hr-request-main"><strong>{val(assignment,"title")} · {val(assignment,"templateCode")} v{val(assignment,"version")}</strong>
     <span>{val(assignment,"state")} · Assigned {val(assignment,"assignedAt")} · Due {val(assignment,"dueAt")}</span>
     <p style={{whiteSpace:"pre-wrap"}}>{val(assignment,"contentSnapshot")}</p>
     {acknowledged?<small>Acknowledged by {val(assignment,"signatoryName")} · {val(assignment,"acknowledgedAt")}</small>
      :<div className="hr-form-grid">
       <label>Your full name<input maxLength={160} required value={signatoryName} onChange={event=>setSignatoryName(event.target.value)}/></label>
       <label className="hr-wide">Acknowledgement statement<textarea maxLength={1000} required value={acknowledgementText} onChange={event=>setAcknowledgementText(event.target.value)}/></label>
       <div className="hr-form-actions"><button type="button" className="module-create" disabled={acknowledgeDocument.isPending||!signatoryName.trim()||!acknowledgementText.trim()} onClick={()=>acknowledgeDocument.mutate(assignmentId)}>{acknowledgeDocument.isPending?"Recording…":"Acknowledge document"}</button></div>
      </div>}
    </div>
   </article>;
  })}</div>}
 {acknowledgeDocument.isError&&<div className="hr-inline-error">{acknowledgeDocument.error instanceof Error?acknowledgeDocument.error.message:"Acknowledgement failed. This assignment may already be acknowledged or archived."}</div>}
 <div className="hr-policy-note">Acknowledgement records the authenticated employee, the assigned template version and a SHA-256 evidence hash. This is an acknowledgement record, not a qualified electronic signature or identity-verified signing service.</div>
 <h3 className="hr-list-title">Uploaded employee files</h3>
 {documentsQuery.isLoading?<div className="platform-loading">Loading documents…</div>:documentsQuery.isError?<div className="hr-inline-error">Documents could not be loaded.</div>:<div className="hr-request-list">{(documentsQuery.data??[]).map((d,i)=><article className="hr-request-row" key={String(d.id??i)}><div className="hr-request-main"><strong>{val(d,"name")}</strong><span>{val(d,"contentType")} · {val(d,"sizeBytes")} bytes</span><small>{val(d,"createdAt")}</small></div><button className="module-create" disabled={downloadMutation.isPending} onClick={()=>downloadMutation.mutate(String(d.id))}><Download size={13}/> Download</button></article>)}</div>}
 {downloadMutation.isError&&<div className="hr-inline-error">Document download failed.</div>}
 </div>}
 {tab==="tickets"&&<div className="employee-self-card"><div className="employee-self-card-head"><div><h2>Employee helpdesk</h2><p>Raise a support request and follow the responses and resolution status.</p></div></div>
 <form className="hr-form-grid" onSubmit={event=>{event.preventDefault();createTicket.mutate();}}>
 <label>Subject<input required maxLength={160} value={ticketForm.subject} onChange={event=>setTicketForm(v=>({...v,subject:event.target.value}))}/></label>
 <label>Category<select value={ticketForm.category} onChange={event=>setTicketForm(v=>({...v,category:event.target.value}))}><option value="access">Account & access</option><option value="attendance">Attendance</option><option value="payroll">Payroll</option><option value="device">Device or application</option><option value="workplace">Workplace</option><option value="other">Other</option></select></label>
 <label>Priority<select value={ticketForm.priority} onChange={event=>setTicketForm(v=>({...v,priority:event.target.value}))}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>
 <label className="hr-wide">Describe the issue<textarea required maxLength={5000} value={ticketForm.description} onChange={event=>setTicketForm(v=>({...v,description:event.target.value}))}/></label>
 <div className="hr-form-actions"><button className="module-create" disabled={createTicket.isPending}>{createTicket.isPending?"Submitting…":"Submit support request"}</button></div></form>
 {createTicket.isError&&<div className="hr-inline-error">The support request could not be submitted. Check the support service and try again.</div>}
 {selectedTicketId&&<div className="employee-self-card"><button className="module-refresh" onClick={()=>setSelectedTicketId(null)}>← Back to my tickets</button>{ticketDetail.isLoading?<p>Loading ticket…</p>:ticketDetail.isError?<div className="hr-inline-error">Ticket details could not be loaded.</div>:<><h3>{val(ticketDetail.data??{},"ticketNumber","subject","id")}</h3><p>{val(ticketDetail.data??{},"description","message")}</p><span className="attendance-status pending">{val(ticketDetail.data??{},"status","state")}</span>{rowsOf(ticketDetail.data?.messages).map((comment,index)=><article className="hr-request-row" key={String(comment.id??index)}><div className="hr-request-main"><strong>{val(comment,"authorName","createdBy")}</strong><span>{val(comment,"message","body")}</span><small>{val(comment,"createdAt")}</small></div></article>)}<form className="hr-form-grid" onSubmit={event=>{event.preventDefault();addTicketComment.mutate();}}><label className="hr-wide">Reply<textarea required value={ticketComment} onChange={event=>setTicketComment(event.target.value)}/></label><div className="hr-form-actions"><button className="module-create" disabled={addTicketComment.isPending||!ticketComment.trim()}>Send reply</button></div></form>{addTicketComment.isError&&<div className="hr-inline-error">Reply could not be sent.</div>}</>}</div>}
 <h3 className="hr-list-title">My support requests</h3>{ticketsQuery.isLoading?<div className="platform-loading">Loading tickets…</div>:ticketsQuery.isError?<div className="hr-inline-error">Your support tickets could not be loaded.</div>:<div className="hr-request-list">{(ticketsQuery.data??[]).map((ticket,index)=><button type="button" className="hr-request-row" key={String(ticket.id??index)} onClick={()=>setSelectedTicketId(String(ticket.id))}><div className="hr-request-main"><strong>{val(ticket,"ticketNumber","subject","id")}</strong><span>{val(ticket,"subject","description")}</span><small>{val(ticket,"updatedAt","createdAt")}</small></div><span className="attendance-status pending">{val(ticket,"status","state")}</span></button>)}</div>}
 <div className="hr-policy-note">Ticket visibility is limited to the authenticated employee. The server must enforce ownership, tenant scope and permitted status transitions.</div></div>}
 <InvestigationEmployeeRequests />
 <div className="employee-self-footer"><ShieldCheck size={14}/> Your data is private to your authenticated employee account and company policy.</div>
 </section>;
}
