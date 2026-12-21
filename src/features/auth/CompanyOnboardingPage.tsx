import { useState } from "react";
import type { FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { signInWithEntra } from "../../lib/entra";

type Plan = {
  id: string;
  name: string;
  description?: string;
  currency?: string;
  monthlyPrice?: number;
  annualPrice?: number;
  trialDays?: number;
};

type PublicPlanResponse = { items?: Plan[] };

export default function CompanyOnboardingPage({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [applicationId, setApplicationId] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [ownerVerified, setOwnerVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  // Keep the same key for retries while this form remains mounted. If the server
  // accepted a request but the response was lost, a retry must replay that application.
  const [submissionKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({
    companyName: "",
    industry: "",
    website: "",
    ownerName: "",
    ownerEmail: "",
    ownerPhone: "",
    planId: "",
    billingCycle: "Monthly",
  });

  const plansQuery = useQuery({
    queryKey: ["public-onboarding-plans"],
    queryFn: async () => {
      const response = await api.get<PublicPlanResponse>("/onboarding/plans");
      return response.data.items ?? [];
    },
  });

  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const next = () => {
    setError("");
    if (step === 0 && (!form.companyName.trim() || !form.industry.trim())) {
      setError("Enter your company name and industry.");
      return;
    }
    if (step === 1 && !form.planId) {
      setError("Select a subscription plan to continue.");
      return;
    }
    if (step === 2 && (!form.ownerName.trim() || !form.ownerEmail.trim())) {
      setError("Complete the owner contact details.");
      return;
    }
    setStep((current) => Math.min(current + 1, 3));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await api.post<{ applicationId: string }>("/onboarding/companies", {
        companyName: form.companyName.trim(),
        industry: form.industry.trim(),
        website: form.website.trim() || null,
        ownerName: form.ownerName.trim(),
        ownerEmail: form.ownerEmail.trim(),
        ownerPhone: form.ownerPhone.trim() || null,
        planId: form.planId,
        billingCycle: form.billingCycle,
      }, {
        headers: { "Idempotency-Key": submissionKey },
      });
      if (!response.data.applicationId) throw new Error("Application identifier missing.");
      setApplicationId(response.data.applicationId);
      setSubmitted(true);
    } catch {
      setError("We could not submit your registration. Please review your details or contact support.");
    } finally {
      setLoading(false);
    }
  };

  const verifyOwner = async () => {
    if (!applicationId) return;
    setError("");
    setVerifying(true);
    try {
      const entraAccessToken = await signInWithEntra();
      await api.post(
        `/onboarding/applications/${applicationId}/verify-owner`,
        {},
        { headers: { Authorization: `Bearer ${entraAccessToken}` } },
      );
      setOwnerVerified(true);
    } catch {
      setError("Identity verification did not match the owner email on the application. Sign in with the Microsoft account registered above.");
    } finally {
      setVerifying(false);
    }
  };

  if (submitted) {
    return (
      <main className="onboarding-screen">
        <div className="onboarding-success">
          <div><CheckCircle2 size={28} /></div>
          <span>REGISTRATION SUBMITTED</span>
          <h1>{ownerVerified ? "Your owner identity is verified." : "Verify your owner identity."}</h1>
          <p>
            {ownerVerified
              ? "Your application is now ready for platform review. Tenant activation will occur only after an authorised platform administrator approves it."
              : "Sign in with the Microsoft account matching the owner email you supplied. This securely binds the application to your Entra identity without collecting a password."}
          </p>
          {!ownerVerified && (
            <button onClick={verifyOwner} disabled={verifying}>
              {verifying ? "Connecting to Microsoft…" : "Verify with Microsoft"} <ShieldCheck size={16} />
            </button>
          )}
          {ownerVerified && <button onClick={onBack}>Return to sign in <ArrowRight size={15} /></button>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <small>Application reference: {applicationId}</small>
        </div>
      </main>
    );
  }

  return (
    <main className="onboarding-screen">
      <header className="onboarding-header">
        <div className="auth-brand">
          <div className="brand-mark"><ShieldCheck size={21} /></div>
          <div><strong>AURQYTH<span>GUARD</span></strong><small>FIELD INTELLIGENCE</small></div>
        </div>
        <button className="onboarding-back" onClick={onBack}><ArrowLeft size={14} /> Back to sign in</button>
      </header>
      <section className="onboarding-container">
        <div className="onboarding-intro">
          <div className="auth-kicker"><Building2 size={14} /> COMPANY ONBOARDING</div>
          <h1>Build your field<br /><em>workspace.</em></h1>
          <p>Set up your organisation. Your tenant will be activated after platform verification.</p>
        </div>
        <div className="onboarding-card">
          <div className="onboarding-progress">
            {["Company", "Plan", "Owner", "Review"].map((label, index) => (
              <div className={index === step ? "current" : index < step ? "complete" : ""} key={label}>
                <i>{index < step ? <CheckCircle2 size={13} /> : index + 1}</i><span>{label}</span>
              </div>
            ))}
          </div>
          <form onSubmit={submit}>
            {step === 0 && (
              <div className="onboarding-fields">
                <h2>Company details</h2><p>Tell us about the organisation that will use AurqythGuard.</p>
                <label>Company legal name<input required maxLength={160} value={form.companyName} onChange={(event) => update("companyName", event.target.value)} placeholder="Registered company name" /></label>
                <label>Industry<select required value={form.industry} onChange={(event) => update("industry", event.target.value)}><option value="">Select industry</option>{["Sales & marketing", "Insurance", "Real estate", "Distribution", "Field services", "Logistics", "Other"].map((value) => <option key={value}>{value}</option>)}</select></label>
                <label>Company website <span>Optional</span><input type="url" maxLength={512} value={form.website} onChange={(event) => update("website", event.target.value)} placeholder="https://example.com" /></label>
              </div>
            )}
            {step === 1 && (
              <div className="onboarding-fields">
                <h2>Choose a subscription</h2><p>Plans and pricing are supplied by the platform configuration.</p>
                {plansQuery.isLoading ? <div className="customer-loading">Loading available plans…</div> :
                  plansQuery.isError ? <div className="auth-error">Plans could not be loaded. Try again later.</div> :
                  plansQuery.data?.map((plan) => (
                    <label className={form.planId === plan.id ? "plan-option selected" : "plan-option"} key={plan.id}>
                      <input type="radio" name="plan" value={plan.id} checked={form.planId === plan.id} onChange={() => update("planId", plan.id)} />
                      <span><strong>{plan.name}</strong><small>{plan.description ?? "Configured platform plan"}</small>
                        {plan.currency && <small>{plan.currency} {form.billingCycle === "Annual" ? plan.annualPrice : plan.monthlyPrice} / {form.billingCycle.toLowerCase()}</small>}
                      </span><BadgeCheck size={16} />
                    </label>
                  ))}
                <label>Billing cycle<select value={form.billingCycle} onChange={(event) => update("billingCycle", event.target.value)}><option value="Monthly">Monthly</option><option value="Annual">Annual</option></select></label>
              </div>
            )}
            {step === 2 && (
              <div className="onboarding-fields">
                <h2>Company owner</h2><p>The owner will verify their identity with Microsoft before the platform team can approve the application.</p>
                <label>Owner full name<input required maxLength={160} value={form.ownerName} onChange={(event) => update("ownerName", event.target.value)} placeholder="Full name" /></label>
                <label>Work email<input required type="email" maxLength={254} value={form.ownerEmail} onChange={(event) => update("ownerEmail", event.target.value)} placeholder="owner@company.com" /></label>
                <label>Phone number<input type="tel" maxLength={32} value={form.ownerPhone} onChange={(event) => update("ownerPhone", event.target.value)} placeholder="+91" /></label>
                <div className="onboarding-privacy"><ShieldCheck size={15} /> No password is collected. Owner access is linked to a verified Microsoft Entra identity.</div>
              </div>
            )}
            {step === 3 && (
              <div className="onboarding-fields">
                <h2>Review registration</h2><p>Check the details before submitting your company for verification.</p>
                <div className="onboarding-review">
                  <span>Company</span><strong>{form.companyName}</strong>
                  <span>Industry</span><strong>{form.industry}</strong>
                  <span>Subscription</span><strong>{plansQuery.data?.find((plan) => plan.id === form.planId)?.name ?? "—"} · {form.billingCycle}</strong>
                  <span>Owner</span><strong>{form.ownerName} · {form.ownerEmail}</strong>
                </div>
                <div className="onboarding-privacy"><ShieldCheck size={15} /> Tenant, branch, owner role and subscription are provisioned only after identity verification and platform approval.</div>
              </div>
            )}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <div className="onboarding-actions">
              {step > 0 && <button type="button" className="module-cancel" onClick={() => setStep((value) => value - 1)}>Back</button>}
              {step < 3
                ? <button key="continue" type="button" className="auth-submit" onClick={(event) => { event.preventDefault(); next(); }}>Continue <ArrowRight size={15} /></button>
                : <button key="submit" type="submit" className="auth-submit" disabled={loading}>{loading ? "Submitting…" : "Submit registration"} <ArrowRight size={15} /></button>}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
