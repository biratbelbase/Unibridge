import express from "express";
import multer from "multer";
import { getAllUsers, getUserProfile, getUserPosts, getUserBookmarks, updateProfile, toggleFollow, getFollowers, getFollowing } from "../controllers/user.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

router.put("/profile", verifyToken, upload.single("avatar"), updateProfile);
router.get("/", verifyToken, getAllUsers);
router.get("/:id", verifyToken, getUserProfile);
router.get("/:id/posts", verifyToken, getUserPosts);
router.get("/:id/bookmarks", verifyToken, getUserBookmarks);

router.patch("/:id/follow", verifyToken, toggleFollow);
router.get("/:id/followers", verifyToken, getFollowers);
router.get("/:id/following", verifyToken, getFollowing);

export default router;
