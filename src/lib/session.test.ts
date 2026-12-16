import { describe, expect, it } from "vitest";
import { sessionSchema } from "./session";

describe("sessionSchema",()=>{
  it("accepts a valid company session",()=>{
    const result=sessionSchema.safeParse({id:"u-1",displayName:"Alex Morgan",email:"alex@example.com",role:"Company Admin",tenantId:"t-1",permissions:["employees.read"]});
    expect(result.success).toBe(true);
  });
  it("accepts customer and platform identities",()=>{
    expect(sessionSchema.safeParse({id:"c-1",displayName:"Customer User",email:"customer@example.com",role:"Customer",permissions:[]}).success).toBe(true);
    expect(sessionSchema.safeParse({id:"s-1",displayName:"Platform Admin",email:"admin@example.com",role:"FieldGuard Super Admin",permissions:["platform.read"]}).success).toBe(true);
  });
  it("rejects unknown roles and malformed email addresses",()=>{
    expect(sessionSchema.safeParse({id:"u-1",displayName:"User",email:"not-an-email",role:"Unknown",permissions:[]}).success).toBe(false);
  });
});
