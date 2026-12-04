import express from "express";
import {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";
import { requireManagerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", getCategories);
router.get("/:id", getCategoryById);

// Manager & Admin mutation endpoints
router.post("/", requireManagerOrAdmin, createCategory);
router.put("/:id", requireManagerOrAdmin, updateCategory);
router.delete("/:id", requireManagerOrAdmin, deleteCategory);

export default router;
