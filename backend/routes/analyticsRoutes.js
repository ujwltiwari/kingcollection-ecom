import express from "express";
import { getAdminAnalytics } from "../controllers/analyticsController.js";
import { protect } from "../middleware/authMiddleware.js";
import admin from "../middleware/adminMiddleware.js";

const router = express.Router();

// ADMIN DASHBOARD ANALYTICS
router.get("/dashboard", protect, admin, getAdminAnalytics);

export default router;
