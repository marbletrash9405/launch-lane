/**
 * Sample data for reviewers, added and removed from /admin.
 *
 * Every sample person is a users row with is_demo = true; everything else
 * (profiles, businesses, jobs, bookings, applications, chats) belongs to them
 * and is deleted with them. Three of them can log in with Clerk test emails
 * (an address containing "+clerk_test", verification code 424242), which work
 * on Clerk development instances. Emails to +clerk_test addresses are only
 * written to the admin email log, never sent.
 */
import { clerkClient } from "@clerk/express";
import {
  and,
  bookingsTable,
  businessesTable,
  chatMessagesTable,
  chatThreadParticipantsTable,
  chatThreadsTable,
  db,
  eq,
  guardianApprovalsTable,
  inArray,
  jobApplicationsTable,
  jobsTable,
  residentProfilesTable,
  sql,
  studentProfilesTable,
  usersTable,
} from "@workspace/db";
import { logger } from "./logger";

export const DEMO_CODE = "424242";
const demoEmail = (slug: string) => `demo.${slug}+clerk_test@example.com`;

export const DEMO_LOGINS = [
  { role: "student", name: "Sam Rivera", email: demoEmail("sam"), note: "Student with live businesses, a booking chat and an opening" },
  { role: "resident", name: "Nina Brooks", email: demoEmail("nina"), note: "Resident with open jobs, bookings and applicants" },
  { role: "guardian", name: "Pat Rivera", email: demoEmail("pat"), note: "Sam's parent: sees Sam's activity and chats" },
] as const;

const day = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * day);

type Student = { slug: string; first: string; last: string; age: number; guardian: string };
const STUDENTS: Student[] = [
  { slug: "sam", first: "Sam", last: "Rivera", age: 16, guardian: "Pat Rivera" },
  { slug: "maya", first: "Maya", last: "Chen", age: 15, guardian: "Lin Chen" },
  { slug: "jordan", first: "Jordan", last: "Patel", age: 17, guardian: "Ravi Patel" },
  { slug: "ava", first: "Ava", last: "Johnson", age: 14, guardian: "Dana Johnson" },
  { slug: "leo", first: "Leo", last: "Martinez", age: 16, guardian: "Rosa Martinez" },
  { slug: "priya", first: "Priya", last: "Shah", age: 17, guardian: "Meera Shah" },
];
const RESIDENTS = [
  { slug: "nina", first: "Nina", last: "Brooks", street: "Mercer Pkwy", number: 4120 },
  { slug: "omar", first: "Omar", last: "Haddad", street: "Mercer Pkwy", number: 4388 },
  { slug: "grace", first: "Grace", last: "Kim", street: "Mercer Pkwy", number: 4502 },
];

type Category = typeof businessesTable.$inferInsert.category;
const BUSINESSES: { owner: string; name: string; category: Category; description: string; pricing: string; status?: "pending_review" | "pending_guardian" }[] = [
  { owner: "sam", name: "Sam's Bin Wash", category: "Bin cleaning", description: "I rinse, scrub and deodorize your trash and recycling bins right after pickup day, using eco-friendly soap.", pricing: "$10 per bin, $18 for two" },
  { owner: "sam", name: "Curbside Bin Service", category: "Bin cleaning", description: "Forget pickup day? I roll your bins to the curb the night before and bring them back in after.", pricing: "$15 per month" },
  { owner: "maya", name: "Maya's Math Help", category: "Tutoring", description: "Patient tutoring for elementary and middle school math, from times tables to pre-algebra. I bring practice sheets.", pricing: "$15 per hour" },
  { owner: "maya", name: "Reading Buddies", category: "Tutoring", description: "Reading practice and homework help for K–3 kids, with fun books and a sticker chart.", pricing: "$12 per 45 minutes" },
  { owner: "jordan", name: "Jordan's Lawn Care", category: "Lawn care", description: "Mowing, edging and blowing for front and back yards. I have my own mower and trimmer.", pricing: "$30 per yard" },
  { owner: "jordan", name: "Leaf & Weed Cleanup", category: "Lawn care", description: "Raking leaves, pulling weeds and bagging yard waste so your yard is ready for the season.", pricing: "From $25" },
  { owner: "ava", name: "Paws on Mercer", category: "Pet care", description: "Dog walking and pet sitting after school and on weekends. I've walked my family's two dogs for years.", pricing: "$12 per 30-minute walk" },
  { owner: "ava", name: "Weekend Babysitting", category: "Babysitting", description: "Board games, crafts and bedtime routines for kids 4 and up. I often watch my younger cousins.", pricing: "$14 per hour" },
  { owner: "leo", name: "Tech Help for Neighbors", category: "Digital support", description: "Set up phones, printers and Wi-Fi, or learn video calls and photo backups at your own pace.", pricing: "$15 per visit" },
  { owner: "leo", name: "Garage & Haul Away", category: "Hauling", description: "I help clear out garages and carry boxes or furniture to the curb or donation drop-off.", pricing: "$20 per hour" },
  { owner: "priya", name: "Priya's Party Helpers", category: "Others", description: "Setting up decorations, serving snacks and cleaning up after birthday parties and gatherings.", pricing: "$15 per hour" },
  { owner: "priya", name: "Social Media Starter", category: "Digital support", description: "I make simple Instagram and Facebook posts and flyers for small local businesses.", pricing: "$25 per 5 posts" },
  { owner: "maya", name: "Science Fair Coaching", category: "Tutoring", description: "Help planning and presenting a science fair project, from the question to the trifold.", pricing: "$15 per hour", status: "pending_review" },
  { owner: "leo", name: "Car Wash Saturdays", category: "Others", description: "Hand car washes in your driveway with my own buckets and supplies.", pricing: "$15 per car", status: "pending_guardian" },
];

