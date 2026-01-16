import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import { getDashboardStats } from "../controllers/adminController.js";

const router = express.Router();

// ================= ADMIN DASHBOARD STATS =================
router.get("/dashboard", protect, adminMiddleware, getDashboardStats);

export default router;
