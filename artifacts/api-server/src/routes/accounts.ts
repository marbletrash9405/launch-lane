import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { AccountError, changeGuardian, deleteAccount, describeAccount } from "../lib/accounts";
import { requireAccount, requireRole, requireSignedIn } from "../lib/authorization";
// @ts-ignore - this module preserves the JavaScript email delivery helper.
import { sendEmail } from "../lib/notify.js";

const router: IRouter = Router();
const adminAccess = [requireSignedIn, requireAccount, requireRole("admin")];
const Email = z.string().trim().email().max(200);

function fail(req: Request, res: Response, error: unknown, message: string) {
  if (error instanceof AccountError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  req.log.error({ err: error }, message);
  res.status(500).json({ error: "That didn't work. Please try again." });
}

// POST, not GET, so people's emails never end up in web addresses or logs.
router.post("/admin/accounts/lookup", ...adminAccess, async (req, res) => {
  const parsed = z.object({ email: Email }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the account's email." });
    return;
  }
  try {
    res.json(await describeAccount(parsed.data.email));
  } catch (error) {
    fail(req, res, error, "Could not look up an account");
  }
});

router.post("/admin/accounts/delete", ...adminAccess, async (req, res) => {
  const parsed = z.object({ email: Email, confirmEmail: Email }).safeParse(req.body);
  if (!parsed.success || parsed.data.email.toLowerCase() !== parsed.data.confirmEmail.toLowerCase()) {
    res.status(400).json({ error: "Type the account's email again to confirm." });
    return;
  }
  try {
    res.json(await deleteAccount(parsed.data.email));
  } catch (error) {
    fail(req, res, error, "Could not delete an account");
  }
});

router.post("/admin/accounts/guardian", ...adminAccess, async (req, res) => {
  const parsed = z
    .object({ email: Email, guardianName: z.string().trim().min(2).max(100), guardianEmail: Email })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the new guardian's name and email." });
    return;
  }
  try {
    const result = await changeGuardian(parsed.data.email, parsed.data.guardianName, parsed.data.guardianEmail);
    const first = result.studentName.trim().split(/\s+/)[0];
    for (const to of new Set([result.previousEmail.toLowerCase(), result.guardianEmail, result.studentEmail])) {
      await sendEmail({
        to: [to],
        subject: `Guardian updated for ${first} on Launch Lane`,
        text: `Launch Lane changed the parent or guardian on ${first}'s account. New approvals and copies of emails now go to the guardian on file.\n\nIf you didn't expect this, email contact@launch-laneco.com right away.`,
      });
    }
    res.json(await describeAccount(parsed.data.email));
  } catch (error) {
    fail(req, res, error, "Could not change a guardian");
  }
});

export default router;
