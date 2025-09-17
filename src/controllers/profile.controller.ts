import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../utils/auth";
import User from "../models/User";

const UpdateProfileSchema = z.object({
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters")
    .optional(),
  email: z.string().email("Please provide a valid email address").optional(),
  address: z
    .object({
      street: z.string().min(1, "Street is required"),
      city: z.string().min(1, "City is required"),
      state: z.string().min(1, "State is required"),
      zip: z.string().min(1, "ZIP code is required"),
    })
    .partial()
    .optional(),
  avatarUrl: z.string().url("Invalid avatar URL").optional(),
});

export const getProfile = async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const u = req.user;
  res.json({
    id: u._id.toString(),
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    address: u.address,
    role: u.role,
    avatarUrl: u.avatarUrl || null,
  });
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  try {
    const parsed = UpdateProfileSchema.parse(req.body);

    // If email is being changed ensure it's unique
    if (parsed.email && parsed.email !== req.user.email) {
      const existingEmail = await User.findOne({ email: parsed.email });
      if (existingEmail) {
        res
          .status(400)
          .json({ success: false, message: "Email already in use" });
        return;
      }
    }

    if (parsed.fullName !== undefined) req.user.fullName = parsed.fullName;
    if (parsed.email !== undefined) req.user.email = parsed.email;
    if (parsed.avatarUrl !== undefined) req.user.avatarUrl = parsed.avatarUrl;
    if (parsed.address) {
      req.user.address = { ...req.user.address, ...parsed.address };
    }

    await req.user.save();

    res.json({ success: true, message: "Profile updated" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.errors.map((e) => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
      return;
    }
    console.error("Update profile error", error);
    res
      .status(500)
      .json({
        success: false,
        message: "Internal server error while updating profile",
      });
  }
};
