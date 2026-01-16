import express from "express";
import {
  registerUser,
  loginUser,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import User from "../Models/User.js";

const router = express.Router();

/* ================= AUTH ROUTES ================= */

// REGISTER USER
router.post("/register", registerUser);

// LOGIN USER
router.post("/login", loginUser);

// USER PROFILE (JWT PROTECTED)
router.get("/profile", protect, (req, res) => {
  res.status(200).json(req.user);
});

// ADMIN PROFILE (JWT + ADMIN)
router.get("/admin-profile", protect, adminMiddleware, (req, res) => {
  res.status(200).json({
    message: "Welcome Admin",
    admin: req.user,
  });
});

/* ================= TEMP: SEED ADMIN ================= */
// ⚠️ REMOVE AFTER FIRST USE
router.post("/seed-admin", async (req, res) => {
  try {
    const adminExists = await User.findOne({
      email: "admin@test.com",
    });

    if (adminExists) {
      return res.json({ message: "Admin already exists" });
    }

    const admin = await User.create({
      name: "Admin",
      email: "admin@test.com",
      password: "123456",
      isAdmin: true,
    });

    res.status(201).json({
      message: "Admin created",
      admin,
    });
  } catch (error) {
    res.status(500).json({ message: "Admin seed failed" });
  }
});

export default router;