const JOBS: { poster: string; title: string; category: Category; description: string; timing: string; pay: string; status?: "pending_review" | "filled" }[] = [
  { poster: "nina", title: "Walk my golden retriever", category: "Pet care", description: "Friendly 4-year-old dog needs a 30-minute walk on weekday afternoons.", timing: "Mon–Fri, 4–5pm", pay: "$12 per walk" },
  { poster: "nina", title: "Help set up for a birthday party", category: "Others", description: "Hang decorations and set tables for my daughter's 8th birthday in the backyard.", timing: "Saturday Dec 12, 10am–1pm", pay: "$45 total" },
  { poster: "omar", title: "Rake and bag front yard leaves", category: "Lawn care", description: "Medium front yard with two oak trees. Bags and rakes provided.", timing: "This weekend", pay: "$35" },
  { poster: "omar", title: "Math tutor for 5th grader", category: "Tutoring", description: "Weekly help with fractions and word problems before tests.", timing: "Tuesdays 5–6pm", pay: "$15 per hour" },
  { poster: "grace", title: "Set up my new printer", category: "Digital support", description: "Connect a new wireless printer to two laptops and an iPad.", timing: "Any weekday evening", pay: "$20" },
  { poster: "grace", title: "Move boxes to the garage", category: "Hauling", description: "About 15 boxes from an upstairs closet to the garage shelves.", timing: "Sunday afternoon", pay: "$30" },
  { poster: "omar", title: "Clean out recycling bins", category: "Bin cleaning", description: "Two recycling bins need a good scrub.", timing: "After Thursday pickup", pay: "$20", status: "pending_review" },
  { poster: "nina", title: "Babysit two kids on a Friday", category: "Babysitting", description: "Ages 6 and 9, pizza dinner and a movie.", timing: "Friday 6–10pm", pay: "$60", status: "filled" },
];

export async function demoDataStatus() {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable)
    .where(eq(usersTable.isDemo, true));
  return { loaded: (row?.count ?? 0) > 0, demoUsers: row?.count ?? 0 };
}

/** Finds or creates the Clerk user for a demo login; returns its id. */
async function ensureClerkUser(email: string, first: string, last: string) {
  const existing = await clerkClient.users.getUserList({ emailAddress: [email] });
  const found = Array.isArray(existing) ? existing[0] : existing.data?.[0];
  if (found) return found.id;
  const created = await clerkClient.users.createUser({
    emailAddress: [email],
    firstName: first,
    lastName: last,
    skipPasswordRequirement: true,
  });
  return created.id;
}

