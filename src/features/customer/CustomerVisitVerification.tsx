import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock3, Copy, LoaderCircle, QrCode, ShieldCheck, Smartphone, X } from "lucide-react";
import { api } from "../../lib/api";
import { isSupportedQrImage, isValidOtp } from "./verificationPolicy";

type DeliveryMethod = "email" | "sms";
type Challenge = {
  challengeId: string;
  maskedDestination: string;
  expiresAt: string;
  resendAvailableAt?: string;
};
type QrChallenge = {
  challengeId: string;
  qrCodeDataUrl: string;
  expiresAt: string;
};
type QrChallengeStatus = { status: "pending" | "consumed" | "expired" | "revoked" };

function formatExpiry(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "a short time" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function CustomerVisitVerification({
  visitId,
  employeeName,
  onClose,
  onVerified,
}: {
  visitId: string;
  employeeName: string;
  onClose: () => void;
  onVerified: () => void | Promise<void>;
}) {
  const [method, setMethod] = useState<DeliveryMethod>("email");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [qrChallenge, setQrChallenge] = useState<QrChallenge | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const requestOtp = useMutation({
    mutationFn: async () => {
      const response = await api.post<Challenge>(`/customer/visits/${encodeURIComponent(visitId)}/verification-challenges`, { method });
      return response.data;
    },
    onSuccess: (result) => { setChallenge(result); setQrChallenge(null); setCode(""); },
  });

  const requestQr = useMutation({
    mutationFn: async () => {
      const response = await api.post<QrChallenge>(`/customer/visits/${encodeURIComponent(visitId)}/verification-challenges/qr`);
      return response.data;
    },
    onSuccess: (result) => { setQrChallenge(result); setChallenge(null); },
  });

  const qrStatusQuery = useQuery({
    queryKey: ["customer-visit-qr-status", visitId, qrChallenge?.challengeId],
    queryFn: async () => {
      const response = await api.get<QrChallengeStatus>(`/customer/visits/${encodeURIComponent(visitId)}/verification-challenges/${encodeURIComponent(qrChallenge!.challengeId)}`);
      return response.data;
    },
    enabled: Boolean(qrChallenge),
    refetchInterval: (query) => query.state.data?.status === "pending" ? 5_000 : false,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (qrStatusQuery.data?.status === "consumed") void onVerified();
  }, [qrStatusQuery.data?.status, onVerified]);

  const verifyOtp = useMutation({
    mutationFn: async () => {
      if (!challenge || !isValidOtp(code)) throw new Error("Enter the six-digit verification code.");
      await api.post(`/customer/visits/${encodeURIComponent(visitId)}/verification-challenges/${encodeURIComponent(challenge.challengeId)}/confirm`, { code });
    },
    onSuccess: () => { void onVerified(); },
  });

  const errorMessage = (error: unknown) => {
    if (error && typeof error === "object" && "response" in error) {
      const response = (error as { response?: { data?: { message?: string; title?: string } } }).response;
      return response?.data?.message ?? response?.data?.title ?? "The verification service could not complete this request. Please try again.";
    }
    return error instanceof Error ? error.message : "Verification failed. Please try again.";
  };

  const copyQrPayload = async () => {
    if (!qrChallenge) return;
    try {
      await navigator.clipboard.writeText(qrChallenge.challengeId);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return <div className="module-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="module-modal customer-verification-modal" role="dialog" aria-modal="true" aria-labelledby="customer-verification-title">
      <div className="module-modal-head"><div><span>SECURE VISIT CONFIRMATION</span><h2 id="customer-verification-title">Verify this visit</h2></div><button className="icon-button" onClick={onClose} aria-label="Close verification"><X size={17}/></button></div>
      <p className="customer-action-context">Confirm the visit recorded by <strong>{employeeName || "your field representative"}</strong>. Use a one-time code or a time-limited QR challenge.</p>
      {!challenge && !qrChallenge && <>
        <div className="customer-verification-methods">
          <button className={method === "email" ? "selected" : ""} onClick={() => setMethod("email")}><ShieldCheck size={17}/><strong>Email OTP</strong><small>Send a code to your registered email</small></button>
          <button className={method === "sms" ? "selected" : ""} onClick={() => setMethod("sms")}><Smartphone size={17}/><strong>SMS OTP</strong><small>Send a code to your registered phone</small></button>
        </div>
        <button className="customer-confirm customer-verification-primary" disabled={requestOtp.isPending || requestQr.isPending} onClick={() => requestOtp.mutate()}>{requestOtp.isPending ? <LoaderCircle size={15}/> : <ShieldCheck size={15}/>} Send one-time code</button>
        <div className="customer-verification-divider"><span>OR</span></div>
        <button className="customer-outline customer-verification-qr-button" disabled={requestOtp.isPending || requestQr.isPending} onClick={() => requestQr.mutate()}><QrCode size={16}/> Generate a temporary QR challenge</button>
      </>}
      {challenge && <div className="customer-verification-code-panel">
        <div className="customer-verification-notice"><CheckCircle2 size={16}/> Code requested for {challenge.maskedDestination || `your registered ${method}`}.</div>
        <label className="customer-action-label">Six-digit one-time code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000"/></label>
        <div className="customer-verification-expiry"><Clock3 size={13}/> Code expires at {formatExpiry(challenge.expiresAt)}.</div>
        <div className="module-modal-actions"><button className="module-cancel" onClick={() => { setChallenge(null); setCode(""); }}>Back</button><button className="module-create" disabled={!isValidOtp(code) || verifyOtp.isPending} onClick={() => verifyOtp.mutate()}>{verifyOtp.isPending ? "Verifying…" : "Verify and confirm visit"}</button></div>
      </div>}
      {qrChallenge && <div className="customer-verification-qr-panel">
        <div className="customer-verification-notice"><CheckCircle2 size={16}/> Temporary QR challenge generated.</div>
        {isSupportedQrImage(qrChallenge.qrCodeDataUrl) ? <img src={qrChallenge.qrCodeDataUrl} alt="Temporary visit verification QR code"/> : <div className="customer-action-error">The verification service returned an unsupported QR image. Please request a new challenge.</div>}
        <div className="customer-verification-expiry"><Clock3 size={13}/> QR expires at {formatExpiry(qrChallenge.expiresAt)}. It can be used only once. {qrStatusQuery.data?.status === "expired" ? "This challenge has expired." : qrStatusQuery.data?.status === "revoked" ? "This challenge is no longer valid." : "Waiting for the field representative to scan…"}</div>
        <button className="customer-outline" onClick={copyQrPayload}><Copy size={14}/>{copied ? "Challenge reference copied" : "Copy challenge reference"}</button>
        <button className="module-cancel" onClick={() => setQrChallenge(null)}>Generate another challenge</button>
      </div>}
      {(requestOtp.isError || requestQr.isError || verifyOtp.isError) && <p className="customer-action-error" role="alert">{errorMessage(requestOtp.error ?? requestQr.error ?? verifyOtp.error)}</p>}
      <div className="customer-verification-footnote"><ShieldCheck size={13}/> Verification codes and QR challenges are single-use and expire automatically. Do not share them with anyone.</div>
    </section>
  </div>;
}
