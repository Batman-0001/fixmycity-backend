import { Router } from "express";
import {
  createIssue,
  getIssue,
  listIssues,
  updateIssue,
  issueStats,
} from "../controllers/issues.controller";
import { upload } from "../utils/upload";
import { getDbStatus } from "../utils/db";

const router = Router();

// For both admin and frontend; can extend with auth later
router.use((req, res, next) => {
  const { connected } = getDbStatus();
  if (!connected)
    return res.status(503).json({ error: "Database unavailable" });
  next();
});
router.get("/", listIssues);
router.get("/meta/stats", issueStats);
router.get("/:id", getIssue);
router.post("/", upload.array("files", 5), createIssue);
router.patch("/:id", upload.array("files", 5), updateIssue);

export default router;
