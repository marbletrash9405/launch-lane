import { Link } from "wouter";

const UPDATED = "December 21, 2026";
const TWC_CHILD_LABOR = "https://twc.texas.gov/jobseekers/texas-child-labor-law";

export default function TermsPage() {
  return (
    <section className="legal-page">
      <div className="phase-wrap">
        <p className="eyebrow">Launch Lane / Policies</p>
        <h1>Terms of Use</h1>
        <p className="legal-lead">The rules for using Launch Lane, the neighborhood board that connects Mercer Crossing students with neighbors who need a hand.</p>
        <p className="legal-updated">Last updated {UPDATED}</p>
        <div className="legal-content">
          <h2>1. What Launch Lane is</h2>
          <p>Launch Lane is a free, not-for-profit community website for the Mercer Crossing neighborhood in Farmers Branch, Texas, started and run by a Mercer Crossing student. Students can list services they offer, residents can book those services or post jobs, and students can apply for jobs and for openings at other students&apos; businesses. Launch Lane does not process payments, does not take a cut, and is not an employer, staffing agency, or party to any arrangement made through the site.</p>

          <h2>2. Who can use it</h2>
          <p><strong>Students</strong> must be ages 13 to 18 and live in Mercer Crossing. Every student account lists a parent or guardian, who approves each business listing and each job or opening before the student takes it, and who is copied on emails and included in work conversations.</p>
          <p><strong>Residents</strong> must be adults (18 or older) who live in Mercer Crossing. <strong>Guardians</strong> may create an account to follow their student&apos;s activity.</p>
          <p>You must give accurate information, including your real age, keep your sign-in secure, and use only your own account. People under 13 may not use Launch Lane.</p>

          <h2>3. Agreeing to these terms</h2>
          <p>You agree to these terms and our <Link href="/privacy">Privacy Policy</Link> by ticking the box when you finish your profile. Because students are under 18, a student&apos;s parent or guardian also agrees to these terms on the student&apos;s behalf when they approve the student&apos;s first listing or job. If a guardian doesn&apos;t agree, the student&apos;s listing or application doesn&apos;t go ahead.</p>

          <h2>4. How listings and jobs are reviewed</h2>
          <p>Launch Lane reviews the street on every account, and every business listing, job post, opening, and application before it goes to anyone else, and reviews new photos or logos for approved businesses before they replace the current ones. We may approve, decline, edit for clarity, pause, or remove any listing, post, application, or message, and may suspend accounts, at our discretion, especially to keep students safe.</p>
          <p>Before launch and while we test the site, we may show a few <strong>sample listings</strong> so people can see how Launch Lane works. Sample listings are clearly labeled &ldquo;Sample listing&rdquo;, use made-up names, and are not real students, neighbors, or offers.</p>

          <h2>5. Fees, payments and refunds</h2>
          <p>Launch Lane is free. We never charge students, guardians, or neighbors, and we never handle money, so there is nothing for Launch Lane to refund. Students, their guardians, and neighbors agree on the price, how and when payment happens, and what happens if plans change (including any refund) directly with each other, before work starts. If something goes wrong, tell us at <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a> and we may pause or remove listings or accounts involved.</p>

          <h2>6. Your agreements are between you</h2>
          <p>Students, their guardians, and neighbors agree directly on the work, schedule, price or pay, and safety expectations before any work begins. You are responsible for deciding whether a job is appropriate and safe, for following applicable laws, and for any taxes, permits, or insurance that apply to you.</p>

          <h2>7. Work rules for students</h2>
          <p>Launch Lane is only for safe, age-appropriate work, and a guardian has the final say on every job.</p>
          <ul>
            <li><strong>Openings at student businesses are for students 14 and older.</strong> An opening is an ongoing role, which Texas treats as employment, and Texas law sets 14 as the minimum age for employment. Students who are 13 may offer their own services and take one-time jobs from neighbors with their guardian&apos;s approval.</li>
            <li><strong>Students who run a business and fill an opening</strong> must follow Texas and federal child labor rules for the students who work with them, including the limits on when and how long 14- and 15-year-olds may work (for example, not during school hours). See the <a href={TWC_CHILD_LABOR} target="_blank" rel="noreferrer">Texas Workforce Commission&apos;s child labor page</a>.</li>
            <li><strong>No dangerous work.</strong> Don&apos;t post or accept work on roofs or tall ladders, with chainsaws or other dangerous power tools, involving driving, or with chemicals beyond normal household cleaners. Guardians decide whether any equipment, like a lawn mower, is okay for their student to use.</li>
            <li>Work should happen outside school hours, in safe and visible places, with a guardian informed of where and when.</li>
          </ul>

          <h2>8. Safety rules</h2>
          <p>Keep in-app conversations respectful and about the work. Do not share passwords or payment card details in chat, and do not ask a student to keep anything from their guardian. You may not post anything false, unsafe, illegal, discriminatory, harassing, sexual, or violent, and you may not use Launch Lane to advertise unrelated products, collect people&apos;s information, or contact students outside the purpose of a listing or job. Report any concern to <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>, or use the report button in a conversation. If someone is in danger, call 911.</p>

          <h2>9. Honest listings</h2>
          <p>Describe your service, job, experience, and pay honestly. Don&apos;t claim certifications, licenses, insurance, or experience you don&apos;t have. Launch Lane doesn&apos;t have ratings or reviews; don&apos;t post fake reviews or testimonials anywhere on the site.</p>

          <h2>10. What you post, and copyright</h2>
          <p>You keep ownership of the text, photos, and logos you submit. You give Launch Lane permission to display them on the site and in related emails so your listing, post, or application can work. Only upload photos and logos you made or have the right to use, and don&apos;t upload photos of other people without their permission.</p>
          <p>If you believe something on Launch Lane uses your work or your image without permission, email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a> with a link to it and an explanation. We&apos;ll review it promptly and remove it if it shouldn&apos;t be there.</p>

          <h2>11. No guarantees</h2>
          <p>Launch Lane is provided &ldquo;as is.&rdquo; We review content to help keep the community safe, but we do not run background checks and cannot guarantee the quality, safety, or legality of any service, job, or person, or that the site will always be available. To the fullest extent the law allows, Launch Lane and its volunteers are not liable for any loss, injury, or damage that comes from using the site or from arrangements made through it.</p>

          <h2>12. Ending your account</h2>
          <p>You can stop using Launch Lane at any time and ask us to delete your account by emailing <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>. A guardian can ask us to pause or delete their student&apos;s account at any time. We may suspend or close accounts that break these terms.</p>

          <h2>13. Changes</h2>
          <p>We may update these terms as Launch Lane grows. We&apos;ll change the date at the top, and important changes will be shown on the site. Continuing to use Launch Lane after an update means you accept the new terms.</p>

          <h2>14. Contact</h2>
          <p>These terms are governed by the laws of Texas. Launch Lane is based in Farmers Branch, Texas. Questions? Email <a href="mailto:contact@launch-laneco.com">contact@launch-laneco.com</a>. See also our <Link href="/privacy">Privacy Policy</Link>, <Link href="/cookies">Cookie Policy</Link>, and <Link href="/accessibility">Accessibility statement</Link>.</p>
        </div>
      </div>
    </section>
  );
}
