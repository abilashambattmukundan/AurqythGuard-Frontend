import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, Building2, Database, Globe2, Server, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { platformApi } from "../../lib/platformApi";

type Row=Record<string,unknown>;
function rowsOf(value:unknown):Row[]{if(Array.isArray(value))return value as Row[];if(value&&typeof value==="object"){const v=value as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as Row[];if(Array.isArray(v.data))return v.data as Row[];}return [];}
function valueOf(value:unknown,key:string):string{if(!value||typeof value!=="object")return "—";const v=(value as Row)[key];return v===undefined||v===null?"—":String(v);}
const cardConfig=[["activeCompanies","Active companies",Building2],["registeredEmployees","Registered employees",Users],["availability","Platform availability",Activity],["eventsProcessed","Events processed",Database]] as const;
export default function PlatformPortal({onNavigate}:{onNavigate:(page:string)=>void}){
 const overview=useQuery({queryKey:["platform-overview"],queryFn:async()=>{const r=await platformApi.get("/platform/overview");return r.data;}});
 const tenants=useQuery({queryKey:["platform-tenants-preview"],queryFn:async()=>{const r=await platformApi.get("/platform/tenants",{params:{limit:4,sort:"updatedAt:desc"}});return rowsOf(r.data);}});
 const health=useQuery({queryKey:["platform-health"],queryFn:async()=>{const r=await platformApi.get("/platform/health");return rowsOf(r.data);}});
 const tenantRows=tenants.data??[];
 const healthRows=health.data??[];
 const overviewData=(overview.data??{}) as Row;
 return <div className="platform-portal">
  <div className="platform-hero"><div><div className="platform-kicker"><Globe2 size={14}/> GLOBAL PLATFORM CONTROL</div><h1>Platform command <em>centre.</em></h1><p>Monitor tenant health, service reliability, security posture and platform usage.</p></div><span className="platform-live"><i/> {overview.isError?"STATUS UNAVAILABLE":"PLATFORM STATUS"}</span></div>
  <div className="platform-stats">{cardConfig.map(([key,label,Icon])=><div className="platform-stat" key={key}><div><Icon size={17}/></div><strong>{overview.isLoading?"…":valueOf(overviewData,key)}</strong><span>{label}</span><small><ArrowUpRight size={12}/> Live platform metric</small></div>)}</div>
  <div className="platform-grid"><section className="platform-card"><div className="platform-card-head"><div><h2>Tenant operations</h2><p>Company workspaces and current subscription state</p></div><button onClick={()=>onNavigate("Companies")}>Manage tenants <ArrowUpRight size={13}/></button></div>
    {tenants.isLoading?<div className="platform-loading">Loading tenant records…</div>:tenantRows.length===0?<div className="platform-loading">No tenant records are currently available.</div>:tenantRows.map((tenant,index)=><div className="tenant-row" key={String(tenant.id??index)}><div className="tenant-logo"><Building2 size={16}/></div><div><strong>{valueOf(tenant,"name")}</strong><span>{valueOf(tenant,"planName")} · {valueOf(tenant,"employeeCount")} employees</span></div><i className={/active/i.test(valueOf(tenant,"status"))?"green":"amber"}>{valueOf(tenant,"status")}</i></div>)}
  </section><section className="platform-card"><div className="platform-card-head"><div><h2>Trust & infrastructure</h2><p>Platform-wide operational controls</p></div><ShieldCheck size={19}/></div>
    {health.isLoading?<div className="platform-loading">Loading service health…</div>:healthRows.length===0?<div className="platform-loading">Service health data is not available.</div>:healthRows.map((service,index)=><div className="platform-control" key={String(service.id??index)}><Server size={17}/><div><strong>{valueOf(service,"name")}</strong><span>{valueOf(service,"status")} · {valueOf(service,"description")}</span></div><i className={/healthy|operational/i.test(valueOf(service,"status"))?"control-ok":"control-warn"}/></div>)}
  </section></div>
  <div className="platform-notice"><ShieldAlert size={17}/><div><strong>Security and audit review</strong><span>Review platform alerts and tenant-level anomalies before taking administrative action.</span></div><button onClick={()=>onNavigate("Security centre")}>Open security centre <ArrowUpRight size={13}/></button></div>
 </div>;
}
