import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Database, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { moduleRegistry } from "./moduleRegistry";

type RecordItem = Record<string, unknown>;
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
export default function ModuleWorkspace({moduleName}:{moduleName:string}) {
  const definition=moduleRegistry[moduleName];
  const [search,setSearch]=useState("");
  const query=useQuery({
    queryKey:["module-data",definition?.endpoint],
    queryFn:async()=>{if(!definition) return [];const response=await api.get(definition.endpoint);return normalizeRows(response.data);},
    enabled:Boolean(definition),
  });
  const rows=useMemo(()=>query.data?.filter(row=>JSON.stringify(row).toLowerCase().includes(search.toLowerCase()))??[],[query.data,search]);
  if(!definition)return <section className="module-workspace"><div className="module-empty"><AlertCircle size={22}/><h2>Module not configured</h2><p>This page is not part of the current navigation configuration.</p></div></section>;
  return <section className="module-workspace">
    <div className="module-heading"><div><div className="module-kicker"><ShieldCheck size={13}/> PERMISSION-SCOPED WORKSPACE</div><h1>{definition.title}<span>.</span></h1><p>{definition.description}</p></div><button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14} className={query.isFetching?"spin":""}/> Refresh data</button></div>
    <div className="module-toolbar"><div className="module-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={definition.searchPlaceholder}/></div><span><Database size={13}/> Live API connection</span></div>
    {query.isError?<div className="module-state module-error"><AlertCircle size={20}/><div><strong>Could not load {definition.title.toLowerCase()}</strong><p>The API request failed. Check the configured API base URL, authentication and service availability.</p><button onClick={()=>query.refetch()}>Try again <ArrowUpRight size={13}/></button></div></div>
    :query.isLoading?<div className="module-skeleton">{[1,2,3,4].map(n=><i key={n}/>)}</div>
    :rows.length===0?<div className="module-empty"><div className="module-empty-icon"><Database size={21}/></div><h2>{search?"No matching records":definition.emptyTitle}</h2><p>{search?"Try another search term.":definition.emptyDescription}</p><span>Data source: {definition.endpoint}</span></div>
    :<div className="module-table-wrap"><table className="module-table"><thead><tr>{definition.columns.map(col=><th key={col}>{col}</th>)}</tr></thead><tbody>{rows.map((row,index)=><tr key={String(row.id??row.key??index)}>{definition.columns.map((col,i)=>{const value=Object.values(row)[i];return <td key={col}>{displayValue(value)}</td>})}</tr>)}</tbody></table></div>}
    <div className="module-footnote"><ShieldCheck size={13}/> Access is enforced by the backend. Frontend navigation is not an authorization boundary.</div>
  </section>;
}
