import {
  awardPoints,
  checkAndAwardWeeklyBonus,
} from "../services/rewards.service";
import { Request, Response } from "express";
import { Issue } from "../models/Issue";
import fs from "fs";
import {
  uploadToCloudinary,
  isCloudinaryEnabled,
  deleteFromCloudinary,
} from "../utils/cloudinary";
import { z } from "zod";

const coordSchema = z.object({
  lat: z.preprocess((v) => (typeof v === "string" ? Number(v) : v), z.number()),
  lng: z.preprocess((v) => (typeof v === "string" ? Number(v) : v), z.number()),
});

const createIssueBody = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  urgency: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  location: z.string().optional(),
  coordinates: z
    .preprocess((v) => {
      if (typeof v === "string") {
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      }
      return v;
    }, coordSchema)
    .optional(),
  reporter: z
    .preprocess((v) => {
      if (typeof v === "string") {
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      }
      return v;
    }, z.object({ name: z.string().optional(), email: z.string().email().optional(), phone: z.string().optional() }).partial())
    .optional(),
});

export async function createIssue(req: Request, res: Response) {
  const requestId =
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const logBase = (msg: string, data?: any) => {
    if (data) {
      console.log(`[createIssue][${requestId}] ${msg}`, data);
    } else {
      console.log(`[createIssue][${requestId}] ${msg}`);
    }
  };
  const logError = (msg: string, err: any, extra?: any) => {
    console.error(`[createIssue][${requestId}] ${msg}`, {
      errorName: err?.name,
      errorMessage: err?.message,
      http_code: err?.http_code,
      cloudinaryError: err?.error?.message,
      ...extra,
    });
  };

  if (!isCloudinaryEnabled()) {
    logError("Cloudinary disabled", new Error("not-configured"));
    return res.status(500).json({
      error: "Image storage not configured (CLOUDINARY_URL missing)",
      code: "CLOUDINARY_NOT_CONFIGURED",
    });
  }

  logBase("incoming body keys", Object.keys(req.body || {}));
  const parsed = createIssueBody.safeParse(req.body);
  if (!parsed.success) {
    logError("validation failed", parsed.error);
    return res
      .status(400)
      .json({ error: "VALIDATION_FAILED", details: parsed.error.flatten() });
  }

  const files = (req.files as Express.Multer.File[]) || [];
  logBase(`processing ${files.length} file(s)`);
  const attachments: any[] = [];
  for (const f of files) {
    const started = Date.now();
    try {
      logBase("upload start", {
        original: f.originalname,
        size: f.size,
        path: f.path,
      });
      const uploaded = await uploadToCloudinary(f.path);
      const elapsed = Date.now() - started;
      attachments.push({
        filename: f.originalname,
        url: uploaded.secure_url,
        mimetype: f.mimetype,
        size: f.size,
        publicId: uploaded.public_id,
        uploadedMs: elapsed,
      });
      logBase("upload success", {
        original: f.originalname,
        publicId: uploaded.public_id,
        ms: elapsed,
      });
    } catch (e: any) {
      logError("Cloudinary upload failed", e, { original: f.originalname });
      return res.status(500).json({
        error: "Failed to upload attachment",
        code: "CLOUDINARY_UPLOAD_FAILED",
        message: e?.message,
      });
    } finally {
      try {
        fs.unlinkSync(f.path);
      } catch {}
    }
  }

  try {
    let reporterUserId = (req as any).user?._id || null;
    const issue = await Issue.create({
      ...parsed.data,
      attachments,
      reporterUser: reporterUserId,
    });
    logBase("issue persisted", { id: issue.id });
    // Reward: issue reported (10 points) only if we have a user id
    if (reporterUserId) {
      await awardPoints(String(reporterUserId), 10, "ISSUE_REPORTED", {
        issueId: issue._id,
      });
      // Check for weekly bonus (20 points for 5+ reports this week)
      await checkAndAwardWeeklyBonus(reporterUserId);
      logBase("rewards processed", { userId: reporterUserId });
    }
    return res.status(201).json(issue);
  } catch (e: any) {
    logError("Issue persistence failed", e);
    return res.status(500).json({
      error: "Failed to save issue",
      code: "ISSUE_SAVE_FAILED",
      message: e?.message,
    });
  }
}

export async function listIssues(req: Request, res: Response) {
  const {
    status,
    urgency,
    q,
    page = "1",
    limit = "20",
  } = req.query as Record<string, string>;
  const filter: any = {};
  if (status) filter.status = status;
  if (urgency) filter.urgency = urgency;
  if (q) filter.$text = { $search: q };

  const pageNum = Math.max(1, parseInt(String(page)) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit)) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Issue.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Issue.countDocuments(filter),
  ]);

  res.json({ items, total, page: pageNum, pages: Math.ceil(total / limitNum) });
}

export async function getIssue(req: Request, res: Response) {
  const issue = await Issue.findById(req.params.id);
  if (!issue) return res.status(404).json({ error: "Issue not found" });
  res.json(issue);
}

