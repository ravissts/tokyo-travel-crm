
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getAllAdmins,
  changePassword,
  createAdmin,
  updateAdmin,
  deleteAdmin,
} = require("../controllers/userController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

// Register User
router.post("/register", registerUser);

// Login User
router.post("/login", loginUser);
router.get("/admins", protect, authorizeRoles("ADMIN"), getAllAdmins);
router.patch("/change-password", protect, authorizeRoles("ADMIN"), changePassword);
router.post("/admins", protect, authorizeRoles("ADMIN"), createAdmin);
router.patch("/admins/:id", protect, authorizeRoles("ADMIN"), updateAdmin);
router.delete("/admins/:id", protect, authorizeRoles("ADMIN"), deleteAdmin);

module.exports = router;
