import { useState } from "react";

async function post(path, body) {
  const response = await fetch(`/api/admin/accounts/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "That didn't work.");
  return data;
}

/** /admin panel: change a student's guardian, or delete an account on request. */
export default function AccountPanel({ onChange }) {
  const [email, setEmail] = useState("");
  const [account, setAccount] = useState(null);
  const [guardian, setGuardian] = useState({ name: "", email: "" });
  const [confirmEmail, setConfirmEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function run(work) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  }

  const find = (event) => {
    event.preventDefault();
    setAccount(null);
    setConfirmEmail("");
    void run(async () => {
      const data = await post("lookup", { email });
      setAccount(data);
      setGuardian({ name: data.guardianName ?? "", email: data.guardianEmail ?? "" });
    });
  };
  const saveGuardian = (event) => {
    event.preventDefault();
    void run(async () => {
      setAccount(await post("guardian", { email: account.email, guardianName: guardian.name, guardianEmail: guardian.email }));
      setMessage("Guardian updated. The old guardian, new guardian and student were emailed.");
      await onChange?.();
    });
  };
  const remove = (event) => {
    event.preventDefault();
    void run(async () => {
      const data = await post("delete", { email: account.email, confirmEmail });
      setAccount(null);
      setEmail("");
      setConfirmEmail("");
      setMessage(`Deleted ${data.deleted} and everything it owned.`);
      await onChange?.();
    });
  };

  const c = account?.counts;
  return (
    <section className="admin-section" data-testid="section-accounts">
      <div className="admin-section-head">
        <div>
          <p className="eyebrow">Accounts</p>
          <h2>Change a guardian or delete an account</h2>
          <p className="phase-help">Use this when someone emails from the address on their account, or a student&apos;s guardian emails from the guardian address on file. If a request comes from anywhere else, check who it is first.</p>
        </div>
      </div>
      <form className="account-form" onSubmit={find}>
        <div className="field"><label htmlFor="account-email">Account email</label><input id="account-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
        <button type="submit" className="btn btn-teal btn-sm" disabled={busy}>Find account</button>
      </form>
      {error && <p className="phase-error" role="alert">{error}</p>}
      {message && <p className="phase-help" role="status">{message}</p>}
      {account && (
        <div className="account-result">
          <p><strong>{account.name}</strong> · {account.role} · {account.email}</p>
          <p className="phase-help">{c.businesses} businesses, {c.jobs} jobs or openings, {c.applications} applications, {c.bookings} bookings, {c.chats} conversations</p>
          {account.role === "student" && account.guardianEmail && (
            <form className="account-form" onSubmit={saveGuardian}>
              <div className="field"><label htmlFor="guardian-name">Guardian name</label><input id="guardian-name" required minLength={2} value={guardian.name} onChange={(event) => setGuardian({ ...guardian, name: event.target.value })} /></div>
              <div className="field"><label htmlFor="guardian-email">Guardian email</label><input id="guardian-email" type="email" required value={guardian.email} onChange={(event) => setGuardian({ ...guardian, email: event.target.value })} /></div>
              <button type="submit" className="btn btn-outline btn-sm" disabled={busy}>Save guardian</button>
            </form>
          )}
          <form className="account-form" onSubmit={remove}>
            <p className="phase-help">Deleting is permanent. It removes the sign-in, profile, photos, listings, jobs, bookings, and every conversation they were in, including for the other people in it.</p>
            {c.openReports > 0 && <p className="phase-error" role="alert">This account has {c.openReports} open safety report{c.openReports === 1 ? "" : "s"}. Deleting it erases that evidence. Save what you need first.</p>}
            <div className="field"><label htmlFor="account-confirm">Type {account.email} to confirm</label><input id="account-confirm" type="email" autoComplete="off" required value={confirmEmail} onChange={(event) => setConfirmEmail(event.target.value)} /></div>
            <button type="submit" className="btn btn-danger btn-sm" disabled={busy || confirmEmail.trim().toLowerCase() !== account.email.toLowerCase()}>Delete account</button>
          </form>
        </div>
      )}
    </section>
  );
}
