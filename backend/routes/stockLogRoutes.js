import express from "express";
import { getStockLogs } from "../controllers/stockLogController.js";
import { protect } from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

router.get("/", protect, adminMiddleware, getStockLogs);

export default router;
