import express from "express";
import {
  createSubmittedQuote,
  getSubmittedQuotes,
  getUnreadSubmittedQuotesCount,
  updateSubmittedQuoteStatus,
  deleteSubmittedQuote,
} from "../controllers/submittedQuoteController.js";
import { requireAuth, requireManagerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Salesperson sends a quote from Quote Builder
router.post("/", requireAuth, createSubmittedQuote);

// List submitted quotes (all for manager/admin, own for salesperson)
router.get("/", requireAuth, getSubmittedQuotes);

// Unread badge count
router.get("/unread-count", requireAuth, getUnreadSubmittedQuotesCount);

// Manager / Admin acknowledges ("Mark as Read / Okay") or reopens
router.patch("/:id/status", requireManagerOrAdmin, updateSubmittedQuoteStatus);

// Manager / Admin deletes a submitted quote
router.delete("/:id", requireManagerOrAdmin, deleteSubmittedQuote);

export default router;
