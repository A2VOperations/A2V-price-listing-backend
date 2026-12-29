import mongoose from "mongoose";

/**
 * SubmittedQuote Schema
 * Stores quotes sent by salespeople from the Quote Builder (/quotes)
 * to the Manager / Admin Dashboard for review & acknowledgement ("Mark as Read / Okay").
 * Supports ANY product type (Offset, Digital, Mini Offset/Bill Book, Flex, Standee, etc.).
 */
const submittedQuoteSchema = new mongoose.Schema(
  {
    quoteRef: {
      type: String,
      required: true,
      unique: true,
      index: true, // e.g. "SQ-2026-0001"
    },
    salespersonId: {
      type: String,
      required: true,
      index: true,
    },
    salespersonName: {
      type: String,
      required: true,
    },
    salespersonUsername: {
      type: String,
      default: "",
    },
    customer: {
      clientName: { type: String, default: "" },
      companyName: { type: String, default: "" },
      phone: { type: String, default: "" },
      email: { type: String, default: "" },
      notes: { type: String, default: "" },
    },
    items: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one product item is required in the quote.",
      },
    },
    itemCount: {
      type: Number,
      required: true,
      min: 1,
    },
    subtotalAmount: {
      type: Number,
      default: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["pending", "read"],
      default: "pending",
      index: true,
    },
    readBy: {
      userId: { type: String, default: "" },
      name: { type: String, default: "" },
      role: { type: String, default: "" },
    },
    readAt: {
      type: Date,
      default: null,
    },
    managerNote: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const SubmittedQuote =
  mongoose.models.SubmittedQuote ||
  mongoose.model("SubmittedQuote", submittedQuoteSchema);

export default SubmittedQuote;
