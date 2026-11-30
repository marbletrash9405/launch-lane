import { useState } from "react";
import { useAuth, useSignIn, useSignUp } from "@clerk/react";
import { useLocation } from "wouter";

export const SIGNUP_ROLE_KEY = "launchlane.signupRole";

function GoogleG() {
  // Google's standard multicolor "G" sign-in mark.
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
      <path fill="#FBBC05" d="M10.6 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function errorCode(error) {
  return error?.code || error?.errors?.[0]?.code || "";
}
function errorMessage(error, fallback) {
  return error?.errors?.[0]?.longMessage || error?.longMessage || error?.errors?.[0]?.message || error?.message || fallback;
}

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const absolute = (path) => `${window.location.origin}${basePath}${path}`;

/**
 * Launch Lane's own sign-up / log-in panel (no Clerk pop-up):
 * - "Continue with Google" goes straight to Google's account chooser.
 * - Email sign-in or sign-up uses a one-time code sent to the inbox.
 * mode "signup" needs a role; after sign-up the person lands on the profile step
 * for that role. mode "login" lands on the dashboard.
 */
export default function AuthPanel({ mode, role, initialEmail = "" }) {
  const [, setLocation] = useLocation();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [step, setStep] = useState("start"); // start | code
  const [flow, setFlow] = useState(mode === "signup" ? "signUp" : "signIn");
  const [email, setEmail] = useState(initialEmail);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const ready = authLoaded && Boolean(signIn) && Boolean(signUp);
  const afterSignUp = role ? `/complete-profile?role=${encodeURIComponent(role)}` : "/complete-profile";

  function rememberRole() {
    try {
      if (mode === "signup" && role) sessionStorage.setItem(SIGNUP_ROLE_KEY, role);
      else sessionStorage.removeItem(SIGNUP_ROLE_KEY);
    } catch { /* storage can be unavailable; the role is also in the URL */ }
  }

  function goAfterSession(path) {
    return ({ decorateUrl }) => {
      const target = absolute(path);
      const decorated = decorateUrl ? decorateUrl(target) : target;
      // Clerk may add a cookie-refresh hop for Safari; follow it with a full load.
      if (decorated !== target) {
        window.location.href = decorated;
        return;
      }
      setLocation(path);
    };
  }

  async function google() {
    setError("");
    setBusy(true);
    rememberRole();
    const params = {
      strategy: "oauth_google",
      redirectCallbackUrl: absolute("/sso-callback"),
      redirectUrl: absolute(mode === "signup" ? afterSignUp : "/dashboard"),
    };
    const { error: ssoError } = mode === "signup" ? await signUp.sso(params) : await signIn.sso(params);
    if (ssoError) {
      setError(errorMessage(ssoError, "We couldn't open Google sign-in. Please try again."));
      setBusy(false);
    }
  }

  async function sendSignUpCode(address) {
    const names = { ...(firstName.trim() ? { firstName: firstName.trim() } : {}), ...(lastName.trim() ? { lastName: lastName.trim() } : {}) };
    let { error: createError } = await signUp.create({ emailAddress: address, ...names });
    // Some Clerk setups don't collect names; try again without them.
    if (createError && /param|unknown|not.*(allowed|enabled)/i.test(errorCode(createError) + errorMessage(createError, "")) && Object.keys(names).length) {
      ({ error: createError } = await signUp.create({ emailAddress: address }));
    }
    if (createError) return createError;
    const { error: sendError } = await signUp.verifications.sendEmailCode();
    return sendError;
  }

  async function sendCode(event) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address) return;
    setBusy(true);
    setError("");
    setNotice("");
    rememberRole();
    try {
      if (flow === "signUp") {
        const sendError = await sendSignUpCode(address);
        if (sendError && errorCode(sendError) === "form_identifier_exists") {
          // Already has an account: log them in with a code instead.
          const { error: signInError } = await signIn.emailCode.sendCode({ emailAddress: address });
          if (signInError) throw signInError;
          setFlow("signIn");
          setNotice("You already have an account, so we sent you a log-in code instead.");
        } else if (sendError) {
          throw sendError;
        }
      } else {
        const { error: sendError } = await signIn.emailCode.sendCode({ emailAddress: address });
        if (sendError && errorCode(sendError) === "form_identifier_not_found") {
          setError("");
          setNotice("There's no Launch Lane account for that email yet. Choose how you'll use Launch Lane to sign up.");
          setLocation(`/signup?email=${encodeURIComponent(address)}`);
          return;
        }
        if (sendError) throw sendError;
      }
      setStep("code");
    } catch (sendError) {
      setError(errorMessage(sendError, "We couldn't send a code to that email. Check it and try again."));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (flow === "signUp") {
        const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
        if (verifyError) throw verifyError;
        if (signUp.status !== "complete") {
          const missing = signUp.missingFields ?? [];
          if (missing.includes("legal_accepted")) {
            const { error: legalError } = await signUp.update({ legalAccepted: true });
            if (legalError) throw legalError;
          }
          if (signUp.status !== "complete") {
            throw new Error(`Clerk still needs: ${(signUp.missingFields ?? []).join(", ") || "more information"}.`);
          }
        }
        const { error: finalizeError } = await signUp.finalize({ navigate: goAfterSession(afterSignUp) });
        if (finalizeError) throw finalizeError;
      } else {
        const { error: verifyError } = await signIn.emailCode.verifyCode({ code: code.trim() });
        if (verifyError) throw verifyError;
        if (signIn.status !== "complete") {
          throw new Error("This account needs an extra verification step. Please use Continue with Google or contact Launch Lane.");
        }
        const { error: finalizeError } = await signIn.finalize({ navigate: goAfterSession(mode === "signup" ? afterSignUp : "/dashboard") });
        if (finalizeError) throw finalizeError;
      }
    } catch (verifyError) {
      setError(errorMessage(verifyError, "That code didn't work. Check it or send a new one."));
      setBusy(false);
    }
  }

  if (authLoaded && isSignedIn) {
    return (
      <div className="form" style={{ gap: 12 }}>
        <p className="login-note">You&apos;re already signed in.</p>
        <button type="button" className="btn btn-teal" onClick={() => { rememberRole(); setLocation(mode === "signup" ? afterSignUp : "/dashboard"); }} data-testid="button-continue-signed-in">
          {mode === "signup" ? "Continue setting up your account" : "Go to your dashboard"}
        </button>
      </div>
    );
  }

  return (
    <div className="form auth-panel" style={{ gap: 14 }}>
      {step === "start" ? (
        <>
          <button type="button" className="google-btn" onClick={google} disabled={!ready || busy} data-testid="button-google-auth">
            <GoogleG />
            {mode === "signup" ? "Sign up with Google" : "Continue with Google"}
          </button>
          <div className="auth-divider" role="separator"><span>or use your email</span></div>
          <form className="form" style={{ gap: 12 }} onSubmit={sendCode}>
            {mode === "signup" && (
              <div className="row-2">
                <label className="field"><span>First name</span><input className="input" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} required data-testid="input-first-name" /></label>
                <label className="field"><span>Last name</span><input className="input" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} required data-testid="input-last-name" /></label>
              </div>
            )}
            <label className="field"><span>Email address</span><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="input-auth-email" /></label>
            <button type="submit" className="btn btn-teal" disabled={!ready || busy} data-testid="button-send-code">
              {busy ? "Sending…" : "Email me a code"}
            </button>
          </form>
        </>
      ) : (
        <form className="form" style={{ gap: 12 }} onSubmit={verifyCode}>
          {notice && <p className="login-note" role="status">{notice}</p>}
          <p className="login-note">We sent a 6-digit code to <strong>{email.trim().toLowerCase()}</strong>.</p>
          <label className="field"><span>Code</span><input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required autoFocus data-testid="input-auth-code" /></label>
          <button type="submit" className="btn btn-teal" disabled={busy || code.length !== 6} data-testid="button-verify-code">
            {busy ? "Checking…" : mode === "signup" && flow === "signUp" ? "Create account" : "Log in"}
          </button>
          <button type="button" className="text-button" onClick={() => { setStep("start"); setCode(""); setError(""); setNotice(""); }}>Use a different email</button>
        </form>
      )}
      {step === "start" && notice && <p className="login-note" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert" data-testid="text-auth-error">{error}</p>}
      {/* Clerk places its bot check here when one is needed. */}
      <div id="clerk-captcha" />
    </div>
  );
}
