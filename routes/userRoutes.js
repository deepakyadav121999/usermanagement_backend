import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getProfile,
  updateMyProfile,
  getUserById,
} from "../controllers/userController.js";

const router = express.Router();

router.get("/profile/me", protect, getProfile);
router.put("/profile/me", protect, updateMyProfile);

router.get("/", protect, authorize("admin", "manager"), getUsers);
router.post("/", protect, authorize("admin"), createUser);
router.get("/:id", protect, authorize("admin", "manager"), getUserById);
router.put("/:id", protect, authorize("admin", "manager"), updateUser);
router.delete("/:id", protect, authorize("admin"), deleteUser);

export default router;