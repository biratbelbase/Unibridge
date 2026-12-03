import express from "express";
import {
  getAllAdminUsers,
  suspendUser,
  unsuspendUser,
  deleteUser,
  getAllPosts,
  getReports,
  adminDeletePost,
  adminDeleteComment,
  markReportReviewed,
} from "../controllers/admin.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";
import { verifySuperAdmin } from "../middleware/verifySuperAdmin.js";

const router = express.Router();

// All admin routes must be protected
router.use(verifyToken, verifySuperAdmin);

router.get("/users", getAllAdminUsers);
router.put("/users/:id/suspend", suspendUser);
router.put("/users/:id/unsuspend", unsuspendUser);
router.delete("/users/:id", deleteUser);

router.get("/posts", getAllPosts);
router.get("/reports", getReports);
router.delete("/posts/:id", adminDeletePost);
router.delete("/posts/:postId/comments/:commentId", adminDeleteComment);
router.put("/reports/:id/reviewed", markReportReviewed);

export default router;
