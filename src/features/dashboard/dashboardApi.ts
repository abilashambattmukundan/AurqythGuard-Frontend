import { api } from "../../lib/api";

export interface DashboardMetric {
  label:string;
  value:string;
  change:string;
  tone:"positive"|"warning";
  icon:"users"|"badge-check"|"clock"|"shield-alert";
}
export interface DashboardActivity {
  initials:string;
  name:string;
  action:string;
  detail:string;
  time:string;
  status:string;
}
export interface DashboardTrend {day:string;visits:number;target:number}
export interface DashboardOverview {
  metrics:DashboardMetric[];
  activity:DashboardActivity[];
  trend:DashboardTrend[];
  summary?:{totalVisits:number;changePercent:number};
  teamPulse?:{score:number;onDuty:number;totalEmployees:number;approvedBreaks:number;awaitingCheckIn:number;statusLabel:string;description:string};
  attention?:{count:number;items:Array<{title:string;description:string;kind:"risk"|"attendance"|"finance"}>};
}
export async function getDashboardOverview():Promise<DashboardOverview>{
 const response=await api.get<DashboardOverview>("/dashboard/overview");
 return response.data;
}
