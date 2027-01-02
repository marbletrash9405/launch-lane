import { Router } from "express";
import {
  AuthUserResponse,
  RegisterAccountInput,
  ResidentProfileInput,
  StudentProfileInput,
} from "@workspace/api-zod";
import {
  db,
  and,
  eq,
  residentProfilesTable,
  studentProfilesTable,
  usersTable,
  businessesTable,
  jobApplicationsTable,
  type User,
} from "@workspace/db";
import {
  findUser,
  findOrProvisionAdmin,
  getIdentity,
  requireSignedIn,
  resolveUserRole,
} from "../lib/authorization";
import { deriveResidentStreetName } from "../lib/resident-street";
import { inboxKey } from "../lib/guardian-email";
import { createRateLimiter } from "../lib/rate-limit";
// @ts-ignore - this module preserves the JavaScript email delivery helper.
import { sendNotification } from "../lib/notify.js";

const STREET_ERROR = "Enter just the name of the street you live on, like Mercer Parkway.";

const router = Router();
const profileLimiter = createRateLimiter({
  name: "profile",
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Too many profile changes. Please wait a few minutes and try again.",
});

async function accountResponse(user: User, identity: ReturnType<typeof getIdentity>) {
  const resolvedUser = await resolveUserRole(user, identity);
  let profileComplete = true;

  if (resolvedUser.role === "student") {
    const [profile] = await db
      .select({ userId: studentProfilesTable.userId })
      .from(studentProfilesTable)
      .where(eq(studentProfilesTable.userId, resolvedUser.id))
      .limit(1);
    profileComplete = Boolean(profile);
  } else if (resolvedUser.role === "resident") {
    const [profile] = await db
      .select({ userId: residentProfilesTable.userId })
      .from(residentProfilesTable)
      .where(eq(residentProfilesTable.userId, resolvedUser.id))
      .limit(1);
    profileComplete = Boolean(profile);
  }

  return AuthUserResponse.parse({
    firstName: identity.firstName || resolvedUser.name.split(" ")[0],
    email: identity.email,
    role: resolvedUser.role,
    profileComplete,
  });
}

router.post("/auth/register", requireSignedIn, async (req, res) => {
  const parsed = RegisterAccountInput.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose Student, Resident, or Parent / Guardian to continue." });
    return;
  }

  const identity = getIdentity(res);
  try {
    let user = await findUser(identity.authId);

    if (!user) {
      const [sameEmail] = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, identity.email))
        .limit(1);
      if (sameEmail) {
        res.status(409).json({ error: "This email is already linked to another account." });
        return;
      }

      const [created] = await db
        .insert(usersTable)
        .values({
          authId: identity.authId,
          email: identity.email,
          name: identity.name,
          role: parsed.data.role,
        })
        .returning();
      user = created;
    } else if (user.email !== identity.email || user.name !== identity.name) {
      const [updated] = await db
        .update(usersTable)
        .set({ email: identity.email, name: identity.name })
        .where(eq(usersTable.id, user.id))
        .returning();
      user = updated ?? user;
    }

    res.json(await accountResponse(user, identity));
  } catch (error) {
    req.log.error({ err: error }, "Could not register Launch Lane account");
    res.status(500).json({ error: "We couldn't set up your account. Please try again." });
  }
});

router.get("/auth/me", requireSignedIn, async (req, res) => {
  const identity = getIdentity(res);
  try {
    const user = await findOrProvisionAdmin(identity);
    if (!user) {
      res.status(404).json({ error: "Choose a role to finish setting up your account." });
      return;
    }
    res.json(await accountResponse(user, identity));
  } catch (error) {
    req.log.error({ err: error }, "Could not load Launch Lane account");
    res.status(500).json({ error: "We couldn't load your account. Please try again." });
  }
});

