import express from "express";
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  updateProductStock,
  deleteProduct,
  getLowStockProducts,
} from "../controllers/productController.js";

import { protect } from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";

const router = express.Router();

router.get("/", getProducts);
router.get("/admin/low-stock", protect, admin, getLowStockProducts);
router.get("/:id", getProductById);

router.post("/", protect, admin, createProduct);
router.put("/:id", protect, admin, updateProduct);
router.put("/:id/stock", protect, admin, updateProductStock);
router.delete("/:id", protect, admin, deleteProduct);

export default router;