const updateIssueBody = z
  .object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    status: z.enum(["pending", "in-progress", "resolved", "closed"]).optional(),
    urgency: z.enum(["low", "medium", "high", "critical"]).optional(),
    location: z.string().optional(),
    coordinates: z
      .preprocess((v) => {
        if (typeof v === "string") {
          try {
            return JSON.parse(v);
          } catch {
            return v;
          }
        }
        return v;
      }, coordSchema)
      .optional(),
    reporter: z
      .preprocess((v) => {
        if (typeof v === "string") {
          try {
            return JSON.parse(v);
          } catch {
            return v;
          }
        }
        return v;
      }, z.object({ name: z.string().optional(), email: z.string().email().optional(), phone: z.string().optional() }).partial())
      .optional(),
  })
  .strict();

export async function updateIssue(req: Request, res: Response) {
  const requestId =
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const logBase = (msg: string, data?: any) => {
    if (data) {
      console.log(`[updateIssue][${requestId}] ${msg}`, data);
    } else {
      console.log(`[updateIssue][${requestId}] ${msg}`);
    }
  };
  const logError = (msg: string, err: any, extra?: any) => {
    console.error(`[updateIssue][${requestId}] ${msg}`, {
      errorName: err?.name,
      errorMessage: err?.message,
      http_code: err?.http_code,
      cloudinaryError: err?.error?.message,
      ...extra,
    });
  };

  if (!isCloudinaryEnabled()) {
    logError("Cloudinary disabled", new Error("not-configured"));
    return res.status(500).json({
      error: "Image storage not configured (CLOUDINARY_URL missing)",
      code: "CLOUDINARY_NOT_CONFIGURED",
    });
  }
  const parsed = updateIssueBody.safeParse(req.body);
  if (!parsed.success) {
    logError("validation failed", parsed.error);
    return res
      .status(400)
      .json({ error: "VALIDATION_FAILED", details: parsed.error.flatten() });
  }

  const files = (req.files as Express.Multer.File[]) || [];
  logBase(`processing ${files.length} file(s)`);
  const attachments: any[] = [];
  for (const f of files) {
    const started = Date.now();
    try {
      logBase("upload start", { original: f.originalname, size: f.size });
      const uploaded = await uploadToCloudinary(f.path);
      const elapsed = Date.now() - started;
      attachments.push({
        filename: f.originalname,
        url: uploaded.secure_url,
        mimetype: f.mimetype,
        size: f.size,
        publicId: uploaded.public_id,
        uploadedMs: elapsed,
      });
      logBase("upload success", {
        original: f.originalname,
        publicId: uploaded.public_id,
        ms: elapsed,
      });
    } catch (e: any) {
      logError("Cloudinary upload failed", e, { original: f.originalname });
      return res.status(500).json({
        error: "Failed to upload attachment",
        code: "CLOUDINARY_UPLOAD_FAILED",
        message: e?.message,
      });
    } finally {
      try {
        fs.unlinkSync(f.path);
      } catch {}
    }
  }

  const update: any = { ...parsed.data };
  if (attachments.length) {
    update.$push = { attachments: { $each: attachments } };
  }

  try {
    // Fetch existing to detect status transition to resolved
    const existing = await Issue.findById(req.params.id);
    const issue = await Issue.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    logBase("issue updated", {
      id: issue.id,
      addedAttachments: attachments.length,
    });
    // Award resolution points if transitioned to resolved
    if (
      existing &&
      existing.status !== "resolved" &&
      issue.status === "resolved" &&
      issue.reporterUser
    ) {
      awardPoints(String(issue.reporterUser), 5, "ISSUE_RESOLVED", {
        issueId: issue._id,
      });
    }
    return res.json(issue);
  } catch (e: any) {
    logError("Issue update failed", e);
    return res.status(500).json({
      error: "Failed to update issue",
      code: "ISSUE_UPDATE_FAILED",
      message: e?.message,
    });
  }
}

export async function issueStats(_req: Request, res: Response) {
  const [byStatus, byUrgency, total] = await Promise.all([
    Issue.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Issue.aggregate([{ $group: { _id: "$urgency", count: { $sum: 1 } } }]),
    Issue.countDocuments({}),
  ]);
  res.json({
    total,
    byStatus: Object.fromEntries(byStatus.map((x: any) => [x._id, x.count])),
    byUrgency: Object.fromEntries(byUrgency.map((x: any) => [x._id, x.count])),
  });
}

export async function resolveIssueQuick(req: Request, res: Response) {
  const existing = await Issue.findById(req.params.id);
  const issue = await Issue.findByIdAndUpdate(
    req.params.id,
    { status: "resolved" },
    { new: true }
  );
  if (!issue) return res.status(404).json({ error: "Issue not found" });
  if (existing && existing.status !== "resolved" && issue.reporterUser) {
    awardPoints(String(issue.reporterUser), 5, "ISSUE_RESOLVED", {
      issueId: issue._id,
      quick: true,
    });
  }
  res.json(issue);
}

export async function deleteIssue(req: Request, res: Response) {
  const issue = await Issue.findById(req.params.id);
  if (!issue) return res.status(404).json({ error: "Issue not found" });
  // Clean up cloud assets
  if (isCloudinaryEnabled()) {
    for (const a of issue.attachments || []) {
      if (a.publicId) {
        deleteFromCloudinary(a.publicId);
      }
    }
  }
  await issue.deleteOne();
  res.json({ success: true });
}
