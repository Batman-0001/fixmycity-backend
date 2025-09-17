import { Response } from "express";
import { AuthenticatedRequest } from "../utils/auth";
import {
  getUserRewards,
  getUserTransactions,
} from "../services/rewards.service";

export async function getMyRewards(req: AuthenticatedRequest, res: Response) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  const data = await getUserRewards(req.user._id.toString());
  if (!data) return res.status(404).json({ error: "User not found" });
  res.json(data);
}

export async function getMyRewardTransactions(
  req: AuthenticatedRequest,
  res: Response
) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  const list = await getUserTransactions(req.user._id.toString(), 100);
  res.json(list);
}
