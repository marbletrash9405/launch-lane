import { useEffect, useState } from "react";

/**
 * /admin panel: add or remove sample data and show the demo logins.
 * Demo logins use Clerk test emails: enter the address, then code 424242.
 */
export default function DemoDataPanel({ onChange }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/admin/demo-data", { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Couldn't load demo data status.");
      setStatus(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Couldn't load demo data status.");
    }
  }
  useEffect(() => { void load(); }, []);

  async function run(method) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/demo-data", { method, credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "That didn't work.");
      setMessage(method === "POST" ? "Demo data added." : `Removed ${data.removedUsers} demo accounts and everything they owned.`);
      setConfirming(false);
      await load();
      await onChange?.();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-section" data-testid="section-demo-data">
      <div className="admin-section-head">
        <div>
          <p className="eyebrow">Testing</p>
          <h2>Demo data</h2>
          <p className="phase-help">Sample students, businesses, jobs, bookings, applications and a chat for reviewers. Demo emails are only written to the email log below. Remove it all before launch.</p>
        </div>
      </div>
      {error && <p className="phase-error" role="alert">{error}</p>}
      {message && <p className="phase-help" role="status">{message}</p>}
      {!status ? <p className="phase-help">Checking…</p> : (
        <>
          <p className="phase-help" data-testid="text-demo-status">{status.loaded ? `Loaded: ${status.demoUsers} demo accounts.` : "No demo data loaded."}</p>
          <div className="phase-actions">
            {!status.loaded && <button type="button" className="btn btn-teal btn-sm" disabled={busy} onClick={() => run("POST")} data-testid="button-add-demo-data">{busy ? "Adding…" : "Add demo data"}</button>}
            {status.loaded && !confirming && <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setConfirming(true)} data-testid="button-remove-demo-data">Remove demo data</button>}
            {status.loaded && confirming && (
              <>
                <span className="phase-help">This deletes every demo account and everything they own. Real accounts aren&apos;t touched.</span>
                <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => run("DELETE")} data-testid="button-confirm-remove-demo-data">{busy ? "Removing…" : "Yes, remove it"}</button>
                <button type="button" className="text-button" onClick={() => setConfirming(false)}>Cancel</button>
              </>
            )}
          </div>
          {status.loaded && (
            <div className="demo-logins">
              <p className="phase-help"><strong>Demo logins</strong> (Log in → "Email me a code" → enter code <strong>{status.logins[0]?.code}</strong>):</p>
              <ul>
                {status.logins.map((login) => (
                  <li key={login.email}><strong>{login.role}</strong>: <code>{login.email}</code> <span className="phase-help">{login.note}</span></li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
