/**
 * Account tools for the administrator: the Privacy Policy promises that people
 * can have their account deleted and that a guardian can have the guardian
 * email changed, so /admin needs a way to do both.
 */
import { clerkClient } from "@clerk/express";
import {
  and,
  bookingsTable,
  businessesTable,
  chatMessageReportsTable,
  chatMessagesTable,
  chatThreadParticipantsTable,
  chatThreadsTable,
  db,
  eq,
  guardianApprovalsTable,
  inArray,
  isNull,
  jobApplicationsTable,
  jobsTable,
  or,
  sql,
  studentProfilesTable,
  usersTable,
} from "@workspace/db";
import { inboxKey } from "./guardian-email";
import { deleteOwnerPhotos } from "./photo-storage";

export class AccountError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function findByEmail(email: string) {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(sql`lower(${usersTable.email}) = ${email.trim().toLowerCase()}`)
    .limit(1);
  if (!user) throw new AccountError(404, "No Launch Lane account uses that email.");
  if (user.role === "admin") throw new AccountError(403, "The administrator account can't be changed here.");
  return user;
}

const threadsOf = (userId: string) =>
  or(eq(chatThreadsTable.studentId, userId), eq(chatThreadsTable.residentId, userId));

export async function describeAccount(email: string) {
  const user = await findByEmail(email);
  const [profile] = await db.select().from(studentProfilesTable).where(eq(studentProfilesTable.userId, user.id)).limit(1);
  const [businesses, jobs, applications, bookings, chats, openReports] = await Promise.all([
    db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.ownerId, user.id)),
    db.select({ id: jobsTable.id }).from(jobsTable).where(eq(jobsTable.residentId, user.id)),
    db.select({ id: jobApplicationsTable.id }).from(jobApplicationsTable).where(eq(jobApplicationsTable.studentId, user.id)),
    db
      .select({ id: bookingsTable.id })
      .from(bookingsTable)
      .innerJoin(businessesTable, eq(businessesTable.id, bookingsTable.businessId))
      .where(or(eq(bookingsTable.residentId, user.id), eq(businessesTable.ownerId, user.id))),
    db.select({ id: chatThreadsTable.id }).from(chatThreadsTable).where(threadsOf(user.id)),
    db
      .select({ id: chatMessageReportsTable.id })
      .from(chatMessageReportsTable)
      .innerJoin(chatMessagesTable, eq(chatMessagesTable.id, chatMessageReportsTable.messageId))
      .innerJoin(chatThreadsTable, eq(chatThreadsTable.id, chatMessagesTable.threadId))
      .where(and(eq(chatMessageReportsTable.status, "open"), threadsOf(user.id))),
  ]);
  return {
    email: user.email,
    name: user.name,
    role: user.role,
    isDemo: user.isDemo,
    guardianName: profile?.guardianName ?? null,
    guardianEmail: profile?.guardianEmail ?? null,
    counts: {
      businesses: businesses.length,
      jobs: jobs.length,
      applications: applications.length,
      bookings: bookings.length,
      chats: chats.length,
      openReports: openReports.length,
    },
  };
}

export async function deleteAccount(email: string) {
  const user = await findByEmail(email);

  // Sign-in first: if this fails nothing else is touched, and a retry after a
  // later failure finds the sign-in already gone and carries on.
  if (user.authId.startsWith("user_")) {
    try {
      await clerkClient.users.deleteUser(user.authId);
    } catch (error) {
      if ((error as { status?: number })?.status !== 404) throw error;
    }
  }
  if (user.role === "student") await deleteOwnerPhotos(user.id);

  await db.transaction(async (tx) => {
    const businessIds = (await tx.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.ownerId, user.id))).map((r) => r.id);
    const jobIds = (await tx.select({ id: jobsTable.id }).from(jobsTable).where(eq(jobsTable.residentId, user.id))).map((r) => r.id);
    const applicationIds = (
      await tx
        .select({ id: jobApplicationsTable.id })
        .from(jobApplicationsTable)
        .where(jobIds.length
          ? or(eq(jobApplicationsTable.studentId, user.id), inArray(jobApplicationsTable.jobId, jobIds))
          : eq(jobApplicationsTable.studentId, user.id))
    ).map((r) => r.id);
    if (businessIds.length) {
      await tx.delete(guardianApprovalsTable).where(and(eq(guardianApprovalsTable.targetType, "business"), inArray(guardianApprovalsTable.targetId, businessIds)));
    }
    if (applicationIds.length) {
      await tx.delete(guardianApprovalsTable).where(and(eq(guardianApprovalsTable.targetType, "job_application"), inArray(guardianApprovalsTable.targetId, applicationIds)));
    }
    if (user.role === "guardian") {
      // Keep the guardian's seat (by email) in their student's chats, so a
      // student is never left in a conversation without one.
      await tx.update(chatThreadParticipantsTable).set({ userId: null }).where(eq(chatThreadParticipantsTable.userId, user.id));
    }
    const address = user.email.toLowerCase();
    await tx.execute(sql`
      DELETE FROM email_logs
      WHERE EXISTS (SELECT 1 FROM unnest("to" || cc) AS recipient WHERE lower(recipient) = ${address})
         OR position(${address} in lower(text)) > 0
    `);
    // Profiles, businesses, jobs, bookings, applications and chats cascade.
    await tx.delete(usersTable).where(eq(usersTable.id, user.id));
  });
  return { deleted: user.email };
}

