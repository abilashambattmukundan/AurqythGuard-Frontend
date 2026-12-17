// Clearly labelled presentation fixtures for local UI preview only.
// Production business records must be loaded from versioned backend APIs.
export const demoMetrics = [
  { label: "Active field team", value: "1,284", change: "+8.2%", tone: "positive", icon: "users" },
  { label: "Verified visits", value: "8,492", change: "+12.4%", tone: "positive", icon: "badge-check" },
  { label: "Attendance rate", value: "96.8%", change: "+2.1%", tone: "positive", icon: "clock" },
  { label: "Review required", value: "23", change: "Needs attention", tone: "warning", icon: "shield-alert" },
] as const;

export const demoActivity = [
  { initials: "AK", name: "Aarav Kumar", action: "Visit verified", detail: "North Zone · Customer #CU-1048", time: "2 min ago", status: "Verified" },
  { initials: "SM", name: "Sara Mathew", action: "Attendance checked in", detail: "Central Branch · Field team", time: "8 min ago", status: "On duty" },
  { initials: "RN", name: "Rohan Nair", action: "Evidence submitted", detail: "West Zone · Visit #VS-2281", time: "14 min ago", status: "In review" },
  { initials: "FA", name: "Fatima Ali", action: "Expense submitted", detail: "South Branch · ₹1,850", time: "26 min ago", status: "Pending" },
];

export const demoTrend = [
  { day: "Mon", visits: 820, target: 760 },
  { day: "Tue", visits: 940, target: 800 },
  { day: "Wed", visits: 870, target: 820 },
  { day: "Thu", visits: 1120, target: 900 },
  { day: "Fri", visits: 980, target: 920 },
  { day: "Sat", visits: 1240, target: 980 },
  { day: "Sun", visits: 1080, target: 900 },
];

export const demoAttention = {
  count: 7,
  items: [
    { title: "Visit verification review", description: "3 records require an auditor decision", kind: "risk" },
    { title: "Attendance exceptions", description: "2 late check-ins need manager review", kind: "attendance" },
    { title: "Expense approvals", description: "2 claims are awaiting finance", kind: "finance" },
  ],
} as const;
