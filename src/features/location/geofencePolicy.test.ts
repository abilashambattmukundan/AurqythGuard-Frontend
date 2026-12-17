import { describe,expect,it } from "vitest";
import { clampBreachThreshold,isBreachThresholdReached } from "./geofencePolicy";
describe("geofence alert policy",()=>{
 it("keeps configured thresholds between one and ten",()=>{expect(clampBreachThreshold(0)).toBe(1);expect(clampBreachThreshold(11)).toBe(10);expect(clampBreachThreshold(4.6)).toBe(5);});
 it("uses the configured breach count to determine alert activation",()=>{expect(isBreachThresholdReached(2,3)).toBe(false);expect(isBreachThresholdReached(3,3)).toBe(true);});
 it("uses a safe default for invalid thresholds",()=>{expect(clampBreachThreshold(Number.NaN)).toBe(3);expect(isBreachThresholdReached(2,Number.NaN)).toBe(false);});
});
