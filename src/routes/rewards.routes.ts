import { Router } from "express";
import { authMiddleware } from "../utils/auth";
import {
  getMyRewards,
  getMyRewardTransactions,
} from "../controllers/rewards.controller";

const router = Router();

router.use(authMiddleware);
router.get("/me", getMyRewards);
router.get("/me/transactions", getMyRewardTransactions);

export default router;
