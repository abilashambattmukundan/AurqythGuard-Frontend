import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, FileCheck2, HelpCircle, MapPin, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";

type Row=Record<string,unknown>;
function rowsOf(value:unknown):Row[]{if(Array.isArray(value))return value as Row[];if(value&&typeof value==="object"){const v=value as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as Row[];if(Array.isArray(v.data))return v.data as Row[];}return [];}
function textOf(row:Row,...keys:string[]):string{for(const key of keys){const value=row[key];if(value!==undefined&&value!==null&&value!=="")return typeof value==="object"?"Details":String(value);}return "—";}
function idOf(row:Row):string|undefined{const value=row.id??row.visitId;return value===undefined?undefined:String(value);}

export default function CustomerPortal({activeSection}:{activeSection:string}) {
  const [tab,setTab]=useState<"visits"|"locations"|"profile">("visits");
  const queryClient=useQueryClient();
  useEffect(()=>{if(activeSection==="Business locations")setTab("locations");else if(activeSection==="Business profile")setTab("profile");else if(activeSection==="Visit history")setTab("visits");},[activeSection]);
  const endpoint=tab==="visits"?"/customer/visits":tab==="locations"?"/customer/locations":"/customer/profile";
  const dataQuery=useQuery({queryKey:["customer-portal",tab],queryFn:async()=>{const response=await api.get(endpoint);return response.data;}});
  const summaryQuery=useQuery({queryKey:["customer-portal","summary"],queryFn:async()=>{const response=await api.get("/customer/summary");return response.data;}});
  const confirmMutation=useMutation({
    mutationFn:async(id:string)=>api.post(`/customer/visits/${encodeURIComponent(id)}/confirm`),
    onSuccess:()=>queryClient.invalidateQueries({queryKey:["customer-portal"]}),
  });
  const data=dataQuery.data as Row|undefined;
  const summary=(summaryQuery.data??{}) as Row;
  const rows=useMemo(()=>rowsOf(dataQuery.data),[dataQuery.data]);
  const confirmed=textOf(summary,"confirmedVisits","confirmedVisitCount");
  const pending=textOf(summary,"pendingConfirmations","pendingVisitCount");
  const locations=textOf(summary,"registeredLocations","locationCount");
  return <div className="customer-portal">
    <div className="customer-hero">
      <div><div className="customer-kicker"><ShieldCheck size={14}/> SECURE CUSTOMER SPACE</div><h1>Your business, <em>verified.</em></h1><p>Review field visits, confirm service activity and keep your business details up to date.</p></div>
      <div className="customer-verified"><BadgeCheck size={19}/><span><strong>{textOf(summary,"verificationStatus") === "—" ? "Secure customer access" : textOf(summary,"verificationStatus")}</strong><small>Verification status</small></span></div>
    </div>
    <div className="customer-stats">
      <div><span>Confirmed visits</span><strong>{confirmed}</strong><small><CheckCircle2 size={12}/> From your account</small></div>
      <div><span>Awaiting confirmation</span><strong>{pending}</strong><small className="customer-warn"><Clock3 size={12}/> Your action needed</small></div>
      <div><span>Registered locations</span><strong>{locations}</strong><small><Building2 size={12}/> Your business locations</small></div>
    </div>
    <div className="customer-tabs">{(["visits","locations","profile"] as const).map(t=><button className={tab===t?"selected":""} onClick={()=>setTab(t)} key={t}>{t==="visits"?"Visit history":t==="locations"?"Business locations":"Business profile"}</button>)}</div>
    <section className="customer-card">
      <div className="customer-card-head"><div><h2>{tab==="visits"?"Recent field visits":tab==="locations"?"Your business locations":"Business verification profile"}</h2><p>{tab==="visits"?"Confirm that a visit took place at your business.":tab==="locations"?"Locations registered for field-service verification.":"Review your verified business details."}</p></div>{tab==="visits"&&<button className="customer-outline"><CalendarDays size={14}/> Visit history</button>}</div>
      {dataQuery.isLoading?<div className="customer-loading">Loading secure account data…</div>
      :dataQuery.isError?<div className="customer-loading customer-load-error">We couldn't retrieve this information. Please try again.<button onClick={()=>dataQuery.refetch()}>Retry</button></div>
      :rows.length===0&&tab!=="profile"?<div className="customer-loading">No records are currently available for this section.</div>
      :tab==="visits"?rows.map((visit,index)=>{const id=idOf(visit);const status=textOf(visit,"status","verificationStatus");const canConfirm=Boolean(id)&&!/(confirmed|verified|approved)/i.test(status);return <div className="customer-visit" key={id??index}>
        <div className="customer-visit-icon"><MapPin size={17}/></div><div className="customer-visit-main"><strong>{textOf(visit,"employeeName","assignedEmployeeName","employee")}</strong><span>{textOf(visit,"purpose","visitType","description","customerName")}</span><small>{textOf(visit,"visitedAt","createdAt","visitDate")}</small></div>
        <span className={`customer-status ${canConfirm?"pending":"done"}`}>{status}</span>
        {canConfirm&&<button className="customer-confirm" disabled={confirmMutation.isPending} onClick={()=>confirmMutation.mutate(id!)}>Confirm <ChevronRight size={13}/></button>}
      </div>})
      :tab==="locations"?rows.map((location,index)=><div className="customer-location" key={idOf(location)??index}><Building2 size={19}/><div><strong>{textOf(location,"name","locationName","branchName")}</strong><span>{textOf(location,"address","formattedAddress","city")}</span></div><BadgeCheck size={17}/></div>)
      :<><div className="customer-location"><FileCheck2 size={19}/><div><strong>{textOf(data??{},"businessName","companyName","name")}</strong><span>{textOf(data??{},"verificationStatus","status")} · {textOf(data??{},"customerReference","reference")}</span></div><BadgeCheck size={17}/></div><button className="customer-outline"><HelpCircle size={14}/> Request a profile correction</button></>}
      {confirmMutation.isError&&<div className="customer-action-error">Confirmation could not be submitted. Please retry or contact support.</div>}
      {confirmMutation.isSuccess&&<div className="customer-action-success">Your confirmation was submitted successfully.</div>}
    </section>
    <div className="customer-footnote"><ShieldCheck size={14}/> Your confirmation is recorded with an audit trail. Visit confirmation does not rely on a single signal alone.</div>
  </div>;
}
