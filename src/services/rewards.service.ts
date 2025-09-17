import User from "../models/User";
import { RewardTransaction, RewardReason } from "../models/RewardTransaction";
import { Issue } from "../models/Issue";
import { Types } from "mongoose";

export async function awardPoints(
  userId: Types.ObjectId | string,
  points: number,
  reason: RewardReason,
  meta?: Record<string, any>
) {
  if (!points) return; // ignore zero
  const user = await User.findById(userId);
  if (!user) return;
  user.points = Math.max(0, (user.points || 0) + points);
  await user.save();
  await RewardTransaction.create({ user: user._id, points, reason, meta });
  return user.points;
}

export async function getUserRewards(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user) return null;

  // Filter: exclude admin users (e.g., System Administrator). Include all citizen users even if they haven't logged in after deployment
  // (earlier we required lastLoginAt causing existing users to disappear from leaderboard).
  const baseFilter: any = { role: { $ne: "admin" } };

  // Leaderboard: top 5 by points with filter
  const top = await User.find(baseFilter)
    .sort({ points: -1 })
    .limit(5)
    .select("fullName points address.city")
    .lean();

  // Rank only computed for non-admin users that have logged in
  let currentRank: number | null = null;
  if (user.role !== "admin") {
    currentRank =
      (await User.countDocuments({
        ...baseFilter,
        points: { $gt: user.points || 0 },
      })) + 1;
    // Backfill lastLoginAt for legacy users so future filtering (if re-enabled) won't hide them
    if (!user.lastLoginAt) {
      await User.updateOne(
        { _id: user._id },
        { $set: { lastLoginAt: new Date() } }
      );
    }
  }

  const leaderboard = top.map((u, idx) => ({
    rank: idx + 1,
    name: u.fullName,
    points: u.points || 0,
    city: (u as any).address?.city || "-",
    isCurrentUser: String(u._id) === String(user._id),
  }));

  // Real achievements logic based on actual data
  const issueReports = await Issue.countDocuments({ reporterUser: userId });
  const issuesResolved = await Issue.countDocuments({
    reporterUser: userId,
    status: "resolved",
  });

  // Check weekly streak (5+ reports in last 7 days)
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weeklyReports = await Issue.countDocuments({
    reporterUser: userId,
    createdAt: { $gte: weekAgo },
  });

  const achievements = [
    {
      icon: "star" as const,
      title: "First Report",
      description: "Submitted your first issue report",
      earned: issueReports >= 1,
    },
    {
      icon: "trophy" as const,
      title: "Problem Solver",
      description: "Reported 10+ issues",
      earned: issueReports >= 10,
    },
    {
      icon: "medal" as const,
      title: "Community Hero",
      description: "Top 5 contributor this month",
      earned: typeof currentRank === "number" && currentRank <= 5,
    },
    {
      icon: "gift" as const,
      title: "City Champion",
      description: "Helped resolve 25+ issues",
      earned: issuesResolved >= 25,
    },
    {
      icon: "zap" as const,
      title: "Weekly Warrior",
      description: "5+ reports this week",
      earned: weeklyReports >= 5,
    },
  ];

  return {
    points: user.points || 0,
    rank: currentRank ?? 0,
    city: (user as any).address?.city || "-",
    leaderboard,
    achievements,
  };
}
export async function getUserTransactions(userId: string, limit = 50) {
  return RewardTransaction.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function checkAndAwardWeeklyBonus(
  userId: Types.ObjectId | string
) {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  // Check if user has 5+ reports this week
  const weeklyReports = await Issue.countDocuments({
    reporterUser: userId,
    createdAt: { $gte: weekAgo },
  });

  if (weeklyReports >= 5) {
    // Check if they already got weekly bonus this week
    const existingBonus = await RewardTransaction.findOne({
      user: userId,
      reason: "WEEKLY_BONUS",
      createdAt: { $gte: weekAgo },
    });

    if (!existingBonus) {
      // Award weekly bonus
      await awardPoints(String(userId), 20, "WEEKLY_BONUS", {
        weeklyReports,
        weekStart: weekAgo.toISOString(),
      });
      return true;
    }
  }
  return false;
}
