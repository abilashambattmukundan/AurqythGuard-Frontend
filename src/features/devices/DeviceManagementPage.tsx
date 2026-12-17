import { useQuery,useMutation,useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Fingerprint, Laptop, RefreshCw, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { api } from "../../lib/api";

type Device=Record<string,unknown>&{id:string;employeeName?:string;deviceId?:string;platform?:string;status?:string;lastSeenAt?:string};
function listOf(data:unknown):Device[]{if(Array.isArray(data))return data as Device[];if(data&&typeof data==="object"){const v=data as {items?:unknown;data?:unknown};if(Array.isArray(v.items))return v.items as Device[];if(Array.isArray(v.data))return v.data as Device[];}return [];}
function value(v:unknown){return v===undefined||v===null?"—":String(v);}
export default function DeviceManagementPage(){
 const client=useQueryClient();
 const query=useQuery({queryKey:["employee-devices"],queryFn:async()=>{const r=await api.get("/devices");return listOf(r.data);}});
 const action=useMutation({mutationFn:async(id:string)=>api.delete("/devices/"+encodeURIComponent(id)),onSuccess:()=>client.invalidateQueries({queryKey:["employee-devices"]})});
 const devices=query.data??[];
 return <section className="module-workspace"><div className="module-heading"><div><div className="module-kicker"><Fingerprint size={13}/> DEVICE TRUST & ACCESS CONTROL</div><h1>Employee devices<span>.</span></h1><p>Review registered devices and revoke compromised or lost device access.</p></div><button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button></div>
  <div className="device-security-note"><ShieldCheck size={16}/><span>Device revocation preserves historical attendance and employee records. The current API supports registration and revocation; approval and lost-device workflows are not exposed yet.</span></div>
  {query.isLoading?<div className="module-skeleton">{[1,2,3].map(n=><i key={n}/>)}</div>:query.isError?<div className="module-empty"><AlertTriangle size={20}/><h2>Device records unavailable</h2><p>Check the device security API and your access permissions.</p><button className="module-refresh" onClick={()=>query.refetch()}>Retry</button></div>:devices.length===0?<div className="module-empty"><Smartphone size={22}/><h2>No registered devices</h2><p>Registered employee devices will appear here.</p></div>:<div className="device-grid">{devices.map(device=>{const id=value(device.id);const deviceId=value(device.deviceId);const status=value(device.status);const active=/active/i.test(status);return <article className="device-card" key={id}><div className="device-card-head"><div className="device-icon">{/android|ios|mobile/i.test(value(device.platform))?<Smartphone size={19}/>:<Laptop size={19}/>}</div><span className={`device-status ${active?"trusted":"revoked"}`}>{status}</span></div><h3>{value(device.deviceId)}</h3><p>{value(device.employeeName??device.employeeId)}</p><div className="device-meta"><span>{value(device.platform)}</span><span>Last seen {value(device.lastSeenAt)}</span></div>
    {active&&<div className="device-actions"><button className="device-revoke" disabled={action.isPending} onClick={()=>{if(window.confirm("Revoke this device? The device will no longer be trusted."))action.mutate(deviceId);}}><XCircle size={13}/> Revoke device</button></div>}
  </article>;})}</div>}
  {action.isError&&<div className="customer-action-error">Device revocation failed. Verify your access permissions.</div>}{action.isSuccess&&<div className="customer-action-success">Device access revoked.</div>}
 </section>;
}
