import { Request, Response } from "express";
import { z } from "zod";
import User from "../models/User";
import { generateToken } from "../utils/auth";

// Validation schemas
const AddressSchema = z.object({
  street: z.string().min(1, "Street is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zip: z.string().min(1, "ZIP code is required"),
});

const SignupSchema = z.object({
  fullName: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters"),
  phone: z
    .string()
    .regex(
      /^\+91[0-9]{10}$/,
      "Please provide a valid Indian phone number starting with +91"
    ),
  email: z.string().email("Please provide a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
  address: AddressSchema,
});

const LoginSchema = z.object({
  phone: z
    .string()
    .regex(
      /^\+91[0-9]{10}$/,
      "Please provide a valid Indian phone number starting with +91"
    ),
  password: z.string().min(1, "Password is required"),
});

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request body
    const validatedData = SignupSchema.parse(req.body);

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ phone: validatedData.phone }, { email: validatedData.email }],
    });

    if (existingUser) {
      res.status(400).json({
        success: false,
        message: "User already exists with this phone number or email",
      });
      return;
    }

    // Create new user
    const user = new User({
      fullName: validatedData.fullName,
      phone: validatedData.phone,
      email: validatedData.email,
      password: validatedData.password,
      address: validatedData.address,
      role: "citizen",
      isPhoneVerified: false,
    });

    await user.save();

    // Return user data without password
    res.status(201).json({
      success: true,
      data: {
        id: user._id.toString(),
        fullName: user.fullName,
        phone: user.phone,
        email: user.email,
        role: user.role,
        isPhoneVerified: user.isPhoneVerified,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.errors.map((err) => ({
          field: err.path.join("."),
          message: err.message,
        })),
      });
      return;
    }

    if (
      error instanceof Error &&
      error.name === "MongoServerError" &&
      (error as any).code === 11000
    ) {
      res.status(400).json({
        success: false,
        message: "User already exists with this phone number or email",
      });
      return;
    }

    console.error("Signup error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during signup",
    });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request body
    const validatedData = LoginSchema.parse(req.body);

    // Find user by phone
    const user = await User.findOne({ phone: validatedData.phone });

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid phone number or password",
      });
      return;
    }

    // Check password
    const isPasswordValid = await user.comparePassword(validatedData.password);

    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: "Invalid phone number or password",
      });
      return;
    }

    // Update last login timestamp (used to include user in leaderboard / active users)
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const accessToken = generateToken(user);

    // Return success response
    res.status(200).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user._id.toString(),
          fullName: user.fullName,
          role: user.role,
        },
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.errors.map((err) => ({
          field: err.path.join("."),
          message: err.message,
        })),
      });
      return;
    }

    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
};
