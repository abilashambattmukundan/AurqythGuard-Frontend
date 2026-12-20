import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, CheckCircle2, Clock3, FileCheck2, HelpCircle, MapPin, MessageSquare, ShieldCheck, X } from "lucide-react";
import { api } from "../../lib/api";
import CustomerVisitVerification from "./CustomerVisitVerification";

type Row=Record<string,unknown>;
type CustomerAction={kind:"reject"|"feedback"|"report";id:string;employee:string};
function rowsOf(value:unknown):Row[]{if(Array.isArray(value))return value as Row[];if(value&&typeof value==="object"){const v=value as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as Row[];if(Array.isArray(v.data))return v.data as Row[];}return [];}
function textOf(row:Row,...keys:string[]):string{for(const key of keys){const value=row[key];if(value!==undefined&&value!==null&&value!=="")return typeof value==="object"?"Details":String(value);}return "—";}
function idOf(row:Row):string|undefined{const value=row.id??row.visitId;return value===undefined?undefined:String(value);}

export default function CustomerPortal({activeSection}:{activeSection:string}) {
  const [tab,setTab]=useState<"visits"|"locations"|"profile">("visits");
  const [action,setAction]=useState<CustomerAction|null>(null);
  const [verificationVisit,setVerificationVisit]=useState<{id:string;employee:string}|null>(null);
  const [actionText,setActionText]=useState("");
  const [editingContact,setEditingContact]=useState(false);
  const [contact,setContact]=useState({contactName:"",contactEmail:"",contactPhone:""});
  const queryClient=useQueryClient();
  useEffect(()=>{if(activeSection==="Business locations")setTab("locations");else if(activeSection==="Business profile")setTab("profile");else if(activeSection==="Visit history")setTab("visits");},[activeSection]);
  const endpoint=tab==="visits"?"/customer/visits":tab==="locations"?"/customer/locations":"/customer/profile";
  const dataQuery=useQuery({queryKey:["customer-portal",tab],queryFn:async()=>{const response=await api.get(endpoint);return response.data;}});
  const summaryQuery=useQuery({queryKey:["customer-portal","summary"],queryFn:async()=>{const response=await api.get("/customer/summary");return response.data;}});
  const actionMutation=useMutation({mutationFn:async(input:{id:string;kind:"reject"|"feedback"|"report";text:string})=>{
    const body=input.kind==="reject"?{reason:input.text}:input.kind==="feedback"?{feedback:input.text}:{description:input.text};
    return api.post(`/customer/visits/${encodeURIComponent(input.id)}/${input.kind}`,body);
  },onSuccess:async()=>{setAction(null);setActionText("");await queryClient.invalidateQueries({queryKey:["customer-portal"]});}});
  const profileMutation=useMutation({mutationFn:async()=>api.patch("/customer/profile/contact",contact),onSuccess:async()=>{setEditingContact(false);await queryClient.invalidateQueries({queryKey:["customer-portal"]});}});
  const data=dataQuery.data as Row|undefined;
  const summary=(summaryQuery.data??{}) as Row;
  const rows=useMemo(()=>rowsOf(dataQuery.data),[dataQuery.data]);
  useEffect(()=>{if(tab==="profile"&&data){setContact({contactName:textOf(data,"authorizedContactName","contactName")==="—"?"":textOf(data,"authorizedContactName","contactName"),contactEmail:textOf(data,"authorizedContactEmail","contactEmail")==="—"?"":textOf(data,"authorizedContactEmail","contactEmail"),contactPhone:textOf(data,"authorizedContactPhone","contactPhone")==="—"?"":textOf(data,"authorizedContactPhone","contactPhone")});}},[tab,data]);
  const confirmed=textOf(summary,"completedVisits","confirmedVisits","confirmedVisitCount");
  const pending=textOf(summary,"upcomingVisits","pendingConfirmations","pendingVisitCount");
  const locations=textOf(summary,"registeredLocations","locationCount");
  const openAction=(kind:CustomerAction["kind"],visit:Row)=>{const id=idOf(visit);if(id){setAction({kind,id,employee:textOf(visit,"employeeName","assignedEmployeeName","employee","title")});setActionText("");actionMutation.reset();}};
  const submitAction=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(action)actionMutation.mutate({id:action.id,kind:action.kind,text:actionText.trim()});};
  const submitContact=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();profileMutation.mutate();};
  return <div className="customer-portal">
    <div className="customer-hero"><div><div className="customer-kicker"><ShieldCheck size={14}/> SECURE CUSTOMER SPACE</div><h1>Your business, <em>verified.</em></h1><p>Review field visits, confirm or reject service activity, share feedback and manage authorized business contacts.</p></div><div className="customer-verified"><BadgeCheck size={19}/><span><strong>{textOf(summary,"verificationStatus")==="—"?"Secure customer access":textOf(summary,"verificationStatus")}</strong><small>Verification status</small></span></div></div>
    <div className="customer-stats"><div><span>Confirmed visits</span><strong>{confirmed}</strong><small><CheckCircle2 size={12}/> From your account</small></div><div><span>Awaiting confirmation</span><strong>{pending}</strong><small className="customer-warn"><Clock3 size={12}/> Your action needed</small></div><div><span>Registered locations</span><strong>{locations}</strong><small><Building2 size={12}/> Your business locations</small></div></div>
    <div className="customer-tabs">{(["visits","locations","profile"] as const).map(t=><button className={tab===t?"selected":""} onClick={()=>setTab(t)} key={t}>{t==="visits"?"Visit requests":t==="locations"?"Business locations":"Business profile"}</button>)}</div>
    <section className="customer-card">
      <div className="customer-card-head"><div><h2>{tab==="visits"?"Visit verification requests":tab==="locations"?"Your business locations":"Business verification profile"}</h2><p>{tab==="visits"?"Confirm a valid employee visit or report an incorrect claim.":tab==="locations"?"Locations registered for field-service verification.":"Review verified details and maintain your authorized business contact."}</p></div></div>
      {dataQuery.isLoading?<div className="customer-loading">Loading secure account data…</div>
      :dataQuery.isError?<div className="customer-loading customer-load-error">We couldn't retrieve this information. Please try again.<button onClick={()=>dataQuery.refetch()}>Retry</button></div>
      :rows.length===0&&tab!=="profile"?<div className="customer-loading">No records are currently available for this section.</div>
      :tab==="visits"?rows.map((visit,index)=>{const id=idOf(visit);const status=textOf(visit,"state","status","verificationStatus");const canConfirm=Boolean(id)&&!/(confirmed|verified|approved|rejected)/i.test(status);return <div className="customer-visit" key={id??index}>
        <div className="customer-visit-icon"><MapPin size={17}/></div><div className="customer-visit-main"><strong>{textOf(visit,"employeeName","assignedEmployeeName","employee")}</strong><span>{textOf(visit,"purpose","visitType","description","title")}</span><small>{textOf(visit,"plannedAt","visitedAt","createdAt","visitDate")}</small></div>
        <span className={`customer-status ${canConfirm?"pending":"done"}`}>{status}</span>
        {canConfirm&&<div className="customer-visit-actions"><button className="customer-confirm" disabled={Boolean(verificationVisit)} onClick={()=>id&&setVerificationVisit({id,employee:textOf(visit,"employeeName","assignedEmployeeName","employee")})}>Verify visit <ShieldCheck size={13}/></button><button className="customer-reject" onClick={()=>openAction("reject",visit)}>Reject</button></div>}
        <button className="customer-feedback" onClick={()=>openAction("feedback",visit)} aria-label="Send visit feedback"><MessageSquare size={13}/></button>
        <button className="customer-feedback" onClick={()=>openAction("report",visit)} aria-label="Report incorrect visit"><HelpCircle size={13}/></button>
      </div>})
      :tab==="locations"?rows.map((location,index)=><div className="customer-location" key={idOf(location)??index}><Building2 size={19}/><div><strong>{textOf(location,"name","locationName","branchName")}</strong><span>{textOf(location,"address","formattedAddress","city")}</span></div><BadgeCheck size={17}/></div>)
      :<><div className="customer-location"><FileCheck2 size={19}/><div><strong>{textOf(data??{},"fullName","businessName","companyName","name")}</strong><span>{textOf(data??{},"verificationStatus","status")} · {textOf(data??{},"customerReference","reference")}</span></div><BadgeCheck size={17}/></div>
        {!editingContact?<><div className="customer-contact-summary"><strong>{textOf(data??{},"fullName","authorizedContactName","contactName")}</strong><span>{textOf(data??{},"email","authorizedContactEmail","contactEmail")} · {textOf(data??{},"phone","authorizedContactPhone","contactPhone")}</span></div><button className="customer-outline" onClick={()=>setEditingContact(true)}>Update authorized contact details</button></>
        :<form className="customer-contact-form" onSubmit={submitContact}><label>Authorized contact name<input required value={contact.contactName} onChange={e=>setContact(v=>({...v,contactName:e.target.value}))}/></label><label>Contact email<input required type="email" value={contact.contactEmail} onChange={e=>setContact(v=>({...v,contactEmail:e.target.value}))}/></label><label>Contact phone<input type="tel" value={contact.contactPhone} onChange={e=>setContact(v=>({...v,contactPhone:e.target.value}))}/></label><div><button type="button" className="module-cancel" onClick={()=>setEditingContact(false)}>Cancel</button><button type="submit" className="customer-confirm" disabled={profileMutation.isPending}>{profileMutation.isPending?"Saving…":"Save contact details"}</button></div>{profileMutation.isError&&<small className="customer-action-error">Contact details could not be updated.</small>}</form>}</>}
      {actionMutation.isError&&<div className="customer-action-error">Your request could not be submitted. Please retry.</div>}
      {actionMutation.isSuccess&&<div className="customer-action-success">Your response has been recorded.</div>}
    </section>
    <div className="customer-footnote"><ShieldCheck size={14}/> Customer responses are tied to the authenticated customer contact and recorded in an audit trail.</div>
    {verificationVisit&&<CustomerVisitVerification visitId={verificationVisit.id} employeeName={verificationVisit.employee} onClose={()=>setVerificationVisit(null)} onVerified={async()=>{setVerificationVisit(null);await queryClient.invalidateQueries({queryKey:["customer-portal"]});}}/>}
    {action&&<div className="module-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setAction(null);}}><section className="module-modal customer-action-modal" role="dialog" aria-modal="true" aria-labelledby="customer-action-title"><div className="module-modal-head"><div><span>CUSTOMER RESPONSE</span><h2 id="customer-action-title">{action.kind==="reject"?"Reject visit claim":action.kind==="feedback"?"Share visit feedback":"Report an incorrect claim"}</h2></div><button className="icon-button" onClick={()=>setAction(null)} aria-label="Close"><X size={17}/></button></div><p className="customer-action-context">Employee: {action.employee}</p><form onSubmit={submitAction}><label className="customer-action-label">{action.kind==="reject"?"Reason for rejection":action.kind==="feedback"?"Your feedback":"Describe the incorrect information"}<textarea required minLength={3} value={actionText} onChange={e=>setActionText(e.target.value)} placeholder="Write your response…"/></label><div className="module-modal-actions"><button type="button" className="module-cancel" onClick={()=>setAction(null)}>Cancel</button><button type="submit" className={action.kind==="reject"?"customer-reject":"module-create"} disabled={actionMutation.isPending}>{actionMutation.isPending?"Submitting…":"Submit response"}</button></div></form></section></div>}
  </div>;
}
