import { useEffect, useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useSearchListings, getSearchListingsQueryKey } from "@workspace/api-client-react";
import ListingCard from "./ListingCard";
import { categories } from "@/data/categories";

const TABS = [
  { id: "all", label: "All" },
  { id: "offering", label: "Student services" },
  { id: "job", label: "Jobs" },
];
const SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "name", label: "Name A–Z" },
];
const PAGE_SIZE = 12;

function readUrl() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type");
  const category = params.get("category");
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  return {
    q: (params.get("q") ?? "").slice(0, 100),
    type: TABS.some((t) => t.id === type) ? type : "all",
    category: categories.includes(category) ? category : "",
    sort: SORTS.some((s) => s.id === sort) || sort === "relevance" ? sort : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

// Search results card shape -> the shape ListingCard and RequestButton use.
function toCard(item) {
  return item.kind === "offering"
    ? { ...item, type: "offering", name: item.studentName ?? "Student", pricingText: item.priceText }
    : {
        ...item,
        type: "job",
        name: item.businessName || "Mercer Crossing neighbor",
        street: item.streetName ?? "",
        pay: item.priceText,
        payText: item.priceText,
      };
}

function pageList(current, total) {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  return [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
}

/**
 * Explore search. Searching, filtering, sorting and paging all happen in the
 * database (GET /api/listings/search); the browser only ever holds one page.
 * The current search lives in the address bar so it can be shared or refreshed.
 */
export default function ListingsBrowser() {
  const [state, setState] = useState(readUrl);
  const [typed, setTyped] = useState(state.q);

  // Debounce typing before searching.
  useEffect(() => {
    if (typed === state.q) return undefined;
    const timer = setTimeout(() => setState((s) => ({ ...s, q: typed, page: 1, sort: s.sort === "relevance" ? "" : s.sort })), 300);
    return () => clearTimeout(timer);
  }, [typed, state.q]);

  // Keep the address bar in step.
  useEffect(() => {
    const params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.type !== "all") params.set("type", state.type);
    if (state.category) params.set("category", state.category);
    if (state.sort) params.set("sort", state.sort);
    if (state.page > 1) params.set("page", String(state.page));
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", next);
  }, [state]);

  const params = useMemo(() => ({
    ...(state.q ? { q: state.q } : {}),
    type: state.type,
    ...(state.category ? { category: state.category } : {}),
    ...(state.sort ? { sort: state.sort } : {}),
    page: state.page,
    pageSize: PAGE_SIZE,
  }), [state]);
  const query = useSearchListings(params, {
    query: { queryKey: getSearchListingsQueryKey(params), placeholderData: keepPreviousData },
  });
  const result = query.data;
  const items = (result?.items ?? []).map(toCard);
  const totalPages = result?.totalPages ?? 1;

  function update(change) {
    setState((s) => ({ ...s, ...change, page: change.page ?? 1 }));
    if (change.page) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <div className="filters">
        <input
          className="input search"
          type="search"
          placeholder="Search, e.g. lawn, dog, tutoring"
          aria-label="Search listings"
          value={typed}
          maxLength={100}
          onChange={(e) => setTyped(e.target.value)}
          data-testid="input-search-listings"
        />
        <div className="tabs" role="group" aria-label="Listing type">
          {TABS.map((t) => (
            <button key={t.id} aria-pressed={state.type === t.id} onClick={() => update({ type: t.id })} data-testid={`button-listing-tab-${t.id}`}>
              {t.label}
            </button>
          ))}
        </div>
        <select className="select" aria-label="Filter by category" value={state.category} onChange={(e) => update({ category: e.target.value })} data-testid="select-listing-category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select" aria-label="Sort listings" value={state.sort || (state.q ? "relevance" : "newest")} onChange={(e) => update({ sort: e.target.value })} data-testid="select-listing-sort">
          {state.q && <option value="relevance">Best match</option>}
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      <p className="result-count" data-testid="text-listing-result-count" aria-live="polite">
        {query.isLoading ? "Searching…" : `${result?.total ?? 0} ${(result?.total ?? 0) === 1 ? "listing" : "listings"}`}
        {result && result.total > PAGE_SIZE ? ` · page ${result.page} of ${totalPages}` : ""}
      </p>

      <h2 className="sr-only">Listings</h2>
      {query.isError ? (
        <div className="empty" role="alert" data-testid="error-explore-listings">
          We couldn&apos;t load listings. <button type="button" className="text-button" onClick={() => query.refetch()} data-testid="button-retry-explore-listings">Try again</button>
        </div>
      ) : query.isLoading ? (
        <div className="empty" data-testid="loading-explore-listings">Loading local services…</div>
      ) : items.length ? (
        <div className={`grid-3${query.isFetching ? " is-refreshing" : ""}`}>
          {items.map((l) => <ListingCard key={`${l.type}-${l.id}`} listing={l} />)}
        </div>
      ) : (
        <div className="empty">
          Nothing matches yet. Try another search, or <a href="/residents#post-a-job">post a job</a> so students can apply.
        </div>
      )}

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Listing pages" data-testid="nav-listing-pages">
          <button type="button" className="btn btn-outline btn-sm" disabled={state.page <= 1} onClick={() => update({ page: state.page - 1 })} data-testid="button-page-prev">Previous</button>
          {pageList(state.page, totalPages).map((p, index, list) => (
            <span key={p} className="pagination-item">
              {index > 0 && p - list[index - 1] > 1 && <span className="pagination-gap" aria-hidden="true">…</span>}
              <button type="button" className="pagination-page" aria-current={p === state.page ? "page" : undefined} onClick={() => update({ page: p })} data-testid={`button-page-${p}`}>{p}</button>
            </span>
          ))}
          <button type="button" className="btn btn-outline btn-sm" disabled={state.page >= totalPages} onClick={() => update({ page: state.page + 1 })} data-testid="button-page-next">Next</button>
        </nav>
      )}
    </>
  );
}
