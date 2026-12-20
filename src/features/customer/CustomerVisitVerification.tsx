import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, CheckCircle2, Clock3, LoaderCircle, ShieldCheck, Smartphone, X } from "lucide-react";
import { api } from "../../lib/api";
import { isValidOtp } from "./verificationPolicy";

type DeliveryMethod = "email" | "sms";
type Challenge = { challengeId: string; maskedDestination: string; expiresAt: string; channel: DeliveryMethod };
type QrPayload = { challengeId: string; visitId: string; token: string };
type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type BarcodeDetectorConstructor = new (options?: { formats: string[] }) => BarcodeDetectorLike;

function formatExpiry(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "a short time" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function parseQrPayload(raw: string, expectedVisitId: string): QrPayload {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("This QR code is not a valid visit-verification code."); }
  if (!value || typeof value !== "object") throw new Error("Invalid QR payload.");
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.challengeId !== "string" || typeof candidate.visitId !== "string" || typeof candidate.token !== "string" ||
      candidate.visitId !== expectedVisitId || candidate.challengeId.length > 64 || candidate.token.length > 256) {
    throw new Error("This QR code does not belong to the selected visit.");
  }
  return { challengeId: candidate.challengeId, visitId: candidate.visitId, token: candidate.token };
}

export default function CustomerVisitVerification({ visitId, employeeName, onClose, onVerified }: {
  visitId: string; employeeName: string; onClose: () => void; onVerified: () => void | Promise<void>;
}) {
  const [mode, setMode] = useState<"otp" | "qr">("otp");
  const [method, setMethod] = useState<DeliveryMethod>("email");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const [qrText, setQrText] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [qrError, setQrError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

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
  const verifyQr = useMutation({
    mutationFn: async (raw: string) => {
      const payload = parseQrPayload(raw, visitId);
      return (await api.post(`/customer/visits/${encodeURIComponent(visitId)}/verification/confirm-qr`, {
        challengeId: payload.challengeId, token: payload.token,
      })).data;
    },
    onSuccess: () => { stopCamera(); void onVerified(); },
    onError: error => setQrError(error instanceof Error ? error.message : "QR verification failed. Please try again."),
  });

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;
    let cancelled = false;
    let frame = 0;
    const scan = async () => {
      if (cancelled || !videoRef.current) return;
      const Detector = (globalThis as typeof globalThis & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
      if (!Detector) {
        setCameraError("This browser does not support built-in QR scanning. Paste the QR payload below instead.");
        stopCamera();
        return;
      }
      try {
        const detector = new Detector({ formats: ["qr_code"] });
        const results = await detector.detect(videoRef.current);
        if (!cancelled && results[0]?.rawValue) {
          setQrText(results[0].rawValue);
          stopCamera();
          verifyQr.mutate(results[0].rawValue);
          return;
        }
      } catch {
        if (!cancelled) setCameraError("Camera scanning failed. Check camera permission or paste the QR payload.");
      }
      if (!cancelled) frame = requestAnimationFrame(scan);
    };
    frame = requestAnimationFrame(scan);
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [cameraActive]);

  const startCamera = async () => {
    setCameraError("");
    setQrError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access requires a supported browser on HTTPS. Paste the QR payload instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
      } else {
        stream.getTracks().forEach(track => track.stop());
      }
    } catch {
      setCameraError("Camera permission was denied or the camera is unavailable. You can paste the QR payload instead.");
    }
  };

  const errorMessage = (error: unknown) => {
    if (error && typeof error === "object" && "response" in error) {
      const response = (error as { response?: { data?: { message?: string; title?: string; code?: string } } }).response;
      return response?.data?.message ?? response?.data?.title ?? "The verification service could not complete this request. Please try again.";
    }
    return error instanceof Error ? error.message : "Verification failed. Please try again.";
  };

  return <div className="module-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) { stopCamera(); onClose(); } }}>
    <section className="module-modal customer-verification-modal" role="dialog" aria-modal="true" aria-labelledby="customer-verification-title">
      <div className="module-modal-head"><div><span>SECURE VISIT CONFIRMATION</span><h2 id="customer-verification-title">Verify this visit</h2></div><button className="icon-button" onClick={() => { stopCamera(); onClose(); }} aria-label="Close verification"><X size={17}/></button></div>
      <p className="customer-action-context">Confirm the visit recorded by <strong>{employeeName || "your field representative"}</strong>. Verification is single-use and scoped to this visit.</p>
      <div className="customer-verification-methods">
        <button className={mode === "otp" ? "selected" : ""} onClick={() => { stopCamera(); setMode("otp"); setQrError(""); }}><ShieldCheck size={17}/><strong>Email / SMS OTP</strong><small>Receive a one-time code</small></button>
        <button className={mode === "qr" ? "selected" : ""} onClick={() => { setMode("qr"); setQrError(""); }}><Camera size={17}/><strong>Scan visit QR</strong><small>Scan the code from your representative</small></button>
      </div>
      {mode === "otp" ? !challenge ? <>
        <div className="customer-verification-methods">
          <button className={method === "email" ? "selected" : ""} onClick={() => setMethod("email")}><ShieldCheck size={17}/><strong>Email OTP</strong><small>Send to registered email</small></button>
          <button className={method === "sms" ? "selected" : ""} onClick={() => setMethod("sms")}><Smartphone size={17}/><strong>SMS OTP</strong><small>Send to registered phone</small></button>
        </div>
        <button className="customer-confirm customer-verification-primary" disabled={requestOtp.isPending} onClick={() => requestOtp.mutate()}>{requestOtp.isPending ? <LoaderCircle size={15}/> : <ShieldCheck size={15}/>} Send one-time code</button>
      </> : <div className="customer-verification-code-panel">
        <div className="customer-verification-notice"><CheckCircle2 size={16}/> Code sent to {challenge.maskedDestination || `your registered ${method}`}.</div>
        <label className="customer-action-label">Six-digit one-time code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000"/></label>
        <div className="customer-verification-expiry"><Clock3 size={13}/> Code expires at {formatExpiry(challenge.expiresAt)}.</div>
        <div className="module-modal-actions"><button className="module-cancel" onClick={() => { setChallenge(null); setCode(""); }}>Back</button><button className="module-create" disabled={!isValidOtp(code) || verifyOtp.isPending} onClick={() => verifyOtp.mutate()}>{verifyOtp.isPending ? "Verifying…" : "Verify and confirm visit"}</button></div>
      </div> : <div className="customer-verification-code-panel">
        <button className="customer-confirm customer-verification-primary" disabled={cameraActive || verifyQr.isPending} onClick={() => void startCamera()}><Camera size={15}/> {cameraActive ? "Camera active" : "Open camera scanner"}</button>
        <video ref={videoRef} autoPlay muted playsInline aria-label="QR code camera preview" style={{ display: cameraActive ? "block" : "none", width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 12, marginTop: 12 }}/>
        <label className="customer-action-label">Or paste QR payload<textarea value={qrText} onChange={event => setQrText(event.target.value)} rows={3} placeholder='{"challengeId":"…","visitId":"…","token":"…"}'/></label>
        <button className="module-create" disabled={!qrText.trim() || verifyQr.isPending} onClick={() => verifyQr.mutate(qrText)}>{verifyQr.isPending ? "Verifying…" : "Verify QR code"}</button>
        {cameraError && <p className="customer-action-error" role="alert">{cameraError}</p>}
        {qrError && <p className="customer-action-error" role="alert">{qrError}</p>}
      </div>}
      {(requestOtp.isError || verifyOtp.isError) && <p className="customer-action-error" role="alert">{errorMessage(requestOtp.error ?? verifyOtp.error)}</p>}
      <div className="customer-verification-footnote"><ShieldCheck size={13}/> QR and OTP challenges expire automatically and cannot be reused. Never share a verification code.</div>
    </section>
  </div>;
}
