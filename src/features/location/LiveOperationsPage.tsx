import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, MapPin, RefreshCw, ShieldCheck, Users, Flame } from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import GeofenceAlertsPanel from "./GeofenceAlertsPanel";
import { api } from "../../lib/api";
interface LiveEmployee {employeeId:string;employeeName:string;branchName?:string;latitude:number;longitude:number;status:string;lastUpdatedAt:string;accuracyMeters?:number;}
interface HeatPoint {latitude:number;longitude:number;checkInCount:number;breachCount:number;intensity?:number;}
function parseRows<T>(value:unknown):T[]{if(Array.isArray(value))return value as T[];if(value&&typeof value==="object"){const d=value as {items?:unknown;data?:unknown;results?:unknown};for(const k of ["items","data","results"] as const)if(Array.isArray(d[k]))return d[k] as T[];}return [];}
export default function LiveOperationsPage(){
 const peopleQuery=useQuery({queryKey:["live-operations-map"],queryFn:async()=>{const r=await api.get("/locations/live");return parseRows<LiveEmployee>(r.data);},refetchInterval:30_000});
 const heatQuery=useQuery({queryKey:["locations-heatmap"],queryFn:async()=>{const r=await api.get("/locations/heatmap",{params:{windowMinutes:60}});return parseRows<HeatPoint>(r.data);},refetchInterval:60_000});
 const people=peopleQuery.data??[];const valid=people.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
 const heat=heatQuery.data??[];const validHeat=heat.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
 const center=useMemo<[number,number]>(()=>valid.length?[valid.reduce((s,p)=>s+p.latitude,0)/valid.length,valid.reduce((s,p)=>s+p.longitude,0)/valid.length]:validHeat.length?[validHeat.reduce((s,p)=>s+p.latitude,0)/validHeat.length,validHeat.reduce((s,p)=>s+p.longitude,0)/validHeat.length]:[20.5937,78.9629],[valid,validHeat]);
 const tileUrl=import.meta.env.VITE_MAP_TILE_URL||(import.meta.env.DEV?"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png":"");
 const onDuty=people.filter(p=>/accepted|active|on.?duty/i.test(p.status)).length;
 const breachTotal=heat.reduce((s,p)=>s+(Number(p.breachCount)||0),0);
 return <section className="live-operations-page">
 <div className="live-map-heading"><div><div className="module-kicker"><MapPin size={13}/> AUTHORIZED LIVE FIELD ACTIVITY</div><h1>Live operations<span>.</span></h1><p>Latest GPS attendance events visible to users with employee-read permission.</p></div><button className="module-refresh" onClick={()=>{peopleQuery.refetch();heatQuery.refetch();}} disabled={peopleQuery.isFetching||heatQuery.isFetching}><RefreshCw size={14}/> Refresh</button></div>
 <div className="live-map-stats"><div><Users size={16}/><strong>{people.length}</strong><span>Visible employees</span></div><div><ShieldCheck size={16}/><strong>{onDuty}</strong><span>Accepted location events</span></div><div><AlertTriangle size={16}/><strong>{breachTotal}</strong><span>Rejected events in last hour</span></div></div>
 <div className="live-map-layout"><div className="live-map-panel">
 {tileUrl?<MapContainer center={center} zoom={valid.length||validHeat.length?6:5} scrollWheelZoom zoomControl={false} className="live-map"><TileLayer attribution='&copy; OpenStreetMap contributors' url={tileUrl}/><ZoomControl position="bottomright"/>
 {validHeat.map((point,index)=>{const intensity=Math.min(1,Math.max(point.intensity??0,(point.checkInCount??0)/50,(point.breachCount??0)/10));const radius=12+Math.round(intensity*24);const color=point.breachCount>0?"#ff675f":intensity>.65?"#ffad55":"#51d8d4";return <CircleMarker key={"heat-"+index} center={[point.latitude,point.longitude]} radius={radius} pathOptions={{color,fillColor:color,fillOpacity:.2,opacity:.5,weight:1}}><Popup><strong>Aggregated activity area</strong><br/>Check-ins: {point.checkInCount}<br/>Rejected events: {point.breachCount}</Popup></CircleMarker>;})}
 {valid.map(person=><CircleMarker key={person.employeeId} center={[person.latitude,person.longitude]} radius={7} pathOptions={{color:/accepted|active/i.test(person.status)?"#55d6a4":"#e6b566",fillOpacity:.9,weight:2}}><Popup><strong>{person.employeeName}</strong><br/>{person.branchName??"Branch unavailable"}<br/>{person.status}<br/>Accuracy: {person.accuracyMeters??"—"} m<br/>Last event: {new Date(person.lastUpdatedAt).toLocaleString()}</Popup></CircleMarker>)}</MapContainer>:<div className="map-config-state"><MapPin size={24}/><strong>Map provider configuration required</strong><span>Set VITE_MAP_TILE_URL to an approved tile provider before production use.</span></div>}
 {peopleQuery.isLoading&&<div className="map-overlay">Loading authorized field locations…</div>}{peopleQuery.isError&&<div className="map-overlay map-error"><AlertTriangle size={15}/> Live location data could not be loaded.</div>}
 {!peopleQuery.isLoading&&!peopleQuery.isError&&valid.length===0&&<div className="map-empty"><MapPin size={17}/> No recent GPS attendance events are available for your permitted scope.</div>}
 </div><aside className="live-employee-list"><div className="live-list-head"><strong>Latest employee events</strong><span>{valid.length} employees</span></div>{peopleQuery.isLoading?<div className="platform-loading">Loading team…</div>:valid.length===0?<div className="platform-loading">No visible GPS events.</div>:valid.map(person=><div className="live-person" key={person.employeeId}><div className="live-person-avatar">{person.employeeName.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</div><div><strong>{person.employeeName}</strong><span>{person.branchName??"Branch not supplied"}</span><small>{new Date(person.lastUpdatedAt).toLocaleTimeString()}</small></div><i className={/accepted|active/i.test(person.status)?"live-green":"live-amber"}/></div>)}</aside></div>
 <div className="live-map-privacy"><ShieldCheck size={14}/> The live view uses the latest GPS attendance events from the previous 12 hours. Heatmap coordinates are rounded and aggregated; it does not stream continuous background location.</div>
 <GeofenceAlertsPanel/>
 <div className="territory-3d-card"><div className="territory-3d-heading"><div><div className="module-kicker"><Flame size={13}/> TERRITORY DENSITY MODEL</div><strong>Aggregated check-in & rejected-event hotspots</strong><p>Heatmap points are grouped by rounded coordinates and cover the last hour.</p></div><span>{validHeat.length} activity areas</span></div><div className="territory-3d-legend"><span><i className="heat-low"/> Check-in density</span><span><i className="heat-high"/> High activity</span><span><i className="heat-breach"/> Rejected events</span></div></div>
 {heatQuery.isError&&<div className="customer-action-error">Aggregated location heatmap could not be loaded.</div>}
 </section>;
}
