import { useEffect, useState } from "react";
import { BadgeCheck, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, FileCheck2, HelpCircle, MapPin, ShieldCheck } from "lucide-react";

export default function CustomerPortal({activeSection}:{activeSection:string}) {
  const [tab,setTab]=useState<"visits"|"locations"|"profile">("visits");
  useEffect(()=>{if(activeSection==="Business locations")setTab("locations");else if(activeSection==="Business profile")setTab("profile");else if(activeSection==="Visit history")setTab("visits");},[activeSection]);
  return <div className="customer-portal">
    <div className="customer-hero">
      <div><div className="customer-kicker"><ShieldCheck size={14}/> SECURE CUSTOMER SPACE</div><h1>Your business, <em>verified.</em></h1><p>Review field visits, confirm service activity and keep your business details up to date.</p></div>
      <div className="customer-verified"><BadgeCheck size={19}/><span><strong>Business verified</strong><small>Identity confirmed</small></span></div>
    </div>
    <div className="customer-stats">
      <div><span>Confirmed visits</span><strong>18</strong><small><CheckCircle2 size={12}/> This month</small></div>
      <div><span>Awaiting confirmation</span><strong>02</strong><small className="customer-warn"><Clock3 size={12}/> Your action needed</small></div>
      <div><span>Registered locations</span><strong>06</strong><small><Building2 size={12}/> All active</small></div>
    </div>
    <div className="customer-tabs">{(["visits","locations","profile"] as const).map(t=><button className={tab===t?"selected":""} onClick={()=>setTab(t)} key={t}>{t==="visits"?"Visit history":t==="locations"?"Business locations":"Business profile"}</button>)}</div>
    {tab==="visits"&&<section className="customer-card"><div className="customer-card-head"><div><h2>Recent field visits</h2><p>Confirm that a visit took place at your business.</p></div><button className="customer-outline"><CalendarDays size={14}/> All visits</button></div>
      {[["17 Dec 2026 · 10:42 AM","Aarav Kumar","Quarterly account review","Awaiting confirmation","pending"],["16 Dec 2026 · 02:15 PM","Sara Mathew","Product and service follow-up","Visit confirmed","done"],["12 Dec 2026 · 11:08 AM","Rohan Nair","Business onboarding","Visit confirmed","done"]].map((v,i)=><div className="customer-visit" key={v[0]}><div className="customer-visit-icon"><MapPin size={17}/></div><div className="customer-visit-main"><strong>{v[1]}</strong><span>{v[2]}</span><small>{v[0]}</small></div><span className={`customer-status ${v[4]}`}>{v[3]}</span>{i===0&&<button className="customer-confirm" onClick={()=>setTab("profile")}>Review <ChevronRight size={13}/></button>}</div>)}
    </section>}
    {tab==="locations"&&<section className="customer-card"><h2>Your business locations</h2><p>Locations registered for field-service verification.</p><div className="customer-location"><Building2 size={19}/><div><strong>Nexora Industries · Head Office</strong><span>Calicut, Kerala · Primary location</span></div><BadgeCheck size={17}/></div><div className="customer-location"><Building2 size={19}/><div><strong>Nexora Industries · Warehouse</strong><span>Kochi, Kerala</span></div><BadgeCheck size={17}/></div></section>}
    {tab==="profile"&&<section className="customer-card"><h2>Business verification profile</h2><p>Contact your account administrator to request changes to verified business details.</p><div className="customer-location"><FileCheck2 size={19}/><div><strong>Nexora Industries Pvt. Ltd.</strong><span>Verification status: Active · Customer reference CU-1048</span></div><BadgeCheck size={17}/></div><button className="customer-outline"><HelpCircle size={14}/> Request a profile correction</button></section>}
    <div className="customer-footnote"><ShieldCheck size={14}/> Your confirmation is recorded with an audit trail. Visit confirmation does not rely on a single signal alone.</div>
  </div>;
}
