import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, Clock3, MapPin, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../../lib/api";

interface LiveEmployee {
 id:string;
 employeeName:string;
 branchName?:string;
 latitude:number;
 longitude:number;
 status:string;
 lastUpdatedAt:string;
 accuracyMeters?:number;
}
function parseEmployees(value:unknown):LiveEmployee[]{
 if(Array.isArray(value))return value as LiveEmployee[];
 if(value&&typeof value==="object"){const data=value as {items?:unknown;data?:unknown};if(Array.isArray(data.items))return data.items as LiveEmployee[];if(Array.isArray(data.data))return data.data as LiveEmployee[];}
 return [];
}
export default function LiveOperationsPage(){
 const query=useQuery({queryKey:["live-operations-map"],queryFn:async()=>{const r=await api.get("/locations/live");return parseEmployees(r.data);},refetchInterval:30_000});
 const people=query.data??[];
 const valid=people.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
 const center=useMemo<[number,number]>(()=>valid.length?[valid.reduce((s,p)=>s+p.latitude,0)/valid.length,valid.reduce((s,p)=>s+p.longitude,0)/valid.length]:[20.5937,78.9629],[valid]);
 const tileUrl=import.meta.env.VITE_MAP_TILE_URL||(import.meta.env.DEV?"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png":"");
 const onDuty=people.filter(p=>/active|on.?duty/i.test(p.status)).length;
 return <section className="live-operations-page">
  <div className="live-map-heading"><div><div className="module-kicker"><MapPin size={13}/> AUTHORIZED LIVE FIELD ACTIVITY</div><h1>Live operations<span>.</span></h1><p>Location visibility is limited to active, authorized work windows and the viewer's permissions.</p></div><button className="module-refresh" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button></div>
  <div className="live-map-stats"><div><Users size={16}/><strong>{people.length}</strong><span>Visible employees</span></div><div><ShieldCheck size={16}/><strong>{onDuty}</strong><span>On duty</span></div><div><Clock3 size={16}/><strong>30 sec</strong><span>Refresh interval</span></div></div>
  <div className="live-map-layout"><div className="live-map-panel">
    {tileUrl?<MapContainer center={center} zoom={valid.length?6:5} scrollWheelZoom zoomControl={false} className="live-map"><TileLayer attribution='&copy; OpenStreetMap contributors' url={tileUrl}/><ZoomControl position="bottomright"/>{valid.map(person=><CircleMarker key={person.id} center={[person.latitude,person.longitude]} radius={8} pathOptions={{color:/active|on.?duty/i.test(person.status)?"#55d6a4":"#e6b566",fillOpacity:.85,weight:2}}><Popup><strong>{person.employeeName}</strong><br/>{person.branchName??"Branch unavailable"}<br/>{person.status}<br/>Accuracy: {person.accuracyMeters??"—"} m</Popup></CircleMarker>)}</MapContainer>:<div className="map-config-state"><MapPin size={24}/><strong>Map provider configuration required</strong><span>Set VITE_MAP_TILE_URL to an approved tile provider before production use.</span></div>}
    {query.isLoading&&<div className="map-overlay">Loading authorized field locations…</div>}
    {query.isError&&<div className="map-overlay map-error"><CircleAlert size={15}/> Live location data could not be loaded.</div>}
    {!query.isLoading&&!query.isError&&valid.length===0&&<div className="map-empty"><MapPin size={17}/> No active location points are available for your permitted scope.</div>}
  </div><aside className="live-employee-list"><div className="live-list-head"><strong>Field team</strong><span>{valid.length} locations</span></div>{query.isLoading?<div className="platform-loading">Loading team…</div>:valid.length===0?<div className="platform-loading">No visible team locations.</div>:valid.map(person=><div className="live-person" key={person.id}><div className="live-person-avatar">{person.employeeName.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div><div><strong>{person.employeeName}</strong><span>{person.branchName??"Branch not supplied"}</span><small>{new Date(person.lastUpdatedAt).toLocaleTimeString()}</small></div><i className={/active|on.?duty/i.test(person.status)?"live-green":"live-amber"}/></div>)}</aside></div>
  <div className="live-map-privacy"><ShieldCheck size={14}/> The map shows only location events authorized by the employee's disclosed schedule. Out-of-window tracking is not supported.</div>
 </section>;
}
