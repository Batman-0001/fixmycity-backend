import { Router } from "express";
import {
  createIssue,
  getIssue,
  listIssues,
  updateIssue,
  issueStats,
  resolveIssueQuick,
  deleteIssue,
} from "../controllers/issues.controller";
import { upload } from "../utils/upload";
import { getDbStatus } from "../utils/db";
import { authMiddleware } from "../utils/auth";

const router = Router();

// Connectivity guard.
// Previous behavior: returned 503 for ALL requests if DB was down which broke frontend "My Issues" list.
// New behavior: For read requests we return an empty list payload so UI can still render gracefully.
router.use((req, res, next) => {
  const { connected } = getDbStatus();
  if (!connected) {
    // Allow GET / (list) to succeed with empty dataset so clients don't show hard errors
    if (req.method === "GET" && req.path === "/") {
      return res.json({
        items: [],
        total: 0,
        page: 1,
        pages: 0,
        offline: true,
      });
    }
    return res.status(503).json({ error: "Database unavailable" });
  }
  next();
});
router.get("/", listIssues);
router.get("/meta/stats", issueStats);
router.get("/:id", getIssue);
router.post("/", authMiddleware, upload.array("files", 5), createIssue);
router.patch("/:id", upload.array("files", 5), updateIssue);
router.post("/:id/resolve", resolveIssueQuick);
router.delete("/:id", deleteIssue);

export default router;
