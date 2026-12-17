export function clampBreachThreshold(value:number):number {
 if(!Number.isFinite(value))return 3;
 return Math.min(10,Math.max(1,Math.round(value)));
}
export function isBreachThresholdReached(breachCount:number,threshold:number):boolean {
 return Number.isFinite(breachCount)&&breachCount>=clampBreachThreshold(threshold);
}
