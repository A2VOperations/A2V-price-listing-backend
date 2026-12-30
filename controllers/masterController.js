import mongoose from "mongoose";
import PaperMaster from "../models/PaperMaster.js";
import PaperRate from "../models/PaperRate.js";
import PrintingRateMaster from "../models/PrintingRateMaster.js";
import BindingRateMaster from "../models/BindingRateMaster.js";
import FinishingRateMaster from "../models/FinishingRateMaster.js";
import BookSizeMaster from "../models/BookSizeMaster.js";
import StickerSheetRate from "../models/StickerSheetRate.js";
import { seedStickerRates } from "../scripts/seedStickerRates.js";
import { verifyToken } from "../utils/authUtils.js";

function getRequesterRole(req) {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    const payload = verifyToken(token);
    return payload?.role || "user";
  }
  return "user";
}

// ----------------- PAPER MASTER & RATES -----------------

// GET /api/masters/papers
export async function getPaperMasters(req, res) {
  try {
    const { gsm, colour, width, height } = req.query;
    const query = { isActive: true };
    if (gsm) query.gsm = Number(gsm);
    if (colour) query.colour = new RegExp(`^${colour}$`, "i");
    if (width) query.rawWidthInch = Number(width);
    if (height) query.rawHeightInch = Number(height);

    const papers = await PaperMaster.find(query).sort({ rawWidthInch: 1, gsm: 1 }).lean();
    const role = getRequesterRole(req);

    // Fetch active rates for each paper
    const paperIds = papers.map((p) => p._id);
    const rates = await PaperRate.find({
      paperId: { $in: paperIds },
      effectiveTill: null,
    }).lean();

    const rateMap = {};
    rates.forEach((r) => {
      rateMap[r.paperId.toString()] = r;
    });

    const enriched = papers.map((paper) => {
      const activeRate = rateMap[paper._id.toString()] || null;
      const looseRatePerSheet =
        paper.looseSheetRate !== undefined && paper.looseSheetRate > 0
          ? paper.looseSheetRate
          : (activeRate ? activeRate.looseSheetRate : 0);
      const reamRate =
        paper.reamRate !== undefined && paper.reamRate > 0
          ? paper.reamRate
          : (activeRate ? activeRate.reamRate : 0);

      return {
        ...paper,
        rawSheetWidth: paper.rawWidthInch,
        rawHeightInch: paper.rawHeightInch,
        looseSheetRate: looseRatePerSheet,
        reamRate: reamRate,
        activeRate: activeRate || { looseSheetRate: looseRatePerSheet, reamRate },
        currentRate: {
          looseRatePerSheet,
          reamRate,
          effectiveFrom: activeRate?.effectiveFrom || paper.updatedAt,
          updatedBy: activeRate?.updatedBy || "admin",
          remarks: activeRate?.remarks || "",
        },
      };
    });

    return res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    console.error("Get Paper Masters error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

function normalizeDefaultPlies(rawPlies) {
  if (!Array.isArray(rawPlies)) return [];
  const valid = rawPlies
    .map((n) => Number(n))
    .filter((n) => [1, 2, 3, 4].includes(n));
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

async function clearDefaultPliesFromOthers(plyNumbers, excludePaperId = null) {
  if (!plyNumbers || plyNumbers.length === 0) return;
  const filter = { defaultPlies: { $in: plyNumbers } };
  if (excludePaperId) {
    filter._id = { $ne: excludePaperId };
  }
  await PaperMaster.updateMany(filter, { $pull: { defaultPlies: { $in: plyNumbers } } });
}

// POST /api/masters/papers (Create a new Sheet in database)
export async function createPaperMaster(req, res) {
  try {
    const {
      rawWidthInch,
      rawHeightInch,
      paperType = "Newspaper",
      gsm,
      colour = "White",
      looseSheetRate = 0,
      reamRate = 0,
      description = "",
      defaultPlies,
    } = req.body || {};

    if (!rawWidthInch || !rawHeightInch || !gsm) {
      return res.status(400).json({
        success: false,
        message: "Sheet Size (Width & Height) and GSM are required.",
      });
    }

    const cleanType = String(paperType || "General").trim();
    const cleanColour = String(colour || "White").trim();
    const cleanDefaultPlies = normalizeDefaultPlies(defaultPlies);
    const code = `PAP-${Number(rawWidthInch)}x${Number(rawHeightInch)}-${Number(gsm)}-${cleanType.toUpperCase().slice(0, 4)}-${cleanColour.toUpperCase().slice(0, 3)}-${Date.now().toString().slice(-4)}`;

    if (cleanDefaultPlies.length > 0) {
      await clearDefaultPliesFromOthers(cleanDefaultPlies);
    }

    const paper = await PaperMaster.create({
      code,
      rawWidthInch: Number(rawWidthInch),
      rawHeightInch: Number(rawHeightInch),
      paperType: cleanType,
      gsm: Number(gsm),
      colour: cleanColour,
      looseSheetRate: Number(looseSheetRate) || 0,
      reamRate: Number(reamRate) || 0,
      description: description || `${cleanType} paper ${rawWidthInch}"x${rawHeightInch}" ${gsm} GSM ${cleanColour}`,
      defaultPlies: cleanDefaultPlies,
      isActive: true,
    });

    const now = new Date();
    const rate = await PaperRate.create({
      paperId: paper._id,
      paperCode: paper.code,
      looseSheetRate: Number(looseSheetRate) || 0,
      reamRate: Number(reamRate) || 0,
      isProvisional: false,
      effectiveFrom: now,
      effectiveTill: null,
      updatedBy: req.user?.username || "admin",
      remarks: "Initial paper creation via Admin Panel",
    });

    return res.status(201).json({
      success: true,
      message: `Sheet ${rawWidthInch}"x${rawHeightInch}" ${cleanType} ${gsm} GSM added successfully!`,
      data: {
        ...paper.toObject(),
        rawSheetWidth: paper.rawWidthInch,
        rawHeightInch: paper.rawHeightInch,
        activeRate: rate,
        currentRate: {
          looseRatePerSheet: rate.looseSheetRate,
          reamRate: rate.reamRate,
          effectiveFrom: rate.effectiveFrom,
        },
      },
    });
  } catch (error) {
    console.error("Create Paper Master error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/papers/:id (Update Sheet properties and rates)
export async function updatePaperMaster(req, res) {
  try {
    const { id } = req.params;
    const {
      rawWidthInch,
      rawHeightInch,
      paperType,
      gsm,
      colour,
      looseSheetRate,
      reamRate,
      description,
      defaultPlies,
    } = req.body || {};

    const paper = await PaperMaster.findById(id);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Sheet not found." });
    }

    if (rawWidthInch !== undefined) paper.rawWidthInch = Number(rawWidthInch);
    if (rawHeightInch !== undefined) paper.rawHeightInch = Number(rawHeightInch);
    if (paperType !== undefined) paper.paperType = String(paperType).trim();
    if (gsm !== undefined) {
      paper.gsm = Number(gsm);
      paper.gsmLabel = `${paper.gsm} GSM`;
    }
    if (colour !== undefined) paper.colour = String(colour).trim();
    if (looseSheetRate !== undefined) paper.looseSheetRate = Number(looseSheetRate);
    if (reamRate !== undefined) paper.reamRate = Number(reamRate);
    if (description !== undefined) paper.description = description;
    if (defaultPlies !== undefined) {
      const cleanDefaultPlies = normalizeDefaultPlies(defaultPlies);
      await clearDefaultPliesFromOthers(cleanDefaultPlies, paper._id);
      paper.defaultPlies = cleanDefaultPlies;
    }

    await paper.save();

    let activeRate = await PaperRate.findOne({ paperId: id, effectiveTill: null });
    if (looseSheetRate !== undefined || reamRate !== undefined) {
      const now = new Date();
      await PaperRate.updateMany(
        { paperId: id, effectiveTill: null },
        { $set: { effectiveTill: now } }
      );

      activeRate = await PaperRate.create({
        paperId: paper._id,
        paperCode: paper.code,
        looseSheetRate: looseSheetRate !== undefined ? Number(looseSheetRate) : (activeRate?.looseSheetRate || 0),
        reamRate: reamRate !== undefined ? Number(reamRate) : (activeRate?.reamRate || 0),
        isProvisional: false,
        effectiveFrom: now,
        effectiveTill: null,
        updatedBy: req.user?.username || "admin",
        remarks: "Updated via Admin Panel",
      });
    }

    return res.json({
      success: true,
      message: "Sheet updated successfully.",
      data: {
        ...paper.toObject(),
        rawSheetWidth: paper.rawWidthInch,
        rawHeightInch: paper.rawHeightInch,
        activeRate,
        currentRate: activeRate
          ? {
              looseRatePerSheet: activeRate.looseSheetRate,
              reamRate: activeRate.reamRate,
              effectiveFrom: activeRate.effectiveFrom,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Update Paper Master error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/papers/default-plies
export async function updateDefaultPlySheets(req, res) {
  try {
    const { defaults } = req.body || {};
    if (!defaults || typeof defaults !== "object") {
      return res.status(400).json({
        success: false,
        message: "defaults object mapping ply numbers (1-4) to paper IDs is required.",
      });
    }

    for (const plyKey of ["1", "2", "3", "4"]) {
      if (!(plyKey in defaults)) continue;
      const plyNum = Number(plyKey);
      const paperId = defaults[plyKey];

      await PaperMaster.updateMany(
        { defaultPlies: plyNum },
        { $pull: { defaultPlies: plyNum } }
      );

      if (paperId && mongoose.Types.ObjectId.isValid(paperId)) {
        await PaperMaster.findOneAndUpdate(
          { _id: paperId, isActive: true },
          { $addToSet: { defaultPlies: plyNum } }
        );
      }
    }

    return res.json({
      success: true,
      message: "Default paper sheets for 1–4 ply updated successfully.",
    });
  } catch (error) {
    console.error("Update Default Ply Sheets error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// DELETE /api/masters/papers/:id (Deactivate Sheet)
export async function deletePaperMaster(req, res) {
  try {
    const { id } = req.params;
    const paper = await PaperMaster.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (!paper) {
      return res.status(404).json({ success: false, message: "Sheet not found." });
    }
    return res.json({ success: true, message: "Sheet deleted successfully." });
  } catch (error) {
    console.error("Delete Paper Master error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// POST /api/masters/papers/rate (Admin Only - Versioned Update)
export async function updatePaperRate(req, res) {
  try {
    const { paperId, looseSheetRate, reamRate, remarks } = req.body || {};
    if (!paperId || looseSheetRate === undefined || reamRate === undefined) {
      return res.status(400).json({
        success: false,
        message: "paperId, looseSheetRate, and reamRate are required.",
      });
    }

    const paper = await PaperMaster.findById(paperId);
    if (!paper) {
      return res.status(404).json({ success: false, message: "Paper not found." });
    }

    paper.looseSheetRate = Number(looseSheetRate);
    paper.reamRate = Number(reamRate);
    await paper.save();

    const now = new Date();

    // 1. Close out previous active rate version
    await PaperRate.updateMany(
      { paperId, effectiveTill: null },
      { $set: { effectiveTill: now } }
    );

    // 2. Create new active version with audit trail
    const newRate = await PaperRate.create({
      paperId,
      paperCode: paper.code,
      looseSheetRate: Number(looseSheetRate),
      reamRate: Number(reamRate),
      isProvisional: false,
      effectiveFrom: now,
      effectiveTill: null,
      updatedBy: req.user?.username || "admin",
      remarks: remarks || "Rate update by Admin",
    });

    return res.json({
      success: true,
      message: `Paper rate updated with version tracking for ${paper.code}`,
      data: newRate,
    });
  } catch (error) {
    console.error("Update Paper Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// ----------------- PRINTING RATES (MINI OFFSET & DIGITAL) -----------------

// GET /api/masters/printing-rates
export async function getPrintingRates(req, res) {
  try {
    const { processType } = req.query;
    const query = { isActive: true };
    if (processType) query.processType = processType;

    const rates = await PrintingRateMaster.find(query).sort({ processType: 1, rateKey: 1 }).lean();
    return res.json({ success: true, count: rates.length, data: rates });
  } catch (error) {
    console.error("Get Printing Rates error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/printing-rates/:rateKey (Admin Only)
export async function updatePrintingRate(req, res) {
  try {
    const { rateKey } = req.params;
    const { rate, description } = req.body || {};
    if (rate === undefined || isNaN(Number(rate))) {
      return res.status(400).json({ success: false, message: "Valid rate is required." });
    }

    const updated = await PrintingRateMaster.findOneAndUpdate(
      { rateKey },
      { $set: { rate: Number(rate), ...(description ? { description } : {}) } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: "Printing rate key not found." });
    }

    return res.json({ success: true, message: `Printing rate ${rateKey} updated.`, data: updated });
  } catch (error) {
    console.error("Update Printing Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// ----------------- BINDING & FINISHING RATES -----------------

// GET /api/masters/binding-rates
export async function getBindingRates(req, res) {
  try {
    const rates = await BindingRateMaster.find({ isActive: true }).sort({ bindingType: 1 }).lean();
    return res.json({ success: true, count: rates.length, data: rates });
  } catch (error) {
    console.error("Get Binding Rates error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

function sanitizePlyRates(rawPlyRates, fallbackRate = 0) {
  const base = Number(fallbackRate) || 0;
  const out = { 1: base, 2: base, 3: base, 4: base };
  if (rawPlyRates && typeof rawPlyRates === "object") {
    for (const k of ["1", "2", "3", "4"]) {
      const val = rawPlyRates[k];
      if (val !== undefined && val !== null && val !== "" && !isNaN(Number(val)) && Number(val) >= 0) {
        out[Number(k)] = Number(val);
      }
    }
  }
  return out;
}

function sanitizeSizePlyRates(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((item) => item && String(item.sizeId || "").trim())
    .map((item) => {
      const entry = {
        sizeId: String(item.sizeId).trim().toLowerCase(),
        sizeName: String(item.sizeName || item.sizeId).trim(),
      };
      for (const k of ["ply1", "ply2", "ply3", "ply4"]) {
        if (item[k] !== undefined && item[k] !== null && item[k] !== "" && !isNaN(Number(item[k])) && Number(item[k]) >= 0) {
          entry[k] = Number(item[k]);
        }
      }
      return entry;
    });
}

// POST /api/masters/binding-rates (Admin Only)
export async function createBindingRate(req, res) {
  try {
    const {
      bindingType,
      bindingCode,
      finishedSizeCategory = "All",
      ratePerUnit,
      plyRates,
      sizePlyRates,
      unitType = "per_book",
      includesCoverAndGatta = true,
      description = "",
      image = "",
    } = req.body || {};

    if (!bindingType || !String(bindingType).trim()) {
      return res.status(400).json({ success: false, message: "Binding style name is required." });
    }
    const baseRate = ratePerUnit !== undefined && ratePerUnit !== "" ? Number(ratePerUnit) : Number(plyRates?.[1] ?? plyRates?.["1"]);
    if (isNaN(baseRate) || baseRate < 0) {
      return res.status(400).json({ success: false, message: "Valid ratePerUnit is required." });
    }

    const cleanType = String(bindingType).trim();
    const cleanPlyRates = sanitizePlyRates(plyRates, baseRate);
    const cleanSizePlyRates = sanitizeSizePlyRates(sizePlyRates);
    const rawCode = bindingCode && String(bindingCode).trim()
      ? String(bindingCode).trim()
      : `BIND_${cleanType.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "")}_${Date.now().toString().slice(-4)}`;
    const normalizedCode = rawCode.toUpperCase().replace(/\s+/g, "_");

    const existing = await BindingRateMaster.findOne({ bindingCode: normalizedCode });
    if (existing) {
      if (existing.isActive) {
        return res.status(409).json({
          success: false,
          message: `Binding code '${normalizedCode}' already exists.`,
        });
      }
      existing.bindingType = cleanType;
      existing.finishedSizeCategory = finishedSizeCategory || "All";
      existing.ratePerUnit = baseRate;
      existing.plyRates = cleanPlyRates;
      existing.sizePlyRates = cleanSizePlyRates;
      existing.unitType = unitType || "per_book";
      existing.includesCoverAndGatta = Boolean(includesCoverAndGatta);
      existing.description = description || "";
      existing.image = image || "";
      existing.isActive = true;
      await existing.save();
      return res.status(201).json({
        success: true,
        message: `Binding rate '${cleanType}' created successfully.`,
        data: existing,
      });
    }

    const created = await BindingRateMaster.create({
      bindingType: cleanType,
      bindingCode: normalizedCode,
      finishedSizeCategory: finishedSizeCategory || "All",
      ratePerUnit: baseRate,
      plyRates: cleanPlyRates,
      sizePlyRates: cleanSizePlyRates,
      unitType: unitType || "per_book",
      includesCoverAndGatta: Boolean(includesCoverAndGatta),
      description: description || "",
      image: image || "",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `Binding rate '${cleanType}' created successfully.`,
      data: created,
    });
  } catch (error) {
    console.error("Create Binding Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/binding-rates/:bindingCode (Admin Only)
export async function updateBindingRate(req, res) {
  try {
    const { bindingCode } = req.params;
    const {
      bindingType,
      finishedSizeCategory,
      ratePerUnit,
      plyRates,
      sizePlyRates,
      unitType,
      includesCoverAndGatta,
      description,
      image,
    } = req.body || {};

    if (ratePerUnit !== undefined && (isNaN(Number(ratePerUnit)) || Number(ratePerUnit) < 0)) {
      return res.status(400).json({ success: false, message: "Valid ratePerUnit is required." });
    }

    const updateFields = {};
    if (bindingType !== undefined && String(bindingType).trim()) {
      updateFields.bindingType = String(bindingType).trim();
    }
    if (finishedSizeCategory !== undefined) {
      updateFields.finishedSizeCategory = String(finishedSizeCategory).trim() || "All";
    }
    if (ratePerUnit !== undefined) {
      updateFields.ratePerUnit = Number(ratePerUnit);
    }
    if (plyRates !== undefined) {
      const fallback = updateFields.ratePerUnit ?? Number(plyRates?.[1] ?? plyRates?.["1"] ?? 0);
      updateFields.plyRates = sanitizePlyRates(plyRates, fallback);
      if (updateFields.ratePerUnit === undefined) {
        updateFields.ratePerUnit = updateFields.plyRates[1];
      }
    }
    if (sizePlyRates !== undefined) {
      updateFields.sizePlyRates = sanitizeSizePlyRates(sizePlyRates);
    }
    if (unitType !== undefined) {
      updateFields.unitType = unitType;
    }
    if (includesCoverAndGatta !== undefined) {
      updateFields.includesCoverAndGatta = Boolean(includesCoverAndGatta);
    }
    if (description !== undefined) {
      updateFields.description = description;
    }
    if (image !== undefined) {
      updateFields.image = String(image || "").trim();
    }

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({ success: false, message: "No fields provided to update." });
    }

    const updated = await BindingRateMaster.findOneAndUpdate(
      { bindingCode: bindingCode.toUpperCase() },
      { $set: updateFields },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: "Binding rate code not found." });
    }

    return res.json({ success: true, message: `Binding rate updated.`, data: updated });
  } catch (error) {
    console.error("Update Binding Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// DELETE /api/masters/binding-rates/:bindingCode (Admin Only)
export async function deleteBindingRate(req, res) {
  try {
    const { bindingCode } = req.params;
    const deleted = await BindingRateMaster.findOneAndUpdate(
      { bindingCode: bindingCode.toUpperCase() },
      { $set: { isActive: false } },
      { new: true }
    );

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Binding rate code not found." });
    }

    return res.json({ success: true, message: `Binding rate '${deleted.bindingType}' deleted.` });
  } catch (error) {
    console.error("Delete Binding Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// GET /api/masters/finishing-rates
export async function getFinishingRates(req, res) {
  try {
    const rates = await FinishingRateMaster.find({ isActive: true }).sort({ serviceType: 1 }).lean();
    return res.json({ success: true, count: rates.length, data: rates });
  } catch (error) {
    console.error("Get Finishing Rates error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/finishing-rates/:serviceKey (Admin Only)
export async function updateFinishingRate(req, res) {
  try {
    const { serviceKey } = req.params;
    const { ratePerBook } = req.body || {};
    if (ratePerBook === undefined || isNaN(Number(ratePerBook))) {
      return res.status(400).json({ success: false, message: "Valid ratePerBook is required." });
    }

    const updated = await FinishingRateMaster.findOneAndUpdate(
      { serviceKey: serviceKey.toUpperCase() },
      { $set: { ratePerBook: Number(ratePerBook) } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: "Finishing rate key not found." });
    }

    return res.json({ success: true, message: `Finishing rate updated.`, data: updated });
  } catch (error) {
    console.error("Update Finishing Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// ----------------- BOOK SIZES (BILL BOOK DIMENSIONS & YIELD) -----------------

const DEFAULT_BOOK_SIZES_SEED = [
  { sizeId: "a4", name: "A4", dimensions: '8.27" × 11.69"', widthInch: 8.27, heightInch: 11.69, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 4, group: "ISO A-Series", tag: "Office Invoice", description: "Standard Office Invoice & Order Book (4 out of 18×22 Sheet)", sortOrder: 1 },
  { sizeId: "a5", name: "A5", dimensions: '5.83" × 8.27"', widthInch: 5.83, heightInch: 8.27, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 8, group: "ISO A-Series", tag: "Cash Memo", description: "Standard Retail Cash Memo & Receipt Book (8 out of 18×22 Sheet)", sortOrder: 2 },
  { sizeId: "a6", name: "A6", dimensions: '4.13" × 5.83"', widthInch: 4.13, heightInch: 5.83, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 16, group: "ISO A-Series", tag: "Pocket Slip / Token", description: "Pocket Receipt, Delivery Slip & Token Book (16 out of 18×22 Sheet)", sortOrder: 3 },
  { sizeId: "half-letter", name: "Half Letter", dimensions: '5.50" × 8.50"', widthInch: 5.5, heightInch: 8.5, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 8, group: "Office & Letter", tag: "Half Letter Memo", description: "Half Letter Memo & Counter Voucher Book (8 out of 18×22 Sheet)", sortOrder: 4 },
  { sizeId: "legal", name: "Legal", dimensions: '8.50" × 14.00"', widthInch: 8.5, heightInch: 14.0, rawSheetWidth: 23, rawSheetHeight: 36, yieldPerSheet: 6, group: "Office & Letter", tag: "Legal Agreement", description: "Full Size Agreement & Advocate Form Book (6 out of 23×36 Sheet)", sortOrder: 5 },
  { sizeId: "1-4", name: "1/4", dimensions: '8.50" × 10.50"', widthInch: 8.5, heightInch: 10.5, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 4, group: "Fractional Demy", tag: "1/4th Demy Book", description: "Quarter Demy Commercial Ledger & Invoice Book (4 out of 18×22 Sheet)", sortOrder: 6 },
  { sizeId: "1-5", name: "1/5", dimensions: '6.00" × 7.90"', widthInch: 6.0, heightInch: 7.9, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 6, group: "Fractional Demy", tag: "1/5th Demy Slip", description: "Fifth Demy Delivery & Estimate Book (6 out of 18×22 Sheet)", sortOrder: 7 },
  { sizeId: "1-6", name: "1/6", dimensions: '7.00" × 8.50"', widthInch: 7.0, heightInch: 8.5, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 6, group: "Fractional Demy", tag: "1/6th Demy Slip", description: "Sixth Demy Service & Gate Pass Book (6 out of 18×22 Sheet)", sortOrder: 8 },
  { sizeId: "1-8", name: "1/8", dimensions: '5.50" × 7.00"', widthInch: 5.5, heightInch: 7.0, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 8, group: "Fractional Demy", tag: "1/8th Demy Standard", description: "Traditional 1/8 Demy Retail Counter Bill Book (8 out of 18×22 Sheet)", sortOrder: 9 },
  { sizeId: "1-10", name: "1/10", dimensions: '3.60" × 6.00"', widthInch: 3.6, heightInch: 6.0, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 10, group: "Fractional Demy", tag: "1/10th Demy Memo", description: "Compact 1/10 Demy Cash Slip & Token Book (10 out of 18×22 Sheet)", sortOrder: 10 },
  { sizeId: "1-12", name: "1/12", dimensions: '4.13" × 7.09"', widthInch: 4.13, heightInch: 7.09, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 12, group: "Fractional Demy", tag: "1/12th Demy Challan", description: "Slim 1/12 Demy Delivery Challan Book (12 out of 18×22 Sheet)", sortOrder: 11 },
  { sizeId: "1-16", name: "1/16", dimensions: '4.13" × 5.12"', widthInch: 4.13, heightInch: 5.12, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 16, group: "Fractional Demy", tag: "1/16th Demy Token", description: "Mini 1/16 Demy Token & Coupon Book (16 out of 18×22 Sheet)", sortOrder: 12 },
  { sizeId: "4.5x11", name: '4.5" × 11"', dimensions: '4.50" × 11.00"', widthInch: 4.5, heightInch: 11.0, rawSheetWidth: 18, rawSheetHeight: 22, yieldPerSheet: 8, group: "Specialty", tag: "Slim Counter Book", description: "Slim Counter Bill Book (8 out of 18×22 Sheet)", sortOrder: 13 },
];

function formatBookDimensions(w, h) {
  return `${Number(w).toFixed(2)}" × ${Number(h).toFixed(2)}"`;
}

// GET /api/masters/book-sizes
export async function getBookSizes(req, res) {
  try {
    const totalCount = await BookSizeMaster.countDocuments();
    if (totalCount === 0) {
      await BookSizeMaster.insertMany(DEFAULT_BOOK_SIZES_SEED);
    }

    const sizes = await BookSizeMaster.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    const formatted = sizes.map((s) => ({
      ...s,
      id: s.sizeId,
    }));

    return res.json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    console.error("Get Book Sizes error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// POST /api/masters/book-sizes (Admin Only)
export async function createBookSize(req, res) {
  try {
    const {
      sizeId,
      name,
      widthInch,
      heightInch,
      rawSheetWidth = 18,
      rawSheetHeight = 22,
      yieldPerSheet = 4,
      group = "ISO A-Series",
      tag = "",
      description = "",
      popular = false,
    } = req.body || {};

    if (!name || !String(name).trim() || !widthInch || !heightInch) {
      return res.status(400).json({
        success: false,
        message: "Size name, width (inch), and height (inch) are required.",
      });
    }

    const cleanName = String(name).trim();
    const rawId = sizeId && String(sizeId).trim()
      ? String(sizeId).trim()
      : cleanName.replace(/[^a-zA-Z0-9.]+/g, "-").replace(/^-|-$/g, "");
    const normalizedId = rawId.toLowerCase();
    const dims = formatBookDimensions(widthInch, heightInch);

    const existing = await BookSizeMaster.findOne({ sizeId: normalizedId });
    if (existing) {
      if (existing.isActive) {
        return res.status(409).json({
          success: false,
          message: `Book size ID '${normalizedId}' already exists.`,
        });
      }
      existing.name = cleanName;
      existing.dimensions = dims;
      existing.widthInch = Number(widthInch);
      existing.heightInch = Number(heightInch);
      existing.rawSheetWidth = Number(rawSheetWidth) || 18;
      existing.rawSheetHeight = Number(rawSheetHeight) || 22;
      existing.yieldPerSheet = Number(yieldPerSheet) || 4;
      existing.group = String(group).trim() || "ISO A-Series";
      existing.tag = String(tag || "").trim();
      existing.description = description || "";
      existing.popular = Boolean(popular);
      existing.isActive = true;
      await existing.save();

      return res.status(201).json({
        success: true,
        message: `Book size '${cleanName}' created successfully.`,
        data: { ...existing.toObject(), id: existing.sizeId },
      });
    }

    const count = await BookSizeMaster.countDocuments();
    const created = await BookSizeMaster.create({
      sizeId: normalizedId,
      name: cleanName,
      dimensions: dims,
      widthInch: Number(widthInch),
      heightInch: Number(heightInch),
      rawSheetWidth: Number(rawSheetWidth) || 18,
      rawSheetHeight: Number(rawSheetHeight) || 22,
      yieldPerSheet: Number(yieldPerSheet) || 4,
      group: String(group).trim() || "ISO A-Series",
      tag: String(tag || "").trim(),
      description:
        description ||
        `${cleanName} (${yieldPerSheet} out of ${rawSheetWidth}×${rawSheetHeight} Sheet)`,
      popular: Boolean(popular),
      sortOrder: count + 1,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `Book size '${cleanName}' created successfully.`,
      data: { ...created.toObject(), id: created.sizeId },
    });
  } catch (error) {
    console.error("Create Book Size error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/book-sizes/:sizeId (Admin Only)
export async function updateBookSize(req, res) {
  try {
    const { sizeId } = req.params;
    const {
      name,
      widthInch,
      heightInch,
      rawSheetWidth,
      rawSheetHeight,
      yieldPerSheet,
      group,
      tag,
      description,
      popular,
    } = req.body || {};

    const doc = await BookSizeMaster.findOne({ sizeId: sizeId.toLowerCase() });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Book size not found." });
    }

    if (name !== undefined && String(name).trim()) doc.name = String(name).trim();
    if (widthInch !== undefined) doc.widthInch = Number(widthInch);
    if (heightInch !== undefined) doc.heightInch = Number(heightInch);
    if (widthInch !== undefined || heightInch !== undefined) {
      doc.dimensions = formatBookDimensions(doc.widthInch, doc.heightInch);
    }
    if (rawSheetWidth !== undefined) doc.rawSheetWidth = Number(rawSheetWidth);
    if (rawSheetHeight !== undefined) doc.rawSheetHeight = Number(rawSheetHeight);
    if (yieldPerSheet !== undefined) doc.yieldPerSheet = Number(yieldPerSheet);
    if (group !== undefined) doc.group = String(group).trim() || "ISO A-Series";
    if (tag !== undefined) doc.tag = String(tag).trim();
    if (description !== undefined) doc.description = description;
    if (popular !== undefined) doc.popular = Boolean(popular);

    await doc.save();

    return res.json({
      success: true,
      message: `Book size '${doc.name}' updated.`,
      data: { ...doc.toObject(), id: doc.sizeId },
    });
  } catch (error) {
    console.error("Update Book Size error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// DELETE /api/masters/book-sizes/:sizeId (Admin Only)
export async function deleteBookSize(req, res) {
  try {
    const { sizeId } = req.params;
    const deleted = await BookSizeMaster.findOneAndUpdate(
      { sizeId: sizeId.toLowerCase() },
      { $set: { isActive: false } },
      { new: true }
    );

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Book size not found." });
    }

    return res.json({
      success: true,
      message: `Book size '${deleted.name}' deleted.`,
    });
  } catch (error) {
    console.error("Delete Book Size error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// ----------------- STICKER / LABEL / CARD SHEET RATES -----------------

function sanitizeSlabs(rawSlabs) {
  if (!Array.isArray(rawSlabs) || rawSlabs.length === 0) return [];
  return rawSlabs
    .map((s) => ({
      label: String(s.label || "").trim(),
      minQty: Math.max(1, Number(s.minQty) || 1),
      maxQty: s.maxQty === null || s.maxQty === "" || s.maxQty === undefined ? null : Number(s.maxQty),
      a2vRate: Math.max(0, Number(s.a2vRate) || 0),
      clientRate:
        s.clientRate === null || s.clientRate === "" || s.clientRate === undefined
          ? null
          : Math.max(0, Number(s.clientRate)),
    }))
    .filter((s) => s.label);
}

// GET /api/masters/sticker-rates
export async function getStickerRates(req, res) {
  try {
    const totalCount = await StickerSheetRate.countDocuments({});
    if (totalCount === 0) {
      await seedStickerRates();
    }

    const { category, sheetSize } = req.query;
    const query = { isActive: true };
    if (category) query.category = String(category).toLowerCase().trim();
    if (sheetSize) query.sheetSize = String(sheetSize).trim();

    const rates = await StickerSheetRate.find(query)
      .sort({ category: 1, sheetSize: -1, sortOrder: 1, sheetType: 1 })
      .lean();

    return res.json({ success: true, count: rates.length, data: rates });
  } catch (error) {
    console.error("Get Sticker Rates error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// POST /api/masters/sticker-rates (Manager or Admin)
export async function createStickerRate(req, res) {
  try {
    const { category, sheetSize, sheetType, sortOrder, slabs } = req.body;
    if (!category || !sheetSize || !sheetType) {
      return res.status(400).json({
        success: false,
        message: "category, sheetSize, and sheetType are required.",
      });
    }

    const cleanSlabs = sanitizeSlabs(slabs);
    if (cleanSlabs.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one valid quantity slab is required.",
      });
    }

    const created = await StickerSheetRate.create({
      category: String(category).toLowerCase().trim(),
      sheetSize: String(sheetSize).trim(),
      sheetType: String(sheetType).trim(),
      sortOrder: Number(sortOrder) || 0,
      slabs: cleanSlabs,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `Sheet rate '${created.sheetType}' created.`,
      data: created,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This sheet type already exists for the selected category and sheet size.",
      });
    }
    console.error("Create Sticker Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// PUT /api/masters/sticker-rates/:id (Manager or Admin)
export async function updateStickerRate(req, res) {
  try {
    const { id } = req.params;
    const doc = await StickerSheetRate.findById(id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "Sticker sheet rate not found." });
    }

    const { category, sheetSize, sheetType, sortOrder, slabs, isActive } = req.body;
    if (category !== undefined) doc.category = String(category).toLowerCase().trim();
    if (sheetSize !== undefined) doc.sheetSize = String(sheetSize).trim();
    if (sheetType !== undefined) doc.sheetType = String(sheetType).trim();
    if (sortOrder !== undefined) doc.sortOrder = Number(sortOrder) || 0;
    if (isActive !== undefined) doc.isActive = Boolean(isActive);
    if (slabs !== undefined) {
      const cleanSlabs = sanitizeSlabs(slabs);
      if (cleanSlabs.length === 0) {
        return res.status(400).json({
          success: false,
          message: "At least one valid quantity slab is required.",
        });
      }
      doc.slabs = cleanSlabs;
    }

    await doc.save();

    return res.json({
      success: true,
      message: `Sheet rate '${doc.sheetType}' updated.`,
      data: doc,
    });
  } catch (error) {
    console.error("Update Sticker Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

// DELETE /api/masters/sticker-rates/:id (Manager or Admin)
export async function deleteStickerRate(req, res) {
  try {
    const { id } = req.params;
    const deleted = await StickerSheetRate.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Sticker sheet rate not found." });
    }

    return res.json({
      success: true,
      message: `Sheet rate '${deleted.sheetType}' deleted.`,
    });
  } catch (error) {
    console.error("Delete Sticker Rate error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
