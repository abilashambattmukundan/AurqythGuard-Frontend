import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { api, clearAccessToken, setAccessToken } from "../../lib/api";
import { getCurrentSession, type ValidatedSession } from "../../lib/session";

export default function CustomerAccessForm({ onSuccess }: { onSuccess: (session: ValidatedSession) => void }) {
  const [tenantCode, setTenantCode] = useState("");
  const [customerCode, setCustomerCode] = useState("");
  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [code, setCode] = useState("");
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError(""); setInfo("");
    try {
      await api.post("/customer-access/request-otp", {
        tenantCode: tenantCode.trim(), customerCode: customerCode.trim(), channel,
      });
      setRequested(true);
      setInfo("If these details match an active customer account, a one-time code has been sent. Check the selected contact method.");
    } catch {
      setError("The request could not be processed. Please try again later.");
    } finally { setBusy(false); }
  };

  const verify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await api.post("/customer-access/confirm-otp", {
        tenantCode: tenantCode.trim(), customerCode: customerCode.trim(), channel, code,
      });
      const token = response.data?.accessToken;
      if (typeof token !== "string" || !token) throw new Error("Missing customer access token.");
      setAccessToken(token);
      const session = await getCurrentSession();
      onSuccess(session);
    } catch {
      clearAccessToken();
      setError("The code is invalid or expired, or the customer account could not be verified.");
    } finally { setBusy(false); }
  };

  return <section className="auth-card">
    <div className="auth-card-head"><span>CUSTOMER ACCESS</span><h2>Verify your business account</h2><p>Use the organisation and customer reference provided by your service team.</p></div>
    <form onSubmit={requested ? verify : requestCode}>
      <label htmlFor="customer-tenant">Tenant code</label>
      <input id="customer-tenant" required autoComplete="organization" value={tenantCode} onChange={e => setTenantCode(e.target.value.toUpperCase())} placeholder="COMPANY"/>
      <label htmlFor="customer-reference">Customer code</label>
      <input id="customer-reference" required value={customerCode} onChange={e => setCustomerCode(e.target.value.toUpperCase())} placeholder="CUSTOMER-001"/>
      <label htmlFor="customer-channel">Send verification code by</label>
      <select id="customer-channel" value={channel} onChange={e => setChannel(e.target.value as "email" | "sms")} disabled={requested}>
        <option value="email">Registered email</option><option value="sms">Registered mobile</option>
      </select>
      {requested && <><label htmlFor="customer-otp">Six-digit verification code</label><input id="customer-otp" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\\D/g, "").slice(0, 6))} placeholder="000000"/></>}
      {info && <div className="auth-secure" role="status">{info}</div>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="auth-submit" disabled={busy || (requested && code.length !== 6)}>{busy ? "Please wait…" : requested ? "Verify and enter portal" : "Send one-time code"} <ArrowRight size={16}/></button>
    </form>
    {requested && <button type="button" className="text-link" onClick={() => { setRequested(false); setCode(""); setInfo(""); setError(""); }}>Change details / request another code</button>}
    <div className="auth-secure"><ShieldCheck size={14}/> One-time verification · Customer data is account-scoped</div>
  </section>;
}
