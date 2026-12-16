import { Activity, ArrowUpRight, Building2, CreditCard, Database, Globe2, Server, ShieldAlert, ShieldCheck, Users } from "lucide-react";

const cards=[["86","Active companies",Building2],["12,840","Registered employees",Users],["99.98%","Platform availability",Activity],["2.4M","Events processed",Database]] as const;
export default function PlatformPortal(){
 return <div className="platform-portal">
  <div className="platform-hero"><div><div className="platform-kicker"><Globe2 size={14}/> GLOBAL PLATFORM CONTROL</div><h1>Platform command <em>centre.</em></h1><p>Monitor tenant health, service reliability, security posture and platform usage.</p></div><span className="platform-live"><i/> ALL SYSTEMS OPERATIONAL</span></div>
  <div className="platform-stats">{cards.map(([value,label,Icon])=><div className="platform-stat" key={label}><div><Icon size={17}/></div><strong>{value}</strong><span>{label}</span><small><ArrowUpRight size={12}/> Live platform metric</small></div>)}</div>
  <div className="platform-grid"><section className="platform-card"><div className="platform-card-head"><div><h2>Tenant operations</h2><p>Company workspaces requiring platform attention</p></div><button>View all <ArrowUpRight size={13}/></button></div>
    {[["Nexora Industries","Business · 1,284 seats","Active","green"],["Northstar Services","Enterprise · 2,410 seats","Active","green"],["BluePeak Logistics","Professional · 620 seats","Payment review","amber"],["Vertex Field Systems","Business · 980 seats","Active","green"]].map(t=><div className="tenant-row" key={t[0]}><div className="tenant-logo"><Building2 size={16}/></div><div><strong>{t[0]}</strong><span>{t[1]}</span></div><i className={t[3]}>{t[2]}</i></div>)}
  </section><section className="platform-card"><div className="platform-card-head"><div><h2>Trust & infrastructure</h2><p>Platform-wide operational controls</p></div><ShieldCheck size={19}/></div>
    <div className="platform-control"><Server size={17}/><div><strong>API services</strong><span>Healthy · p95 latency 142 ms</span></div><i className="control-ok"/></div>
    <div className="platform-control"><Database size={17}/><div><strong>Data services</strong><span>Healthy · replication current</span></div><i className="control-ok"/></div>
    <div className="platform-control"><CreditCard size={17}/><div><strong>Billing pipeline</strong><span>2 accounts require review</span></div><i className="control-warn"/></div>
    <div className="platform-control"><ShieldAlert size={17}/><div><strong>Security events</strong><span>7 events in review queue</span></div><i className="control-warn"/></div>
  </section></div>
  <div className="platform-notice"><ShieldAlert size={17}/><div><strong>Security review queue</strong><span>Review platform alerts and tenant-level anomalies before taking administrative action.</span></div><button>Open security centre <ArrowUpRight size={13}/></button></div>
 </div>;
}
