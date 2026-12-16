import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Fingerprint, ShieldCheck, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import type { ValidatedSession } from "../../lib/session";
import { sessionSchema } from "../../lib/session";

export default function LoginPage({onSuccess,onRegister}:{onSuccess:(session:ValidatedSession)=>void;onRegister?:()=>void}) {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [showPassword,setShowPassword]=useState(false);
  const [challengeId,setChallengeId]=useState<string|null>(null);
  const [mfaCode,setMfaCode]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError("");setLoading(true);
    try{
      const response=challengeId
        ? await api.post("/identity/mfa/verify",{challengeId,code:mfaCode.trim()})
        : await api.post("/identity/login",{email:email.trim(),password});
      if(!challengeId&&response.data.requiresMfa){
        if(typeof response.data.challengeId!=="string")throw new Error("Missing MFA challenge");
        setChallengeId(response.data.challengeId);
        return;
      }
      const session=sessionSchema.parse(response.data.session??response.data);
      onSuccess(session);
    }catch{
      setError("Sign-in could not be completed. Check your details or contact your administrator.");
    }finally{setLoading(false);}
  };
  return <main className="auth-screen">
    <div className="auth-orbit auth-orbit-a"/><div className="auth-orbit auth-orbit-b"/>
    <div className="auth-brand"><div className="brand-mark"><ShieldCheck size={21}/></div><div><strong>AURQYTH<span>GUARD</span></strong><small>FIELD INTELLIGENCE</small></div></div>
    <div className="auth-layout">
      <section className="auth-story"><div className="auth-kicker"><Sparkles size={14}/> INTELLIGENCE FOR EVERY FIELD TEAM</div><h1>Bring clarity to<br/><em>every move.</em></h1><p>One connected workspace for workforce operations, verified business activity and trusted field intelligence.</p>
        <div className="auth-feature"><div><ShieldCheck size={17}/></div><span><strong>Built around trust</strong><small>Permission-aware operations and explainable verification.</small></span></div>
        <div className="auth-feature"><div><Fingerprint size={17}/></div><span><strong>Privacy by design</strong><small>Work-mode controls respect authorized schedules.</small></span></div>
      </section>
      <section className="auth-card">
        <div className="auth-card-head"><span>WELCOME BACK</span><h2>{challengeId?"Verify your identity":"Sign in to your workspace"}</h2><p>{challengeId?"Enter the one-time code from your authenticator to continue.":"Use the account provided by your organisation."}</p></div>
        <form onSubmit={submit}>
          {!challengeId?<><label htmlFor="auth-email">Work email</label><input id="auth-email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/>
          <label htmlFor="auth-password">Password</label><div className="auth-password"><input id="auth-password" type={showPassword?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?"Hide password":"Show password"}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></>:<><label htmlFor="auth-mfa">Verification code</label><input id="auth-mfa" inputMode="numeric" autoComplete="one-time-code" required value={mfaCode} onChange={e=>setMfaCode(e.target.value)} placeholder="Enter your authentication code"/><button type="button" className="auth-back" onClick={()=>{setChallengeId(null);setMfaCode("");}}>Back to sign in</button></>}
          {error&&<div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" disabled={loading}>{loading?"Verifying…":challengeId?"Verify and continue":"Sign in securely"} <ArrowRight size={16}/></button>
        </form>
        <div className="auth-secure"><ShieldCheck size={14}/> Protected sign-in · Your organisation controls access</div>{onRegister&&<button type="button" className="auth-register" onClick={onRegister}>Register your company</button>}
      </section>
    </div>
    <footer className="auth-footer"><span>© 2026 AurqythGuard</span><span>Secure field operations platform</span></footer>
  </main>;
}
