import express from "express";
import {
  getProducts,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/productController.js";
import { requireManagerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", getProducts);
router.get("/:slugOrId", getProductBySlug);

// Manager & Admin mutation endpoints
router.post("/", requireManagerOrAdmin, createProduct);
router.put("/:id", requireManagerOrAdmin, updateProduct);
router.delete("/:id", requireManagerOrAdmin, deleteProduct);

export default router;
