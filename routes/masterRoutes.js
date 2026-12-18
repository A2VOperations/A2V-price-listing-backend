import express from "express";
import {
  getPaperMasters,
  createPaperMaster,
  updatePaperMaster,
  updateDefaultPlySheets,
  deletePaperMaster,
  updatePaperRate,
  getPrintingRates,
  updatePrintingRate,
  getBindingRates,
  createBindingRate,
  updateBindingRate,
  deleteBindingRate,
  getFinishingRates,
  updateFinishingRate,
  getBookSizes,
  createBookSize,
  updateBookSize,
  deleteBookSize,
  getStickerRates,
  createStickerRate,
  updateStickerRate,
  deleteStickerRate,
} from "../controllers/masterController.js";
import { requireManagerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Papers & Rates (Viewable by authenticated users; editable by Manager or Admin)
router.get("/papers", getPaperMasters);
router.post("/papers", requireManagerOrAdmin, createPaperMaster);
router.put("/papers/default-plies", requireManagerOrAdmin, updateDefaultPlySheets);
router.put("/papers/:id", requireManagerOrAdmin, updatePaperMaster);
router.delete("/papers/:id", requireManagerOrAdmin, deletePaperMaster);
router.post("/papers/rate", requireManagerOrAdmin, updatePaperRate);

// Printing Rates (Mini Offset & Digital)
router.get("/printing-rates", getPrintingRates);
router.put("/printing-rates/:rateKey", requireManagerOrAdmin, updatePrintingRate);

// Binding Rates
router.get("/binding-rates", getBindingRates);
router.post("/binding-rates", requireManagerOrAdmin, createBindingRate);
router.put("/binding-rates/:bindingCode", requireManagerOrAdmin, updateBindingRate);
router.delete("/binding-rates/:bindingCode", requireManagerOrAdmin, deleteBindingRate);

// Finishing Rates (Numbering & Punching)
router.get("/finishing-rates", getFinishingRates);
router.put("/finishing-rates/:serviceKey", requireManagerOrAdmin, updateFinishingRate);

// Book Sizes (Sales Bill Book Dimensions & Raw Sheet Mapping)
router.get("/book-sizes", getBookSizes);
router.post("/book-sizes", requireManagerOrAdmin, createBookSize);
router.put("/book-sizes/:sizeId", requireManagerOrAdmin, updateBookSize);
router.delete("/book-sizes/:sizeId", requireManagerOrAdmin, deleteBookSize);

// Sticker / Label / Card Sheet Rates
router.get("/sticker-rates", getStickerRates);
router.post("/sticker-rates", requireManagerOrAdmin, createStickerRate);
router.put("/sticker-rates/:id", requireManagerOrAdmin, updateStickerRate);
router.delete("/sticker-rates/:id", requireManagerOrAdmin, deleteStickerRate);

export default router;
