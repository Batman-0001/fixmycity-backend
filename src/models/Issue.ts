import { Schema, model, Document } from "mongoose";

export type IssueStatus = "pending" | "in-progress" | "resolved" | "closed";
export type IssueUrgency = "low" | "medium" | "high" | "critical";

export interface IAttachment {
  filename: string;
  url: string; // served from /uploads
  mimetype: string;
  size: number;
  publicId?: string; // Cloudinary public id when stored remotely
}

export interface IIssue extends Document {
  title: string;
  description?: string;
  status: IssueStatus;
  urgency: IssueUrgency;
  location?: string;
  coordinates?: { lat: number; lng: number };
  reporter?: { name?: string; email?: string; phone?: string };
  reporterUser?: Schema.Types.ObjectId; // reference to User who created (authenticated)
  attachments: IAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IAttachment>(
  {
    filename: { type: String, required: true },
    url: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    publicId: { type: String },
  },
  { _id: false }
);

const IssueSchema = new Schema<IIssue>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ["pending", "in-progress", "resolved", "closed"],
      default: "pending",
      index: true,
    },
    urgency: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      index: true,
    },
    location: { type: String, trim: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    reporter: {
      name: String,
      email: String,
      phone: String,
    },
    reporterUser: { type: Schema.Types.ObjectId, ref: "User", index: true },
    attachments: { type: [AttachmentSchema], default: [] },
  },
  { timestamps: true }
);

IssueSchema.index({ title: "text", description: "text", location: "text" });

export const Issue = model<IIssue>("Issue", IssueSchema);
