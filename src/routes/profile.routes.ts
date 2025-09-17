import { Router } from "express";
import { authMiddleware } from "../utils/auth";
import { getProfile, updateProfile } from "../controllers/profile.controller";

const router = Router();

router.get("/", authMiddleware, getProfile);
router.put("/", authMiddleware, updateProfile);

export default router;
