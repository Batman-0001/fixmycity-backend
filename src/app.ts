import "dotenv/config";
import "express-async-errors";
import express, { Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import issuesRouter from "./routes/issues.routes";
import authRouter from "./routes/auth.routes";
import profileRouter from "./routes/profile.routes";
import rewardsRouter from "./routes/rewards.routes";
import { getDbStatus } from "./utils/db";
import { isCloudinaryEnabled } from "./utils/cloudinary";
import { errorHandler, notFound } from "./middleware/error";

const app = express();

// Configure helmet with relaxed Cross-Origin Resource Policy so that
// frontend apps (running on a different origin/port) can load images from this server.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);
app.use(
  cors({
    origin: "*",
    credentials: false,
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

const uploadDir = process.env.UPLOAD_DIR || "uploads";
app.use("/uploads", express.static(path.resolve(uploadDir)));

app.get("/api/health", (_req: Request, res: Response) => {
  const db = getDbStatus();
  res.json({
    ok: true,
    db,
    cloudinary: { enabled: isCloudinaryEnabled() },
    service: "sih25031-backend",
    time: new Date().toISOString(),
  });
});

app.use("/api/auth", authRouter);
app.use("/api/issues", issuesRouter);
app.use("/api/profile", profileRouter);
app.use("/api/rewards", rewardsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
