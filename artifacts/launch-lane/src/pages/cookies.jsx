import { Link } from "wouter";

const UPDATED = "December 21, 2026";

const COOKIES = [
  {
    name: "__session, __client_uat (and versions with a short code added to the end)",
    who: "Clerk, our sign-in service, on launch-laneco.com",
    why: "Keeps you signed in and checks that your session is valid.",
    how: "Until you sign out, or about a week",
  },
  {
    name: "__client",
    who: "Clerk, on its own sign-in domain",
    why: "Remembers your sign-in so you don't have to log in on every visit.",
    how: "Until you sign out",
  },
  {
    name: "__clerk_db_jwt",
    who: "Clerk (test version of the site only)",
    why: "Does the same job as the cookies above while the site is being tested.",
    how: "Until you sign out",
  },
  {
    name: "Bot check cookies (for example __cf_bm)",
    who: "Cloudflare, through Clerk",
    why: "May be set on the sign-up form to tell real people from bots.",
    how: "About 30 minutes",
  },
  {
    name: "launchlane.signupRole (browser session storage, not a cookie)",
    who: "Launch Lane",
    why: "Remembers whether you picked Student, Resident, or Guardian while you finish signing up with Google.",
    how: "Deleted as soon as sign-up finishes, or when you close the tab",
  },
];

export default function CookiesPage() {
  return (
    <section className="legal-page">
      <div className="phase-wrap">
        <p className="eyebrow">Launch Lane / Policies</p>
        <h1>Cookie Policy</h1>
        <p className="legal-lead">Launch Lane uses only the cookies it needs to keep you signed in and safe. No ads, no analytics, no tracking.</p>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <div className="legal-content">
          <h2>What cookies are</h2>
          <p>Cookies are small files a website saves in your browser so it can remember things between pages, like the fact that you&apos;re signed in.</p>

          <h2>The cookies we use</h2>
          <p>Every cookie below is strictly necessary for signing in or protecting the sign-in form. You can browse listings without signing in, and nothing below is used to follow you around the web.</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Cookie list (scrolls sideways on small screens)">
            <table className="legal-table">
              <caption className="sr-only">Cookies and browser storage used by Launch Lane</caption>
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Set by</th><th scope="col">What it&apos;s for</th><th scope="col">How long</th></tr>
              </thead>
              <tbody>
                {COOKIES.map((c) => (
                  <tr key={c.name}><td>{c.name}</td><td>{c.who}</td><td>{c.why}</td><td>{c.how}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>What we don&apos;t use</h2>
          <p>No analytics cookies, no advertising cookies, no social media pixels, and no third-party embeds like videos or maps that set their own cookies. Our fonts are stored on our own site.</p>

          <h2>Why there&apos;s no cookie banner</h2>
          <p>Because we only use cookies that are needed for the site to work, there&apos;s nothing to opt in or out of, so we don&apos;t show a cookie banner. If we ever add cookies that aren&apos;t strictly necessary, such as analytics, we&apos;ll update this page and ask for your permission first.</p>

          <h2>Controlling cookies</h2>
          <p>You can block or delete cookies in your browser settings. If you block the sign-in cookies, you can still browse listings, but you won&apos;t be able to sign in.</p>

          <h2>Questions</h2>
          <p>Email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>. See also our <Link href="/privacy">Privacy Policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}
