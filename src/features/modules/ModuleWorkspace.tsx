import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Database, Pencil, Plus, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { api } from "../../lib/api";
import { moduleRegistry } from "./moduleRegistry";

type RecordItem = Record<string, unknown>;
type SavePayload={values:Record<string,string>;recordId?:string};
function normalizeRows(data: unknown): RecordItem[] {
  if (Array.isArray(data)) return data as RecordItem[];
  if (data && typeof data === "object") {
    const value = data as {items?:unknown;data?:unknown;results?:unknown};
    if (Array.isArray(value.items)) return value.items as RecordItem[];
    if (Array.isArray(value.data)) return value.data as RecordItem[];
    if (Array.isArray(value.results)) return value.results as RecordItem[];
  }
  return [];
}
function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return "Details";
  return String(value);
}
function columnValue(row:RecordItem,column:string):string{
 const normalized=column.toLowerCase().replace(/[^a-z0-9]/g,"");
 const entry=Object.entries(row).find(([key])=>key.toLowerCase().replace(/[^a-z0-9]/g,"")===normalized||key.toLowerCase().replace(/[^a-z0-9]/g,"").includes(normalized));
 return displayValue(entry?.[1]);
}
export default function ModuleWorkspace({moduleName,initialSearch=""}:{moduleName:string;initialSearch?:string}) {
  const definition=moduleRegistry[moduleName];
  const [search,setSearch]=useState(initialSearch);
  const [formOpen,setFormOpen]=useState(false);
  const [editing,setEditing]=useState<RecordItem|null>(null);
  const [formValues,setFormValues]=useState<Record<string,string>>({});
  const queryClient=useQueryClient();
  const query=useQuery({
    queryKey:["module-data",definition?.endpoint,search],
    queryFn:async()=>{if(!definition?.endpoint) return [];const response=await api.get(definition.endpoint,{params:search?{search}:undefined});return normalizeRows(response.data);},
    enabled:Boolean(definition?.endpoint),
  });
  const saveMutation=useMutation({
    mutationFn:async(payload:SavePayload)=>{
      if(!definition?.endpoint)throw new Error("This module is not implemented by the connected backend.");
      const id=payload.recordId;
      return id?api.put(`${definition.endpoint}/${encodeURIComponent(id)}`,payload.values):api.post(definition.endpoint,payload.values);
    },
    onSuccess:async()=>{setFormOpen(false);setEditing(null);setFormValues({});await queryClient.invalidateQueries({queryKey:["module-data",definition?.endpoint]});},
  });
  const rows=useMemo(()=>query.data?.filter(row=>JSON.stringify(row).toLowerCase().includes(search.toLowerCase()))??[],[query.data,search]);
  const openCreate=()=>{setEditing(null);setFormValues({});saveMutation.reset();setFormOpen(true);};
  const openEdit=(row:RecordItem)=>{setEditing(row);setFormValues(Object.fromEntries((definition?.fields??[]).map(field=>[field.name,displayValue(row[field.name])==="—"?"":String(row[field.name]??"")])));saveMutation.reset();setFormOpen(true);};
  const submit=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const rawId=editing?.id??editing?.employeeId??editing?.taskId;saveMutation.mutate({values:formValues,recordId:rawId===undefined?undefined:String(rawId)});};
  if(!definition)return <section className="module-workspace"><div className="module-empty"><AlertCircle size={22}/><h2>Module not configured</h2><p>This page is not part of the current navigation configuration.</p></div></section>;
  if(!definition.endpoint)return <section className="module-workspace"><div className="module-empty"><AlertCircle size={22}/><h2>Backend workflow not available</h2><p>{definition.title} is part of the product navigation, but its API is not implemented in the connected backend yet. No mock data or failing network request is shown.</p></div></section>;
  return <section className="module-workspace">
    <div className="module-heading"><div><div className="module-kicker"><ShieldCheck size={13}/> PERMISSION-SCOPED WORKSPACE</div><h1>{definition.title}<span>.</span></h1><p>{definition.description}</p></div><div className="module-heading-actions">{definition.allowCreate&&<button className="module-create" onClick={openCreate}><Plus size={14}/> New record</button>}<button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14} className={query.isFetching?"spin":""}/> Refresh data</button></div></div>
    <div className="module-toolbar"><div className="module-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={definition.searchPlaceholder}/></div><span><Database size={13}/> Live API connection</span></div>
    {query.isError?<div className="module-state module-error"><AlertCircle size={20}/><div><strong>Could not load {definition.title.toLowerCase()}</strong><p>The API request failed. Check the configured API base URL, authentication and service availability.</p><button onClick={()=>query.refetch()}>Try again <ArrowUpRight size={13}/></button></div></div>
    :query.isLoading?<div className="module-skeleton">{[1,2,3,4].map(n=><i key={n}/>)}</div>
    :rows.length===0?<div className="module-empty"><div className="module-empty-icon"><Database size={21}/></div><h2>{search?"No matching records":definition.emptyTitle}</h2><p>{search?"Try another search term.":definition.emptyDescription}</p><span>Data source: {definition.endpoint}</span>{definition.allowCreate&&<button className="module-create module-empty-create" onClick={openCreate}><Plus size={14}/> Create first record</button>}</div>
    :<div className="module-table-wrap"><table className="module-table"><thead><tr>{definition.columns.map(col=><th key={col}>{col}</th>)}{definition.allowEdit&&<th>Actions</th>}</tr></thead><tbody>{rows.map((row,index)=><tr key={String(row.id??row.key??index)}>{definition.columns.map(col=><td key={col}>{columnValue(row,col)}</td>)}{definition.allowEdit&&<td><button className="module-row-action" onClick={()=>openEdit(row)} aria-label={`Edit record ${index+1}`}><Pencil size={13}/></button></td>}</tr>)}</tbody></table></div>}
    <div className="module-footnote"><ShieldCheck size={13}/> Access is enforced by the backend. Frontend navigation is not an authorization boundary.</div>
    {formOpen&&<div className="module-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setFormOpen(false);}}><section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="module-form-title"><div className="module-modal-head"><div><span>SECURE WORKSPACE</span><h2 id="module-form-title">{editing?"Update":"Create"} {definition.title.toLowerCase()}</h2></div><button className="icon-button" onClick={()=>setFormOpen(false)} aria-label="Close form"><X size={17}/></button></div>
      <form onSubmit={submit}><div className="module-form-grid">{(definition.fields??[]).map(field=><label key={field.name}>{field.label}{field.type==="textarea"?<textarea required={field.required} value={formValues[field.name]??""} onChange={e=>setFormValues(v=>({...v,[field.name]:e.target.value}))}/>:<input type={field.type??"text"} required={field.required} value={formValues[field.name]??""} onChange={e=>setFormValues(v=>({...v,[field.name]:e.target.value}))}/>}</label>)}</div>
        {saveMutation.isError&&<p className="module-form-error">The record could not be saved. Verify the fields and your access permissions.</p>}
        <div className="module-modal-actions"><button type="button" className="module-cancel" onClick={()=>setFormOpen(false)}>Cancel</button><button type="submit" className="module-create" disabled={saveMutation.isPending}>{saveMutation.isPending?"Saving…":editing?"Save changes":"Create record"}</button></div>
      </form></section></div>}
  </section>;
}
