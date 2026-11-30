import { Link } from "wouter";
import ListingsBrowser from "@/components/ListingsBrowser";
import { site } from "@/lib/site";

export const metadata = { title: "Explore Services" };

export default function ListingsPage() {
  return (
    <>
      <section className="page-head">
        <div className="wrap">
          <p className="eyebrow">Explore Services</p>
          <h1>Student services &amp; neighborhood jobs</h1>
          <p>See what {site.community} students offer, or find a neighbor's job and apply through Launch Lane. Conversations happen in a group chat with the student's parent or guardian.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <ListingsBrowser />
          <div className="hero-actions" style={{ marginTop: 40 }}>
            <Link href="/students#apply" className="btn btn-teal">Offer a service</Link>
            <Link href="/residents#post-a-job" className="btn btn-outline">Post a job</Link>
          </div>
        </div>
      </section>
    </>
  );
}
