import { Request, Response } from "express";
import { Issue } from "../models/Issue";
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
  const parsed = createIssueBody.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.flatten() });

  const files = (req.files as Express.Multer.File[]) || [];
  const attachments = files.map((f) => ({
    filename: f.filename,
    url: `/uploads/${f.filename}`,
    mimetype: f.mimetype,
    size: f.size,
  }));

  const issue = await Issue.create({ ...parsed.data, attachments });
  res.status(201).json(issue);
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
  const parsed = updateIssueBody.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.flatten() });

  const files = (req.files as Express.Multer.File[]) || [];
  const attachments = files.map((f) => ({
    filename: f.filename,
    url: `/uploads/${f.filename}`,
    mimetype: f.mimetype,
    size: f.size,
  }));

  const update: any = { ...parsed.data };
  if (attachments.length) {
    update.$push = { attachments: { $each: attachments } };
  }

  const issue = await Issue.findByIdAndUpdate(req.params.id, update, {
    new: true,
  });
  if (!issue) return res.status(404).json({ error: "Issue not found" });
  res.json(issue);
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
  const issue = await Issue.findByIdAndUpdate(
    req.params.id,
    { status: "resolved" },
    { new: true }
  );
  if (!issue) return res.status(404).json({ error: "Issue not found" });
  res.json(issue);
}
