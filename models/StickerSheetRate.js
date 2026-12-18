import mongoose from "mongoose";

const slabSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true, // e.g. "1-10", "10-90", "90+", "1-50", "50+"
    },
    minQty: {
      type: Number,
      required: true,
      min: 1,
    },
    maxQty: {
      type: Number,
      default: null, // null means no upper limit (e.g. "50+", "90+")
    },
    a2vRate: {
      type: Number,
      required: true,
      min: 0,
    },
    clientRate: {
      type: Number,
      default: null, // Blank by default; set by Admin/Manager
      min: 0,
    },
  },
  { _id: false }
);

/**
 * Sticker / Label / Card Sheet Rate Master
 * Stores vendor (A2V) and client prices per sheet across quantity slabs for 12x18 and 13x19 sheets.
 */
const stickerSheetRateSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      enum: ["sticker", "label", "card"],
      lowercase: true,
      trim: true,
    },
    sheetSize: {
      type: String,
      required: true,
      enum: ["12x18", "13x19"],
      trim: true,
    },
    sheetType: {
      type: String,
      required: true,
      trim: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    slabs: {
      type: [slabSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one quantity slab is required.",
      },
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

stickerSheetRateSchema.index({ category: 1, sheetSize: 1, sheetType: 1 }, { unique: true });

const StickerSheetRate =
  mongoose.models.StickerSheetRate || mongoose.model("StickerSheetRate", stickerSheetRateSchema);

export default StickerSheetRate;
