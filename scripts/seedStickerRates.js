import mongoose from "mongoose";
import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import StickerSheetRate from "../models/StickerSheetRate.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const slab1_50_plus = (r1, r2) => [
  { label: "1-50", minQty: 1, maxQty: 50, a2vRate: r1, clientRate: null },
  { label: "50+", minQty: 51, maxQty: null, a2vRate: r2, clientRate: null },
];

const slab1_50_90 = (r1, r2, r3) => [
  { label: "1-50", minQty: 1, maxQty: 50, a2vRate: r1, clientRate: null },
  { label: "50-90", minQty: 51, maxQty: 90, a2vRate: r2, clientRate: null },
  { label: "90+", minQty: 91, maxQty: null, a2vRate: r3, clientRate: null },
];

const slab1_10_90 = (r1, r2, r3) => [
  { label: "1-10", minQty: 1, maxQty: 10, a2vRate: r1, clientRate: null },
  { label: "10-90", minQty: 11, maxQty: 90, a2vRate: r2, clientRate: null },
  { label: "90+", minQty: 91, maxQty: null, a2vRate: r3, clientRate: null },
];

export const INITIAL_STICKER_RATES = [
  // ======================== STICKER - 13x19 ========================
  { category: "sticker", sheetSize: "13x19", sortOrder: 1, sheetType: "NORMAL GUMMING SHEET", slabs: slab1_50_plus(13, 11) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 2, sheetType: "BETA SHEET", slabs: slab1_50_90(14, 13, 12) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 3, sheetType: "GUMMING MC SHEET", slabs: slab1_50_90(13, 12, 11) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 4, sheetType: "(D) VENYL SHEET", slabs: slab1_10_90(15, 14, 12) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 5, sheetType: "TP GUMMING SHEET", slabs: slab1_10_90(15, 14, 12) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 6, sheetType: "TP GLASS BLUR GUMMING SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 7, sheetType: "RAINBOW METALLIC SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 8, sheetType: "SILVER SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 9, sheetType: "GOLDEN SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "sticker", sheetSize: "13x19", sortOrder: 10, sheetType: "GRAY SHEET", slabs: slab1_50_90(21, 19, 16) },

  // ======================== STICKER - 12x18 ========================
  { category: "sticker", sheetSize: "12x18", sortOrder: 1, sheetType: "NORMAL GUMMING SHEET", slabs: slab1_50_plus(12, 10) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 2, sheetType: "BETA SHEET", slabs: slab1_50_90(13, 12, 11) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 3, sheetType: "GUMMING MC SHEET", slabs: slab1_50_90(12, 11, 10) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 4, sheetType: "(D) VENYL SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 5, sheetType: "TP GUMMING SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 6, sheetType: "TP GLASS BLUR GUMMING SHEET", slabs: slab1_10_90(13, 12, 10) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 7, sheetType: "RAINBOW METALLIC SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 8, sheetType: "SILVER SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 9, sheetType: "GOLDEN SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "sticker", sheetSize: "12x18", sortOrder: 10, sheetType: "GRAY SHEET", slabs: slab1_50_90(20, 18, 15) },

  // ======================== LABEL - 13x19 ========================
  { category: "label", sheetSize: "13x19", sortOrder: 1, sheetType: "(D) VENYL SHEET", slabs: slab1_10_90(15, 14, 12) },
  { category: "label", sheetSize: "13x19", sortOrder: 2, sheetType: "TP GUMMING SHEET", slabs: slab1_10_90(15, 14, 12) },
  { category: "label", sheetSize: "13x19", sortOrder: 3, sheetType: "TP GLASS BLUR GUMMING SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "label", sheetSize: "13x19", sortOrder: 4, sheetType: "NORMAL GUMMING SHEET", slabs: slab1_50_plus(13, 11) },
  { category: "label", sheetSize: "13x19", sortOrder: 5, sheetType: "BETA SHEET", slabs: slab1_50_90(14, 13, 12) },
  { category: "label", sheetSize: "13x19", sortOrder: 6, sheetType: "GUMMING MC SHEET", slabs: slab1_50_90(13, 12, 11) },
  { category: "label", sheetSize: "13x19", sortOrder: 7, sheetType: "RAINBOW METALLIC SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "label", sheetSize: "13x19", sortOrder: 8, sheetType: "SILVER SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "label", sheetSize: "13x19", sortOrder: 9, sheetType: "GOLDEN SHEET", slabs: slab1_50_90(21, 19, 16) },
  { category: "label", sheetSize: "13x19", sortOrder: 10, sheetType: "GRAY SHEET", slabs: slab1_50_90(21, 19, 16) },

  // ======================== LABEL - 12x18 ========================
  { category: "label", sheetSize: "12x18", sortOrder: 1, sheetType: "(D) VENYL SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "label", sheetSize: "12x18", sortOrder: 2, sheetType: "TP GUMMING SHEET", slabs: slab1_10_90(14, 13, 11) },
  { category: "label", sheetSize: "12x18", sortOrder: 3, sheetType: "TP GLASS BLUR GUMMING SHEET", slabs: slab1_10_90(13, 12, 10) },
  { category: "label", sheetSize: "12x18", sortOrder: 4, sheetType: "NORMAL GUMMING SHEET", slabs: slab1_50_plus(12, 10) },
  { category: "label", sheetSize: "12x18", sortOrder: 5, sheetType: "BETA SHEET", slabs: slab1_50_90(13, 12, 11) },
  { category: "label", sheetSize: "12x18", sortOrder: 6, sheetType: "GUMMING MC SHEET", slabs: slab1_50_90(12, 11, 10) },
  { category: "label", sheetSize: "12x18", sortOrder: 7, sheetType: "RAINBOW METALLIC SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "label", sheetSize: "12x18", sortOrder: 8, sheetType: "SILVER SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "label", sheetSize: "12x18", sortOrder: 9, sheetType: "GOLDEN SHEET", slabs: slab1_50_90(20, 18, 15) },
  { category: "label", sheetSize: "12x18", sortOrder: 10, sheetType: "GRAY SHEET", slabs: slab1_50_90(20, 18, 15) },

  // ======================== CARD - 12x18 ========================
  { category: "card", sheetSize: "12x18", sortOrder: 1, sheetType: "280 GSM (Single Card)", slabs: slab1_10_90(11, 10, 9) },
  { category: "card", sheetSize: "12x18", sortOrder: 2, sheetType: "280 GSM (Both Card)", slabs: slab1_10_90(14, 13, 12) },
  { category: "card", sheetSize: "12x18", sortOrder: 3, sheetType: "300 GSM (Single Card)", slabs: slab1_10_90(10, 9, 8) },
  { category: "card", sheetSize: "12x18", sortOrder: 4, sheetType: "300 GSM (Both Card)", slabs: slab1_10_90(13, 12, 11) },
  { category: "card", sheetSize: "12x18", sortOrder: 5, sheetType: "400 GSM (Single Card)", slabs: slab1_10_90(13, 12, 11) },
  { category: "card", sheetSize: "12x18", sortOrder: 6, sheetType: "400 GSM (Both Card)", slabs: slab1_10_90(16, 15, 14) },

  // ======================== CARD - 13x19 ========================
  { category: "card", sheetSize: "13x19", sortOrder: 1, sheetType: "NT 270 GSM (Single Card)", slabs: slab1_10_90(20, 19, 18) },
  { category: "card", sheetSize: "13x19", sortOrder: 2, sheetType: "NT 270 GSM (Both Card)", slabs: slab1_10_90(23, 22, 21) },
  { category: "card", sheetSize: "13x19", sortOrder: 3, sheetType: "280 GSM (Single Card)", slabs: slab1_10_90(12, 11, 10) },
  { category: "card", sheetSize: "13x19", sortOrder: 4, sheetType: "280 GSM (Both Card)", slabs: slab1_10_90(15, 14, 13) },
  { category: "card", sheetSize: "13x19", sortOrder: 5, sheetType: "300 GSM (Single Card)", slabs: slab1_10_90(12, 11, 10) },
  { category: "card", sheetSize: "13x19", sortOrder: 6, sheetType: "300 GSM (Both Card)", slabs: slab1_10_90(15, 14, 13) },
  { category: "card", sheetSize: "13x19", sortOrder: 7, sheetType: "400 GSM (Single Card)", slabs: slab1_10_90(14, 13, 12) },
  { category: "card", sheetSize: "13x19", sortOrder: 8, sheetType: "400 GSM (Both Card)", slabs: slab1_10_90(17, 16, 15) },
];

export async function seedStickerRates() {
  let count = 0;
  for (const item of INITIAL_STICKER_RATES) {
    const existing = await StickerSheetRate.findOne({
      category: item.category,
      sheetSize: item.sheetSize,
      sheetType: item.sheetType,
    });
    if (!existing) {
      await StickerSheetRate.create({ ...item, isActive: true });
      count++;
    }
  }
  return count;
}

if (process.argv[1] && process.argv[1].endsWith("seedStickerRates.js")) {
  const mongoURI = process.env.MONGODB_URI;
  if (!mongoURI) {
    console.error("MONGODB_URI not found.");
    process.exit(1);
  }
  mongoose
    .connect(mongoURI)
    .then(async () => {
      const inserted = await seedStickerRates();
      console.log(`✅ Seeded ${inserted} new Sticker/Label/Card sheet rate records (total master list: ${INITIAL_STICKER_RATES.length}).`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Failed to seed sticker rates:", err);
      process.exit(1);
    });
}
