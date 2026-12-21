import { Link } from "wouter";

const UPDATED = "December 21, 2026";

export default function AccessibilityPage() {
  return (
    <section className="legal-page">
      <div className="phase-wrap">
        <p className="eyebrow">Launch Lane / Policies</p>
        <h1>Accessibility</h1>
        <p className="legal-lead">Launch Lane should work for every neighbor, including people who use a screen reader, a keyboard, or zoom.</p>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <div className="legal-content">
          <h2>Our goal</h2>
          <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2, level AA. We test the site with automated accessibility checks and by using it with only a keyboard.</p>

          <h2>What we&apos;ve done</h2>
          <ul>
            <li>Every form field has a visible label, and errors are announced to screen readers.</li>
            <li>Buttons and links say what they do.</li>
            <li>You can reach and use everything with a keyboard, with a visible outline showing where you are, and a &ldquo;Skip to main content&rdquo; link at the top of each page.</li>
            <li>Text and buttons meet contrast guidelines, and you can zoom the page up to 200% or more.</li>
            <li>Images have descriptions (alt text); decorative images are hidden from screen readers.</li>
          </ul>

          <h2>Known limits</h2>
          <p>Photos and logos are uploaded by students, so their descriptions are general (for example &ldquo;Photo 1 of Sam&apos;s Bin Wash&rdquo;). The sign-in code email and Google sign-in screens are run by our sign-in providers.</p>

          <h2>Tell us about a problem</h2>
          <p>If any part of Launch Lane is hard to use, email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a> and tell us the page and what happened. We&apos;ll reply within a few days and help you another way, such as by email, while we fix it.</p>
          <p>See also our <Link href="/terms">Terms of Use</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}
