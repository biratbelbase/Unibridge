import express from "express";
import multer from "multer";

import {
  createPost,
  getFeed,
  getPostById,
  uploadPostImage,
  toggleUpvote,
  addComment,
  getComments,
  toggleBookmark,
  updatePost,
  deletePost,
  updateComment,
  deleteComment,
  reportPost
} from "../controllers/post.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

// memory storage => faster, no disk writes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

router.get("/feed", getFeed);
router.get("/:id", getPostById);
router.get("/:id/comments", getComments);

router.post("/", verifyToken, createPost);
router.put("/:id", verifyToken, updatePost);
router.delete("/:id", verifyToken, deletePost);

router.post("/:id/upvote", verifyToken, toggleUpvote);

router.post("/:id/comments", verifyToken, addComment);
router.put("/:id/comments/:commentId", verifyToken, updateComment);
router.delete("/:id/comments/:commentId", verifyToken, deleteComment);

router.post("/:id/bookmark", verifyToken, toggleBookmark);
router.post("/:id/report", verifyToken, reportPost);
router.post("/upload-image", verifyToken, upload.single("image"), uploadPostImage);

export default router;
