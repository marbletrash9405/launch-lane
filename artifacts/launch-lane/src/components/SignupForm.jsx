import { useState } from "react";
import { Link } from "wouter";
import AuthPanel from "./AuthPanel";

const ROLES = ["student", "resident", "guardian"];

export default function SignupForm({ community }) {
  const params = new URLSearchParams(window.location.search);
  const [role, setRole] = useState(() => (ROLES.includes(params.get("role")) ? params.get("role") : "student"));
  const initialEmail = (params.get("email") ?? "").slice(0, 200);

  return (
    <div className="form" style={{ gap: 18 }}>
      <fieldset className="role-picker">
        <legend>1. I am a…</legend>
        <label className="role-option">
          <input type="radio" name="role-choice" value="student" checked={role === "student"} onChange={() => setRole("student")} data-testid="radio-role-student" />
          <span>
            <strong>Student</strong>
            <span>13 to 18, living in {community}. Your guardian approves your listing.</span>
          </span>
        </label>
        <label className="role-option">
          <input type="radio" name="role-choice" value="resident" checked={role === "resident"} onChange={() => setRole("resident")} data-testid="radio-role-resident" />
          <span>
            <strong>Resident</strong>
            <span>Living in {community} and looking to hire a student.</span>
          </span>
        </label>
        <label className="role-option">
          <input type="radio" name="role-choice" value="guardian" checked={role === "guardian"} onChange={() => setRole("guardian")} data-testid="radio-role-guardian" />
          <span>
            <strong>Parent / Guardian</strong>
            <span>Stay involved in your student’s Launch Lane activity.</span>
          </span>
        </label>
      </fieldset>
      <p className="eyebrow" style={{ margin: 0 }}>2. Create your account</p>
      <AuthPanel mode="signup" role={role} initialEmail={initialEmail} />
      <p className="login-note signup-legal">By signing up, you agree to our <Link href="/terms">Terms</Link> and acknowledge our <Link href="/privacy">Privacy Policy</Link>.</p>
    </div>
  );
}
