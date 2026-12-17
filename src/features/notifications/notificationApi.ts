import { api } from "../../lib/api";

export interface NotificationItem {
  id:string;
  title:string;
  message:string;
  createdAt:string;
  severity:"info"|"warning"|"success"|"critical";
  read:boolean;
}

// The current backend does not expose a user notification feed. Do not issue
// requests to a non-existent route or replace live data with fabricated items.
export async function getNotifications():Promise<NotificationItem[]> {
  return [];
}
