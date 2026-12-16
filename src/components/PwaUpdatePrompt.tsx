import { useRegisterSW } from "virtual:pwa-register/react";
import { CheckCircle2, RefreshCw, X } from "lucide-react";

export default function PwaUpdatePrompt(){
 const {needRefresh:[needRefresh,setNeedRefresh],offlineReady:[offlineReady,setOfflineReady],updateServiceWorker}=useRegisterSW();
 if(!needRefresh&&!offlineReady)return null;
 return <div className="pwa-prompt" role="status">
  <div className="pwa-prompt-icon"><CheckCircle2 size={17}/></div>
  <div><strong>{needRefresh?"A new version is ready":"App ready for offline launch"}</strong><span>{needRefresh?"Refresh to apply the latest improvements.":"The app shell is available on this device."}</span></div>
  {needRefresh&&<button onClick={()=>updateServiceWorker(true)}><RefreshCw size={13}/> Refresh</button>}
  <button className="pwa-dismiss" onClick={()=>{setNeedRefresh(false);setOfflineReady(false);}} aria-label="Dismiss"><X size={14}/></button>
 </div>;
}