export async function addDemoData() {
  if ((await demoDataStatus()).loaded) throw new Error("Demo data is already loaded.");

  // Clerk accounts for the three demo logins (outside the DB transaction).
  const loginIds = new Map<string, string>();
  for (const login of DEMO_LOGINS) {
    const [first, ...rest] = login.name.split(" ");
    loginIds.set(login.email, await ensureClerkUser(login.email, first, rest.join(" ")));
  }

  await db.transaction(async (tx) => {
    const ids = new Map<string, string>();
    const addUser = async (slug: string, name: string, role: "student" | "resident" | "guardian") => {
      const email = demoEmail(slug);
      const [user] = await tx
        .insert(usersTable)
        .values({ authId: loginIds.get(email) ?? `demo:${slug}`, email, name, role, isDemo: true, createdAt: ago(30) })
        .returning({ id: usersTable.id });
      ids.set(slug, user.id);
      return user.id;
    };

    for (const s of STUDENTS) {
      const id = await addUser(s.slug, `${s.first} ${s.last}`, "student");
      const guardianSlug = s.slug === "sam" ? "pat" : `${s.slug}.parent`;
      await tx.insert(studentProfilesTable).values({
        userId: id,
        age: s.age,
        homeAddress: `${4100 + STUDENTS.indexOf(s) * 37} Mercer Pkwy, Farmers Branch, TX 75234`,
        guardianName: s.guardian,
        guardianEmail: demoEmail(guardianSlug),
      });
    }
    await addUser("pat", "Pat Rivera", "guardian");
    for (const r of RESIDENTS) {
      const id = await addUser(r.slug, `${r.first} ${r.last}`, "resident");
      await tx.insert(residentProfilesTable).values({
        userId: id,
        homeAddress: `${r.number} ${r.street}, Farmers Branch, TX 75234`,
        streetName: r.street,
      });
    }

    const businessIds = new Map<string, string>();
    for (const [index, b] of BUSINESSES.entries()) {
      const [row] = await tx
        .insert(businessesTable)
        .values({
          ownerId: ids.get(b.owner)!,
          name: b.name,
          category: b.category,
          description: b.description,
          pricingText: b.pricing,
          photoPaths: [],
          status: b.status ?? "live",
          createdAt: ago(28 - index * 2),
          updatedAt: ago(28 - index * 2),
        })
        .returning({ id: businessesTable.id });
      businessIds.set(b.name, row.id);
    }

    const jobIds = new Map<string, string>();
    for (const [index, j] of JOBS.entries()) {
      const [row] = await tx
        .insert(jobsTable)
        .values({
          residentId: ids.get(j.poster)!,
          title: j.title,
          category: j.category,
          description: j.description,
          timing: j.timing,
          payText: j.pay,
          status: j.status ?? "open",
          createdAt: ago(20 - index * 2),
          updatedAt: ago(20 - index * 2),
        })
        .returning({ id: jobsTable.id });
      jobIds.set(j.title, row.id);
    }
    // An opening at Sam's business.
    const [opening] = await tx
      .insert(jobsTable)
      .values({
        residentId: ids.get("sam")!,
        businessId: businessIds.get("Sam's Bin Wash")!,
        title: "Weekend bin-wash helper",
        category: "Bin cleaning",
        description: "Help me rinse and scrub bins on Saturday mornings. Gloves and supplies provided.",
        timing: "Saturdays 9am–noon",
        payText: "$12 per hour",
        status: "open",
        createdAt: ago(3),
      })
      .returning({ id: jobsTable.id });

    // Applications in each status.
    const apply = async (jobId: string, student: string, status: typeof jobApplicationsTable.$inferInsert.status, message: string, availability: string, otherJob?: string) => {
      const [row] = await tx
        .insert(jobApplicationsTable)
        .values({
          jobId,
          studentId: ids.get(student)!,
          message,
          hasOtherJob: Boolean(otherJob),
          otherJobDetails: otherJob ?? null,
          availability,
          status,
          createdAt: ago(4),
        })
        .returning({ id: jobApplicationsTable.id });
      return row.id;
    };
    await apply(jobIds.get("Walk my golden retriever")!, "ava", "applied", "I walk two dogs on our street every week and love big dogs.", "Weekdays after 3:30pm");
    await apply(jobIds.get("Walk my golden retriever")!, "jordan", "pending_review", "I've had a golden retriever for 6 years.", "Mon, Wed, Fri afternoons", "Grocery bagger, Sat 9am–1pm");
    await apply(jobIds.get("Math tutor for 5th grader")!, "maya", "applied", "I tutor fractions and word problems and got an A in Algebra I.", "Tuesdays and Thursdays after 4pm");
    await apply(jobIds.get("Set up my new printer")!, "leo", "declined", "I set up printers for my family and neighbors.", "Weekday evenings");
    await apply(opening.id, "jordan", "applied", "I can help scrub bins on Saturdays and I'm on time.", "Saturday mornings", "Lifeguard, Sundays 10am–4pm");
    const filledApp = await apply(jobIds.get("Babysit two kids on a Friday")!, "ava", "guardian_approved", "Red Cross babysitting certified, with experience with ages 5–10.", "Friday evenings");

    // Bookings in different states.
    const book = async (business: string, resident: string, status: typeof bookingsTable.$inferInsert.status, message: string, timing: string) => {
      const [row] = await tx
        .insert(bookingsTable)
        .values({ businessId: businessIds.get(business)!, residentId: ids.get(resident)!, message, preferredTiming: timing, status, createdAt: ago(6), updatedAt: ago(5) })
        .returning({ id: bookingsTable.id });
      return row.id;
    };
    const acceptedBooking = await book("Sam's Bin Wash", "nina", "accepted", "Two bins, please. They're on the side of the garage.", "Thursday afternoon");
    await book("Sam's Bin Wash", "omar", "requested", "Can you clean three bins this week?", "Any weekday");
    await book("Maya's Math Help", "omar", "completed", "Fractions help before Friday's test.", "Tuesday 5pm");
    await book("Jordan's Lawn Care", "grace", "declined", "Front yard mow, please.", "This Saturday");
    await book("Paws on Mercer", "nina", "requested", "Walks while we're away Dec 20–23.", "Dec 20–23, mornings");

    // Group chats for the accepted booking and the filled job.
    const thread = async (source: { bookingId?: string; jobApplicationId?: string }, student: string, resident: string, guardianEmail: string, messages: [string, "student" | "resident" | "guardian", string][]) => {
      const [t] = await tx
        .insert(chatThreadsTable)
        .values({ ...source, studentId: ids.get(student)!, residentId: ids.get(resident)!, guardianEmail, createdAt: ago(5), updatedAt: ago(1) })
        .returning({ id: chatThreadsTable.id });
      await tx.insert(chatThreadParticipantsTable).values([
        { threadId: t.id, userId: ids.get(student)!, email: demoEmail(student), role: "student", lastReadAt: ago(1) },
        { threadId: t.id, userId: ids.get(resident)!, email: demoEmail(resident), role: "resident", lastReadAt: ago(2) },
        { threadId: t.id, userId: guardianEmail === demoEmail("pat") ? ids.get("pat")! : null, email: guardianEmail, role: "guardian", lastReadAt: ago(2) },
      ]);
      for (const [i, [who, role, text]] of messages.entries()) {
        await tx.insert(chatMessagesTable).values({ threadId: t.id, senderId: ids.get(who)!, senderRole: role, text, createdAt: new Date(ago(4).getTime() + i * 3600_000) });
      }
    };
    await thread({ bookingId: acceptedBooking }, "sam", "nina", demoEmail("pat"), [
      ["nina", "resident", "Hi Sam! Thursday after 3 works great. The bins are by the side gate."],
      ["sam", "student", "Sounds good! I'll bring my own soap and brush. It should take about 30 minutes."],
      ["pat", "guardian", "Thanks Nina, I'll drop Sam off and pick him up."],
    ]);
    await thread({ jobApplicationId: filledApp }, "ava", "nina", demoEmail("ava.parent"), [
      ["nina", "resident", "Thanks Ava! The kids are excited. Pizza is ordered for 6:30."],
      ["ava", "student", "Great, see you Friday at 6!"],
    ]);
  });

  return demoDataStatus();
}

