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
}
export async function getDashboardOverview():Promise<DashboardOverview>{
 const response=await api.get<DashboardOverview>("/dashboard/overview");
 return response.data;
}
