import { HandleSSOCallback } from "@clerk/react";
import { useLocation } from "wouter";
import { SIGNUP_ROLE_KEY } from "@/components/AuthPanel";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

// Google sends people back here; Clerk finishes the sign-in or sign-up and we
// continue to the profile step (for a new sign-up) or the dashboard.
export default function SsoCallbackPage() {
  const [, setLocation] = useLocation();
  let role = null;
  try { role = sessionStorage.getItem(SIGNUP_ROLE_KEY); } catch { role = null; }
  const next = role ? `/complete-profile?role=${encodeURIComponent(role)}` : "/dashboard";
  return (
    <section className="section bg-cream login-section">
      <div className="wrap">
        <div className="login-card">
          <h1>Signing you in…</h1>
          <p className="login-note">One moment while we finish with Google.</p>
          <HandleSSOCallback
            navigateToApp={({ decorateUrl }) => {
              const target = `${window.location.origin}${basePath}${next}`;
              const decorated = decorateUrl ? decorateUrl(target) : target;
              if (decorated !== target) {
                window.location.href = decorated;
                return;
              }
              setLocation(next);
            }}
            navigateToSignIn={() => setLocation("/login")}
            navigateToSignUp={() => setLocation(role ? `/signup?role=${encodeURIComponent(role)}` : "/signup")}
          />
          <div id="clerk-captcha" />
        </div>
      </div>
    </section>
  );
}