export async function removeDemoData() {
  const demoUsers = await db
    .select({ id: usersTable.id, authId: usersTable.authId })
    .from(usersTable)
    .where(eq(usersTable.isDemo, true));
  if (!demoUsers.length) return { removedUsers: 0 };
  const userIds = demoUsers.map((u) => u.id);

  await db.transaction(async (tx) => {
    // Guardian links that point at demo businesses or demo job applications.
    const businessIds = (await tx.select({ id: businessesTable.id }).from(businessesTable).where(inArray(businessesTable.ownerId, userIds))).map((r) => r.id);
    const applicationIds = (await tx.select({ id: jobApplicationsTable.id }).from(jobApplicationsTable).where(inArray(jobApplicationsTable.studentId, userIds))).map((r) => r.id);
    if (businessIds.length) {
      await tx.delete(guardianApprovalsTable).where(and(eq(guardianApprovalsTable.targetType, "business"), inArray(guardianApprovalsTable.targetId, businessIds)));
    }
    if (applicationIds.length) {
      await tx.delete(guardianApprovalsTable).where(and(eq(guardianApprovalsTable.targetType, "job_application"), inArray(guardianApprovalsTable.targetId, applicationIds)));
    }
    // Profiles, businesses, jobs, bookings, applications and chats cascade.
    await tx.delete(usersTable).where(and(eq(usersTable.isDemo, true), inArray(usersTable.id, userIds)));
  });

  for (const user of demoUsers) {
    if (!user.authId.startsWith("user_")) continue;
    try {
      await clerkClient.users.deleteUser(user.authId);
    } catch (error) {
      logger.warn({ err: error }, "Could not delete a demo Clerk user");
    }
  }
  return { removedUsers: demoUsers.length };
}
