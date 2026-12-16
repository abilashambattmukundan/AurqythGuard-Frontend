import { api } from "../../lib/api";

export interface NotificationItem {
  id:string;
  title:string;
  message:string;
  createdAt:string;
  severity:"info"|"warning"|"success"|"critical";
  read:boolean;
}
export async function getNotifications():Promise<NotificationItem[]>{
 const response=await api.get("/notifications",{params:{limit:5,sort:"createdAt:desc"}});
 const payload=response.data as {items?:NotificationItem[];data?:NotificationItem[]}|NotificationItem[];
 if(Array.isArray(payload))return payload;
 return payload.items??payload.data??[];
}
