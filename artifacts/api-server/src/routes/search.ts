import { Router, type IRouter } from "express";
import { SearchListingsQueryParams, SearchListingsResponse } from "@workspace/api-zod";
import { db, sql } from "@workspace/db";
import { deriveResidentStreetName } from "../lib/resident-street";

const router: IRouter = Router();

const photoUrl = (path: string) => `/api/storage/objects/${path.replace(/^\/objects\//, "")}`;

/** "Lawn mowing!" -> "lawn:* & mowing:*" (prefix match on every word), or null. */
export function toTsQuery(input: string) {
  const words = input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 8);
  return words.length ? words.map((word) => `${word}:*`).join(" & ") : null;
}

// These expressions must match the GIN indexes in lib/db/src/schema
// (businesses_search_idx, jobs_search_idx) so Postgres can use them.
const BUSINESS_DOC = sql.raw(
  "to_tsvector('english', coalesce(b.name, '') || ' ' || coalesce(b.description, '') || ' ' || coalesce(b.pricing_text, ''))",
);
const JOB_DOC = sql.raw(
  "to_tsvector('english', coalesce(j.title, '') || ' ' || coalesce(j.description, '') || ' ' || coalesce(j.pay_text, '') || ' ' || coalesce(j.timing, ''))",
);

type Row = {
  kind: "offering" | "job";
  id: string;
  title: string;
  category: string;
  description: string;
  price_text: string;
  timing: string | null;
  student_name: string | null;
  street_name: string | null;
  home_address: string | null;
  business_id: string | null;
  business_name: string | null;
  photo_paths: string[] | null;
  logo_path: string | null;
  is_demo: boolean;
  created_at: Date;
  rank: number;
  total: number;
};

/**
 * GET /listings/search: live student services and open jobs, searched,
 * filtered, sorted and paged in the database. Only public fields are returned.
 */
router.get("/listings/search", async (req, res) => {
  const parsed = SearchListingsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid search." });
    return;
  }
  const q = parsed.data.q?.trim() ?? "";
  const type = parsed.data.type ?? "all";
  const category = parsed.data.category ?? null;
  const pageSize = parsed.data.pageSize ?? 12;
  const page = parsed.data.page ?? 1;
  const tsQuery = toTsQuery(q);
  const sort = parsed.data.sort ?? (tsQuery ? "relevance" : "newest");
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  const businessMatch = tsQuery
    ? sql`(${BUSINESS_DOC} @@ to_tsquery('english', ${tsQuery}) OR b.category::text ILIKE ${like})`
    : sql`true`;
  const jobMatch = tsQuery
    ? sql`(${JOB_DOC} @@ to_tsquery('english', ${tsQuery}) OR j.category::text ILIKE ${like})`
    : sql`true`;
  const businessRank = tsQuery ? sql`ts_rank(${BUSINESS_DOC}, to_tsquery('english', ${tsQuery}))` : sql`0`;
  const jobRank = tsQuery ? sql`ts_rank(${JOB_DOC}, to_tsquery('english', ${tsQuery}))` : sql`0`;
  const categoryBusiness = category ? sql`AND b.category = ${category}` : sql``;
  const categoryJob = category ? sql`AND j.category = ${category}` : sql``;

  const businessesPart = sql`
    SELECT 'offering' AS kind, b.id, b.name AS title, b.category::text AS category, b.description,
      b.pricing_text AS price_text, NULL::text AS timing, u.name AS student_name,
      NULL::text AS street_name, NULL::text AS home_address, NULL::uuid AS business_id,
      NULL::text AS business_name, b.photo_paths, b.logo_path, u.is_demo, b.created_at, ${businessRank}::float8 AS rank
    FROM businesses b JOIN users u ON u.id = b.owner_id
    WHERE b.status = 'live' ${categoryBusiness} AND ${businessMatch}`;
  // Same visibility as /jobs/public: open, no applicant waiting on a guardian,
  // and either a resident's job or an opening at a live business.
  const jobsPart = sql`
    SELECT 'job' AS kind, j.id, j.title, j.category::text AS category, j.description,
      j.pay_text AS price_text, j.timing, NULL::text AS student_name,
      rp.street_name, rp.home_address, j.business_id, bb.name AS business_name,
      NULL::text[] AS photo_paths, NULL::text AS logo_path,
      coalesce(ju.is_demo, false) AS is_demo, j.created_at, ${jobRank}::float8 AS rank
    FROM jobs j
    LEFT JOIN resident_profiles rp ON rp.user_id = j.resident_id
    LEFT JOIN businesses bb ON bb.id = j.business_id
    LEFT JOIN users ju ON ju.id = j.resident_id
    WHERE j.status = 'open' ${categoryJob} AND ${jobMatch}
      AND (CASE WHEN j.business_id IS NULL THEN rp.user_id IS NOT NULL ELSE bb.status = 'live' END)
      AND NOT EXISTS (
        SELECT 1 FROM job_applications a
        JOIN guardian_approvals g ON g.target_id = a.id AND g.target_type = 'job_application'
        WHERE a.job_id = j.id AND a.status = 'chosen' AND g.consumed_at IS NULL AND g.expires_at > now()
      )`;
  const union =
    type === "offering" ? businessesPart : type === "job" ? jobsPart : sql`${businessesPart} UNION ALL ${jobsPart}`;
  const orderBy =
    sort === "relevance"
      ? sql`rank DESC, created_at DESC, id`
      : sort === "oldest"
        ? sql`created_at ASC, id`
        : sort === "name"
          ? sql`lower(title) ASC, id`
          : sql`created_at DESC, id`;

  try {
    const result = await db.execute<Row>(sql`
      SELECT items.*, count(*) OVER()::int AS total
      FROM (${union}) AS items
      ORDER BY ${orderBy}
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`);
    const rows = result.rows;
    let total = rows[0]?.total ?? 0;
    if (!rows.length && page > 1) {
      const counted = await db.execute<{ total: number }>(
        sql`SELECT count(*)::int AS total FROM (${union}) AS items`,
      );
      total = counted.rows[0]?.total ?? 0;
    }
    res.json(
      SearchListingsResponse.parse({
        items: rows.map((row) => ({
          kind: row.kind,
          id: row.id,
          title: row.title,
          category: row.category,
          description: row.description,
          priceText: row.price_text,
          timing: row.timing,
          studentName: row.student_name ? row.student_name.trim().split(/\s+/)[0] : null,
          streetName:
            row.kind === "job" && !row.business_id
              ? row.street_name ?? deriveResidentStreetName(row.home_address ?? "")
              : null,
          businessId: row.business_id,
          businessName: row.business_name,
          photoUrls: (row.photo_paths ?? []).map(photoUrl),
          logoUrl: row.logo_path ? photoUrl(row.logo_path) : null,
          isDemo: Boolean(row.is_demo),
          createdAt: new Date(row.created_at).toISOString(),
        })),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Could not search listings");
    res.status(500).json({ error: "We couldn't search listings. Please try again." });
  }
});

export default router;
