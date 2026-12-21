import RequestButton from "./RequestButton";

export default function ListingCard({ listing }) {
  const isOffer = listing.type === "offering";

  return (
    <article className={`listing ${isOffer ? "offering" : "job"}`} data-testid={`card-listing-${listing.id}`}>
      <span className={`pill ${isOffer ? "pill-offer" : "pill-job"}`}>
        {isOffer ? "Student service" : listing.businessName ? "Opening" : "Job"}
      </span>
      {listing.isDemo && (
        <span className="pill pill-sample" title="Sample listing added to show how Launch Lane works. Not a real student or neighbor." data-testid={`pill-sample-${listing.id}`}>
          Sample listing
        </span>
      )}
      <div className={listing.logoUrl ? "listing-title-with-logo" : undefined}>
        {listing.logoUrl && <img className="listing-logo" src={listing.logoUrl} alt={`${listing.title} logo`} loading="lazy" data-testid={`img-listing-logo-${listing.id}`} />}
        <div>
        <h3 data-testid={`text-listing-title-${listing.id}`}>{listing.title}</h3>
        <p className="cat" data-testid={`text-listing-category-${listing.id}`}>{listing.category}</p>
        </div>
      </div>
      <p className="desc" data-testid={`text-listing-description-${listing.id}`}>{listing.description}</p>

      {listing.pricingText && <p className="listing-price" data-testid={`text-listing-price-${listing.id}`}>{listing.pricingText}</p>}

      {listing.photoUrls?.length > 0 && (
        <div className="public-listing-photos" data-testid={`photos-listing-${listing.id}`}>
          {listing.photoUrls.slice(0, 3).map((url, index) => <img key={`${url}-${index}`} src={url} alt={`Photo ${index + 1} of ${listing.title}`} loading="lazy" data-testid={`img-listing-${listing.id}-${index}`} />)}
        </div>
      )}

      {!isOffer && (listing.timing || listing.pay) && (
        <dl className="job-meta">
          {listing.timing && (<><dt>When</dt><dd>{listing.timing}</dd></>)}
          {listing.pay && (<><dt>Pay</dt><dd>{listing.pay}</dd></>)}
        </dl>
      )}

      <div className="listing-foot">
        <div className="who">
          <strong>{listing.name}</strong>
          {isOffer ? "Student" : listing.businessName ? "Student business · hiring" : listing.street ? `${listing.street}, Mercer Crossing` : "Mercer Crossing"}
        </div>
        <RequestButton listing={listing} />
      </div>
    </article>
  );
}
