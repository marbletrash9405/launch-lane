import { Link } from "wouter";

const UPDATED = "January 2, 2027";

export default function PrivacyPage() {
  return (
    <section className="legal-page">
      <div className="phase-wrap">
        <p className="eyebrow">Launch Lane / Policies</p>
        <h1>Privacy Policy</h1>
        <p className="legal-lead">Your private details stay private. Here is exactly what Launch Lane collects, who can see it, and how to have it deleted.</p>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <div className="legal-content">
          <h2>Who we are</h2>
          <p>Launch Lane is a free, not-for-profit community website for Mercer Crossing in Farmers Branch, Texas. You can reach us at <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>.</p>

          <h2>What we collect</h2>
          <p>We only ask for what Launch Lane needs to work.</p>
          <p><strong>Everyone:</strong> your name, email address, and account type, and the date you agreed to our terms. If you sign in with Google, we receive your name and verified email from Google; we never see your Google password.</p>
          <p><strong>Students:</strong> age, the street you live on, and your parent or guardian&apos;s name and email. <strong>Residents:</strong> the street you live on. We don&apos;t ask for house numbers, phone numbers, birthdates, school names, or payment details.</p>
          <p><strong>What you submit:</strong> business listings (name, category, description, pricing, photos, logo), booking requests, job posts and openings, job applications (your message, whether you have another job, and your availability), and messages in Launch Lane conversations.</p>
          <p><strong>Technical:</strong> basic request logs (such as time, page, and IP address) kept by our hosting provider to run the site, prevent abuse, and fix problems. We don&apos;t use analytics, advertising trackers, or social media pixels, and we don&apos;t collect precise location.</p>

          <h2>Who can see what</h2>
          <p><strong>The public</strong> sees approved business listings (business name, category, description, pricing, photos, logo, and the student&apos;s first name) and approved job posts with the resident&apos;s street name.</p>
          <p><strong>A student you ask to book</strong>, and their guardian, see your first name, street name, and message.</p>
          <p><strong>Neighbors and business owners</strong> see an applicant&apos;s first name, age, message, availability, and whether they have another job, only after Launch Lane approves the application. Email addresses are exchanged only once a booking is accepted or a guardian approves a job, so you can coordinate.</p>
          <p><strong>Guardians</strong> see their student&apos;s listings, bookings, applications, and work conversations.</p>
          <p><strong>Launch Lane&apos;s administrator</strong> sees account and submission details, including the street you live on, to review listings, keep students safe, and handle reports. Conversations can be reviewed for safety.</p>
          <p>A student&apos;s street is never shown publicly. We don&apos;t ask for anyone&apos;s house number, and if you type one, we remove it before saving.</p>

          <h2>How we use it</h2>
          <p>To run Launch Lane: confirm people live in Mercer Crossing, review submissions, involve guardians, connect students with neighbors, send account and safety emails, and prevent misuse. We do not sell, rent, or share personal information for money or advertising, and we don&apos;t show ads.</p>

          <h2>Services we rely on</h2>
          <p>Launch Lane uses a few service providers to operate, and they handle data only to provide their service to us: Clerk (sign-in), Cloudflare (bot protection on the sign-in form, run through Clerk), Vercel (website hosting and photo storage), Neon (database), Resend (email delivery), and Google (only if you choose Google sign-in). Our fonts are stored on our own site, so loading a page doesn&apos;t send your information to a font service. Data is stored in the United States.</p>

          <h2>Cookies</h2>
          <p>We use only the cookies needed to keep you signed in and to protect the sign-in form from bots. There are no advertising or analytics cookies. See our <Link href="/cookies">Cookie Policy</Link> for the full list.</p>

          <h2>Students, guardians, and children</h2>
          <p>Launch Lane is for students ages 13 to 18 and adults. Students tell us their age when they sign up, and we treat every student as a minor. We don&apos;t knowingly collect information from anyone under 13; if we learn we have, we delete it.</p>
          <p>For students, we never sell or share personal information for advertising, never show targeted ads, and never collect precise location. A student&apos;s parent or guardian approves each listing and job, is copied on emails, and is included in work conversations. A guardian can, at any time, ask us to show them their student&apos;s information, correct it, pause the student&apos;s account, or delete it.</p>

          <h2>How long we keep it</h2>
          <p>We keep account information while your account is open. Conversations are kept for safety unless deletion is requested; deleting an account also deletes the conversations it was part of. Our record of sent emails keeps only the most recent 500. When you ask us to delete your account, we delete your personal information except what we must keep to handle a safety report or meet a legal requirement.</p>

          <h2>Your choices and rights</h2>
          <p>You can update your listings from your dashboard. For safety, once a student has listed or applied for something, only their guardian can change the guardian email, by emailing us. To get a copy of your information, correct it, or delete your account, email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a> from the email on your account (or, for a student, from the guardian&apos;s email on file). We&apos;ll respond within 45 days, and it&apos;s free. If we can&apos;t do what you asked, we&apos;ll tell you why, and you can reply to ask us to reconsider. Texas residents can also contact the Texas Attorney General&apos;s office about privacy concerns.</p>

          <h2>Security</h2>
          <p>Sign-in is handled by Clerk, guardian approval links are single-use and expire after seven days, photos stay private until a listing is approved, and access to private details is limited to the people described above. No system is perfectly secure. If a data breach ever affects your information, we&apos;ll tell you as required by Texas law. Please let us know right away if you notice anything wrong.</p>

          <h2>Changes and contact</h2>
          <p>We&apos;ll update the date above when this policy changes, and show important changes on the site. Questions? Email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>. For the rules of using the site, see our <Link href="/terms">Terms of Use</Link>.</p>
        </div>
      </div>
    </section>
  );
}
