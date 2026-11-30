import { Router, type IRouter } from "express";
import { requireAccount, requireRole, requireSignedIn } from "../lib/authorization";
import { addDemoData, DEMO_CODE, DEMO_LOGINS, demoDataStatus, removeDemoData } from "../lib/demo-data";

const router: IRouter = Router();
const adminAccess = [requireSignedIn, requireAccount, requireRole("admin")];

const logins = () => DEMO_LOGINS.map((login) => ({ ...login, code: DEMO_CODE }));

router.get("/admin/demo-data", ...adminAccess, async (req, res) => {
  try {
    res.json({ ...(await demoDataStatus()), logins: logins() });
  } catch (error) {
    req.log.error({ err: error }, "Could not read demo data status");
    res.status(500).json({ error: "We couldn't check the demo data." });
  }
});

router.post("/admin/demo-data", ...adminAccess, async (req, res) => {
  try {
    res.json({ ...(await addDemoData()), logins: logins() });
  } catch (error) {
    req.log.error({ err: error }, "Could not add demo data");
    const message = error instanceof Error && error.message === "Demo data is already loaded." ? error.message : "We couldn't add the demo data.";
    res.status(message === "Demo data is already loaded." ? 409 : 500).json({ error: message });
  }
});

router.delete("/admin/demo-data", ...adminAccess, async (req, res) => {
  try {
    res.json(await removeDemoData());
  } catch (error) {
    req.log.error({ err: error }, "Could not remove demo data");
    res.status(500).json({ error: "We couldn't remove the demo data." });
  }
});

export default router;
