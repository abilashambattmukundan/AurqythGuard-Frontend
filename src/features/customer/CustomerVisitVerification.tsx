import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Clock3, LoaderCircle, ShieldCheck, Smartphone, X } from "lucide-react";
import { api } from "../../lib/api";
import { isValidOtp } from "./verificationPolicy";

type DeliveryMethod = "email" | "sms";
type Challenge = { challengeId: string; maskedDestination: string; expiresAt: string; channel: DeliveryMethod };

function formatExpiry(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "a short time" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function CustomerVisitVerification({ visitId, employeeName, onClose, onVerified }: {
  visitId: string; employeeName: string; onClose: () => void; onVerified: () => void | Promise<void>;
}) {
  const [method, setMethod] = useState<DeliveryMethod>("email");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const requestOtp = useMutation({
    mutationFn: async () => (await api.post<Challenge>(`/customer/visits/${encodeURIComponent(visitId)}/verification/otp`, { channel: method })).data,
    onSuccess: result => { setChallenge(result); setCode(""); },
  });
  const verifyOtp = useMutation({
    mutationFn: async () => {
      if (!challenge || !isValidOtp(code)) throw new Error("Enter the six-digit verification code.");
      return (await api.post(`/customer/visits/${encodeURIComponent(visitId)}/verification/confirm-otp`, { challengeId: challenge.challengeId, code })).data;
    },
    onSuccess: () => { void onVerified(); },
  });
  const errorMessage = (error: unknown) => {
    if (error && typeof error === "object" && "response" in error) {
      const response = (error as { response?: { data?: { message?: string; title?: string; code?: string } } }).response;
      return response?.data?.message ?? response?.data?.title ?? "The verification service could not complete this request. Please try again.";
    }
    return error instanceof Error ? error.message : "Verification failed. Please try again.";
  };
  return <div className="module-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="module-modal customer-verification-modal" role="dialog" aria-modal="true" aria-labelledby="customer-verification-title">
      <div className="module-modal-head"><div><span>SECURE VISIT CONFIRMATION</span><h2 id="customer-verification-title">Verify this visit</h2></div><button className="icon-button" onClick={onClose} aria-label="Close verification"><X size={17}/></button></div>
      <p className="customer-action-context">Confirm the visit recorded by <strong>{employeeName || "your field representative"}</strong>. A single-use code will be sent to your verified customer contact.</p>
      {!challenge ? <>
        <div className="customer-verification-methods">
          <button className={method === "email" ? "selected" : ""} onClick={() => setMethod("email")}><ShieldCheck size={17}/><strong>Email OTP</strong><small>Send a code to your registered email</small></button>
          <button className={method === "sms" ? "selected" : ""} onClick={() => setMethod("sms")}><Smartphone size={17}/><strong>SMS OTP</strong><small>Send a code to your registered phone</small></button>
        </div>
        <button className="customer-confirm customer-verification-primary" disabled={requestOtp.isPending} onClick={() => requestOtp.mutate()}>{requestOtp.isPending ? <LoaderCircle size={15}/> : <ShieldCheck size={15}/>} Send one-time code</button>
      </> : <div className="customer-verification-code-panel">
        <div className="customer-verification-notice"><CheckCircle2 size={16}/> Code sent to {challenge.maskedDestination || `your registered ${method}`}.</div>
        <label className="customer-action-label">Six-digit one-time code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000"/></label>
        <div className="customer-verification-expiry"><Clock3 size={13}/> Code expires at {formatExpiry(challenge.expiresAt)}.</div>
        <div className="module-modal-actions"><button className="module-cancel" onClick={() => { setChallenge(null); setCode(""); }}>Back</button><button className="module-create" disabled={!isValidOtp(code) || verifyOtp.isPending} onClick={() => verifyOtp.mutate()}>{verifyOtp.isPending ? "Verifying…" : "Verify and confirm visit"}</button></div>
      </div>}
      {(requestOtp.isError || verifyOtp.isError) && <p className="customer-action-error" role="alert">{errorMessage(requestOtp.error ?? verifyOtp.error)}</p>}
      <div className="customer-verification-footnote"><ShieldCheck size={13}/> Verification codes are single-use and expire automatically. Do not share them with anyone.</div>
    </section>
  </div>;
}