router.patch("/auth/profile", profileLimiter, requireSignedIn, async (req, res) => {
  const identity = getIdentity(res);
  try {
    const existingUser = await findUser(identity.authId);
    if (!existingUser) {
      res.status(404).json({ error: "Choose a role before completing your profile." });
      return;
    }

    const user = await resolveUserRole(existingUser, identity);
    if (user.role === "admin") {
      res.status(403).json({ error: "Admin accounts do not need a profile." });
      return;
    }

    // The profile form has an "I agree to the Terms and Privacy Policy" box.
    // It must be ticked the first time; we record when, as proof of consent.
    const { acceptTerms, ...profileBody } = (req.body ?? {}) as Record<string, unknown>;
    const [termsRow] = await db
      .select({ termsAcceptedAt: usersTable.termsAcceptedAt })
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .limit(1);
    const needsTerms = !termsRow?.termsAcceptedAt;
    if (needsTerms && acceptTerms !== true && (user.role === "student" || user.role === "resident")) {
      res.status(400).json({ error: "Please agree to the Terms of Use and Privacy Policy to finish your profile." });
      return;
    }
    const markTermsAccepted = async () => {
      if (needsTerms && acceptTerms === true) {
        await db.update(usersTable).set({ termsAcceptedAt: new Date() }).where(eq(usersTable.id, user.id));
      }
    };

    if (user.role === "student") {
      const parsed = StudentProfileInput.safeParse(profileBody);
      if (!parsed.success) {
        res.status(400).json({ error: "Enter an age from 13 to 18 and all required student profile details." });
        return;
      }
      // We only keep the street. If someone types a full address anyway, the
      // house number, unit, city and ZIP are dropped before anything is saved.
      const street = deriveResidentStreetName(parsed.data.homeAddress);
      if (!street) {
        res.status(400).json({ error: STREET_ERROR });
        return;
      }
      parsed.data.homeAddress = street;

      // The guardian's approval only means something if it isn't the student.
      const guardianEmail = parsed.data.guardianEmail.trim().toLowerCase();
      if (inboxKey(guardianEmail) === inboxKey(identity.email)) {
        res.status(400).json({ error: "Enter your parent or guardian's own email, not yours. They approve what you list or apply for." });
        return;
      }
      const [guardianAccount] = await db
        .select({ role: usersTable.role })
        .from(usersTable)
        .where(eq(usersTable.email, guardianEmail))
        .limit(1);
      if (guardianAccount?.role === "student") {
        res.status(400).json({ error: "That email belongs to a student account. Enter your parent or guardian's email." });
        return;
      }

      const [previous] = await db
        .select()
        .from(studentProfilesTable)
        .where(eq(studentProfilesTable.userId, user.id))
        .limit(1);
      if (previous && previous.guardianEmail !== guardianEmail) {
        // Typos can be fixed before anything is submitted. After that a student
        // can't swap in someone else to approve for them.
        const [business] = await db.select({ id: businessesTable.id }).from(businessesTable)
          .where(eq(businessesTable.ownerId, user.id)).limit(1);
        const [application] = await db.select({ id: jobApplicationsTable.id }).from(jobApplicationsTable)
          .where(eq(jobApplicationsTable.studentId, user.id)).limit(1);
        if (business || application) {
          res.status(403).json({ error: "For safety, your guardian's email can't be changed here. Ask your parent or guardian to email contact@launch-laneco.com." });
          return;
        }
      }

      await db
        .insert(studentProfilesTable)
        .values({
          userId: user.id,
          ...parsed.data,
          guardianEmail: parsed.data.guardianEmail.toLowerCase(),
        })
        .onConflictDoUpdate({
          target: studentProfilesTable.userId,
          set: {
            ...parsed.data,
            guardianEmail: parsed.data.guardianEmail.toLowerCase(),
          },
        });
      if (previous && (previous.age !== parsed.data.age || previous.homeAddress !== parsed.data.homeAddress)) {
        await sendNotification({
          subject: `Student profile changed: ${user.name}`,
          intro: "A student changed their age or street. Check that it looks right.",
          rows: [
            ["Student", `${user.name} (${identity.email})`],
            ["Age", `${previous.age} → ${parsed.data.age}`],
            ["Street", `${previous.homeAddress} → ${parsed.data.homeAddress}`],
            ["Guardian", `${parsed.data.guardianName} (${guardianEmail})`],
          ],
        });
      }
    } else if (user.role === "resident") {
      const parsed = ResidentProfileInput.safeParse(profileBody);
      if (!parsed.success) {
        res.status(400).json({ error: "Enter the street you live on to finish your profile." });
        return;
      }
      const street = deriveResidentStreetName(parsed.data.homeAddress);
      if (!street) {
        res.status(400).json({ error: STREET_ERROR });
        return;
      }
      parsed.data.homeAddress = street;
      await db
        .insert(residentProfilesTable)
        .values({
          userId: user.id,
          ...parsed.data,
          streetName: street,
        })
        .onConflictDoUpdate({
          target: residentProfilesTable.userId,
          set: {
            ...parsed.data,
            streetName: street,
          },
        });
    } else {
      res.status(403).json({ error: "Parent / Guardian accounts do not have a profile to complete." });
      return;
    }
    await markTermsAccepted();

    res.json(await accountResponse(user, identity));
  } catch (error) {
    req.log.error({ err: error }, "Could not save private Launch Lane profile");
    res.status(500).json({ error: "We couldn't save your profile. Please try again." });
  }
});

export default router;
