import mongoose from "mongoose";

/**
 * Book Size Master Schema
 * Configures finished commercial bill book sizes, raw sheet mapping, and cutting yield.
 */
const bookSizeSchema = new mongoose.Schema(
  {
    sizeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true, // e.g. "a4", "half-letter", "1-4", "4.5x11"
    },
    name: {
      type: String,
      required: true,
      trim: true, // e.g. "A4", "1/4", '4.5" × 11"'
    },
    dimensions: {
      type: String,
      default: "", // e.g. '8.27" × 11.69"'
    },
    widthInch: {
      type: Number,
      required: true,
      min: 0.1,
    },
    heightInch: {
      type: Number,
      required: true,
      min: 0.1,
    },
    rawSheetWidth: {
      type: Number,
      required: true,
      default: 18,
      min: 1,
    },
    rawSheetHeight: {
      type: Number,
      required: true,
      default: 22,
      min: 1,
    },
    yieldPerSheet: {
      type: Number,
      required: true,
      default: 4,
      min: 1,
    },
    group: {
      type: String,
      trim: true,
      default: "ISO A-Series",
    },
    tag: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      default: "",
    },
    popular: {
      type: Boolean,
      default: false,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const BookSizeMaster =
  mongoose.models.BookSizeMaster ||
  mongoose.model("BookSizeMaster", bookSizeSchema);

export default BookSizeMaster;
