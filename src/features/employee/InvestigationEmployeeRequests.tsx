import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileWarning, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";

type Row=Record<string,unknown>;
function rowsOf(data:unknown):Row[]{return data&&typeof data==="object"&&Array.isArray((data as {items?:unknown}).items)?(data as {items:Row[]}).items:[];}
function val(row:Row,...keys:string[]):string{for(const key of keys)if(row[key]!==undefined&&row[key]!==null&&row[key]!=="")return String(row[key]);return "—";}

export default function InvestigationEmployeeRequests(){
 const client=useQueryClient();
 const [responses,setResponses]=useState<Record<string,string>>({});
 const [appeal,setAppeal]=useState({investigationId:"",findingEntryId:"",grounds:""});
 const requests=useQuery({queryKey:["my-investigation-explanations"],queryFn:async()=>rowsOf((await api.get("/support/investigation-explanations/me")).data)});
 const appeals=useQuery({queryKey:["my-investigation-appeals"],queryFn:async()=>rowsOf((await api.get("/support/investigation-appeals/me")).data)});
 const respond=useMutation({mutationFn:async(id:string)=>{const response=(responses[id]??"").trim();if(!response)throw new Error("Enter your explanation.");return api.post(`/support/investigation-explanations/${encodeURIComponent(id)}/response`,{response});},onSuccess:async(_data,id)=>{setResponses(v=>({...v,[id]:""}));await client.invalidateQueries({queryKey:["my-investigation-explanations"]});}});
 const submitAppeal=useMutation({mutationFn:async()=>{if(!appeal.investigationId.trim()||!appeal.findingEntryId.trim()||!appeal.grounds.trim())throw new Error("Investigation ID, finding ID and appeal grounds are required.");return api.post(`/support/investigations/${encodeURIComponent(appeal.investigationId)}/appeals`,{findingEntryId:appeal.findingEntryId,grounds:appeal.grounds});},onSuccess:async()=>{setAppeal({investigationId:"",findingEntryId:"",grounds:""});await client.invalidateQueries({queryKey:["my-investigation-appeals"]});}});
 const visible=(requests.data?.length??0)>0||(appeals.data?.length??0)>0||requests.isLoading||appeals.isLoading||requests.isError||appeals.isError;
 if(!visible)return null;
 return <section className="employee-self-card investigation-employee-requests">
  <div className="module-kicker"><ShieldCheck size={13}/> INVESTIGATION PARTICIPATION</div><h2>Requests & appeals</h2>
  <p>Review requests addressed to your employee account and submit a response or appeal where available.</p>
  <h3><MessageSquare size={14}/> Explanation requests</h3>
  {requests.isLoading?<p>Loading requests…</p>:requests.isError?<p className="hr-inline-error">Your explanation requests could not be loaded.</p>:(requests.data??[]).map(row=><article className="hr-request-row" key={val(row,"id")}><div className="hr-request-main"><strong>{val(row,"status")} · Requested {val(row,"createdAt")==="—"?"—":new Date(val(row,"createdAt")).toLocaleString()}</strong><small>Due {new Date(val(row,"dueAt")).toLocaleString()}{val(row,"respondedAt")!=="—"?` · Responded ${new Date(val(row,"respondedAt")).toLocaleString()}`:""}</small><span>{val(row,"question")}</span>{val(row,"response")!=="—"&&<small>Your response: {val(row,"response")}</small>}{val(row,"cancelledAt")!=="—"&&<small>Cancelled {new Date(val(row,"cancelledAt")).toLocaleString()} · {val(row,"cancellationReason")}</small>}</div>{val(row,"status")==="Pending"&&<form className="hr-form-grid" onSubmit={e=>{e.preventDefault();respond.mutate(val(row,"id"));}}><label className="hr-wide">Your explanation<textarea required maxLength={5000} value={responses[val(row,"id")]??""} onChange={e=>setResponses(v=>({...v,[val(row,"id")]:e.target.value}))}/></label><div className="hr-form-actions"><button className="module-create" disabled={respond.isPending||!(responses[val(row,"id")]??"").trim()}>Submit explanation</button></div></form>}</article>)}
  <h3><FileWarning size={14}/> Submit an appeal</h3>
  <form className="hr-form-grid" onSubmit={e=>{e.preventDefault();submitAppeal.mutate();}}>
   <label>Investigation ID<input required value={appeal.investigationId} onChange={e=>setAppeal(v=>({...v,investigationId:e.target.value}))}/></label>
   <label>Finding entry ID<input required value={appeal.findingEntryId} onChange={e=>setAppeal(v=>({...v,findingEntryId:e.target.value}))}/></label>
   <label className="hr-wide">Grounds for appeal<textarea required maxLength={5000} value={appeal.grounds} onChange={e=>setAppeal(v=>({...v,grounds:e.target.value}))}/></label>
   <div className="hr-form-actions"><button className="module-create" disabled={submitAppeal.isPending}>Submit appeal</button></div>
  </form>
  {submitAppeal.isError&&<p className="hr-inline-error">Appeal submission failed. Confirm that the finding belongs to the referenced investigation.</p>}
  <h3>My appeal history</h3>
  {appeals.isLoading?<p>Loading appeals…</p>:appeals.isError?<p className="hr-inline-error">Appeal history could not be loaded.</p>:(appeals.data??[]).map(row=><article className="hr-request-row" key={val(row,"id")}><div className="hr-request-main"><strong>{val(row,"status")}</strong><span>{val(row,"grounds")}</span><small>{val(row,"reviewNote")}</small></div></article>)}
  {respond.isError&&<p className="hr-inline-error">Your explanation could not be submitted. Check the due date and retry.</p>}
 </section>;
}
