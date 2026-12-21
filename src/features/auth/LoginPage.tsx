import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Fingerprint, ShieldCheck, Sparkles } from "lucide-react";
import { api, clearAccessToken, setAccessToken } from "../../lib/api";
import { signInWithEntra } from "../../lib/entra";
import { getCurrentSession, type ValidatedSession } from "../../lib/session";
import CustomerAccessForm from "./CustomerAccessForm";
import CompanyOnboardingPage from "./CompanyOnboardingPage";

export default function LoginPage({onSuccess}:{onSuccess:(session:ValidatedSession)=>void}) {
  const [customerMode,setCustomerMode]=useState(false);
  const [onboardingMode,setOnboardingMode]=useState(false);
  const [tenantCode,setTenantCode]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [mfaCode,setMfaCode]=useState("");
  const [showPassword,setShowPassword]=useState(false);
  const [loading,setLoading]=useState(false);
  const [entraLoading,setEntraLoading]=useState(false);
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError("");setLoading(true);
    try{
      const response=await api.post("/identity/login",{
        tenantCode:tenantCode.trim(),email:email.trim(),password,
        mfaCode:mfaCode.trim()||null,
      });
      const token=response.data?.accessToken;
      if(typeof token!=="string"||!token)throw new Error("The API did not return an access token.");
      setAccessToken(token);
      const session=await getCurrentSession();
      onSuccess(session);
    }catch{
      clearAccessToken();
      setError("Sign-in could not be completed. Verify your tenant code, email, password and authenticator code.");
    }finally{setLoading(false);}
  };
  const adminSignIn=async()=>{
    setError("");setEntraLoading(true);clearAccessToken();
    try{
      const entraAccessToken=await signInWithEntra();
      const response=await api.post("/identity/entra",{}, {headers:{Authorization:`Bearer ${entraAccessToken}`}});
      const token=response.data?.accessToken;
      if(typeof token!=="string"||!token)throw new Error("The API did not return an access token.");
      setAccessToken(token);
      const session=await getCurrentSession();
      onSuccess(session);
    }catch{
      clearAccessToken();
      setError("Administrator sign-in could not be completed. Verify your Microsoft account and administrator directory access.");
    }finally{setEntraLoading(false);}
  };
  if(onboardingMode)return <CompanyOnboardingPage onBack={()=>setOnboardingMode(false)}/>;
  return <main className="auth-screen">
    <div className="auth-orbit auth-orbit-a"/><div className="auth-orbit auth-orbit-b"/>
    <div className="auth-brand"><div className="brand-mark"><ShieldCheck size={21}/></div><div><strong>AURQYTH<span>GUARD</span></strong><small>FIELD INTELLIGENCE</small></div></div>
    <div className="auth-layout">
      <section className="auth-story"><div className="auth-kicker"><Sparkles size={14}/> INTELLIGENCE FOR EVERY FIELD TEAM</div><h1>Bring clarity to<br/><em>every move.</em></h1><p>One connected workspace for workforce operations, verified business activity and trusted field intelligence.</p>
        <div className="auth-feature"><div><ShieldCheck size={17}/></div><span><strong>Built around trust</strong><small>Permission-aware operations and explainable verification.</small></span></div>
        <div className="auth-feature"><div><Fingerprint size={17}/></div><span><strong>Privacy by design</strong><small>Work-mode controls respect authorized schedules.</small></span></div>
      </section>
      {customerMode ? <CustomerAccessForm onSuccess={onSuccess}/> : <section className="auth-card">
        <div className="auth-card-head"><span>WELCOME BACK</span><h2>Sign in to your workspace</h2><p>Employees and customers use their organisation-issued credentials.</p></div>
        <button type="button" className="auth-submit" onClick={adminSignIn} disabled={entraLoading} style={{marginBottom:18,justifyContent:"center"}}>{entraLoading?"Connecting to Microsoft…":"Administrator sign in with Microsoft"} <ShieldCheck size={16}/></button>
        <div className="auth-card-head"><span>EMPLOYEE & CUSTOMER ACCESS</span><h2>Organisation account</h2></div>
        <form onSubmit={submit}>
          <label htmlFor="auth-tenant">Tenant code</label><input id="auth-tenant" autoComplete="organization" required value={tenantCode} onChange={e=>setTenantCode(e.target.value.toUpperCase())} placeholder="COMPANY"/>
          <label htmlFor="auth-email">Work email</label><input id="auth-email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/>
          <label htmlFor="auth-password">Password</label><div className="auth-password"><input id="auth-password" type={showPassword?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?"Hide password":"Show password"}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
          <label htmlFor="auth-mfa">Authenticator / recovery code <span className="auth-optional">(if enabled)</span></label><input id="auth-mfa" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={e=>setMfaCode(e.target.value)} placeholder="6-digit code or recovery code"/>
          {error&&<div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" disabled={loading}>{loading?"Signing in…":"Sign in securely"} <ArrowRight size={16}/></button>
        </form>
        <div className="auth-secure"><ShieldCheck size={14}/> Protected sign-in · Your organisation controls access</div>
      </section>}
      <div className="auth-mode-toggle">
        <button type="button" className="text-link" onClick={() => { setCustomerMode(value => !value); setError(""); }}>{customerMode ? "Employee or administrator sign in" : "Customer? Access your business portal"}</button>
        {!customerMode && <button type="button" className="text-link" onClick={() => { setError(""); setOnboardingMode(true); }}>Register your company</button>}
      </div>
    </div>
    <footer className="auth-footer"><span>© 2026 AurqythGuard</span><span>Secure field operations platform</span></footer>
  </main>;
}