export async function changeGuardian(email: string, guardianName: string, newEmail: string) {
  const user = await findByEmail(email);
  const guardianEmail = newEmail.trim().toLowerCase();
  const [profile] = await db.select().from(studentProfilesTable).where(eq(studentProfilesTable.userId, user.id)).limit(1);
  if (user.role !== "student" || !profile) throw new AccountError(400, "That account isn't a student with a finished profile.");
  if (inboxKey(guardianEmail) === inboxKey(user.email)) throw new AccountError(400, "The guardian's email can't be the student's own email.");
  const [other] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.email, guardianEmail)).limit(1);
  if (other?.role === "student") throw new AccountError(400, "That email belongs to a student account.");

  const previousEmail = profile.guardianEmail;
  await db.transaction(async (tx) => {
    const now = new Date();
    await tx.update(studentProfilesTable).set({ guardianName: guardianName.trim(), guardianEmail }).where(eq(studentProfilesTable.userId, user.id));
    if (guardianEmail === previousEmail.toLowerCase()) return;

    // Links already sent to the old guardian stop working. Listings go back to
    // admin review, and chosen applicants go back to "applied", so the new
    // guardian gets a fresh link.
    const businessIds = (await tx.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.ownerId, user.id))).map((r) => r.id);
    const applicationIds = (await tx.select({ id: jobApplicationsTable.id }).from(jobApplicationsTable).where(eq(jobApplicationsTable.studentId, user.id))).map((r) => r.id);
    for (const [type, ids] of [["business", businessIds], ["job_application", applicationIds]] as const) {
      if (!ids.length) continue;
      await tx
        .update(guardianApprovalsTable)
        .set({ consumedAt: now })
        .where(and(eq(guardianApprovalsTable.targetType, type), inArray(guardianApprovalsTable.targetId, ids), isNull(guardianApprovalsTable.consumedAt)));
    }
    await tx.update(businessesTable).set({ status: "pending_review", updatedAt: now }).where(and(eq(businessesTable.ownerId, user.id), eq(businessesTable.status, "pending_guardian")));
    await tx.update(jobApplicationsTable).set({ status: "applied", updatedAt: now }).where(and(eq(jobApplicationsTable.studentId, user.id), eq(jobApplicationsTable.status, "chosen")));

    // Swap the guardian's seat in this student's chats. If the new guardian is
    // already in a chat (for the other student), just remove the old seat.
    const threads = await tx.select({ id: chatThreadsTable.id }).from(chatThreadsTable).where(threadsOf(user.id));
    for (const thread of threads) {
      const seats = await tx.select().from(chatThreadParticipantsTable).where(eq(chatThreadParticipantsTable.threadId, thread.id));
      const oldSeat = seats.find((seat) => seat.role === "guardian" && seat.email.toLowerCase() === previousEmail.toLowerCase());
      if (!oldSeat) continue;
      if (seats.some((seat) => seat.email.toLowerCase() === guardianEmail)) {
        await tx.delete(chatThreadParticipantsTable).where(eq(chatThreadParticipantsTable.id, oldSeat.id));
      } else {
        await tx.update(chatThreadParticipantsTable).set({ email: guardianEmail, userId: null, lastReadAt: null, lastNotifiedAt: null }).where(eq(chatThreadParticipantsTable.id, oldSeat.id));
      }
    }
  });
  return { studentName: user.name, studentEmail: user.email, previousEmail, guardianEmail };
}
