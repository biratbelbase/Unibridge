import express from "express";
import multer from "multer";
import { sendMessage, getConversations, getConversationMessages } from "../controllers/messageController.js";
import { createNewGroup, addMember, getGroupData, deleteGroup } from "../controllers/groupController.js";
import { uploadFile } from "../controllers/uploadController.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Apply auth middleware to all routes in this module
router.use(verifyToken);

// Message-related routes
router.post("/message", sendMessage);
router.get("/conversations", getConversations);
router.get("/messages/:conversationId", getConversationMessages);

// Group-related routes
router.post("/group/create", createNewGroup);
router.post("/group/add-member", addMember);
router.get("/group/:id", getGroupData);
router.delete("/group/:id", deleteGroup);

// Upload routes
router.post("/upload", upload.single("file"), uploadFile);

export default router;
