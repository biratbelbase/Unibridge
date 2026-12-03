import { saveDirectMessage, saveGroupMessage } from "../services/messageService.js";

import { Conversation as ChatConversation } from "../models/Conversation.js";
import { Message as ChatMessage } from "../models/Message.js";
import { Group } from "../models/Group.js";

export const sendMessage = async (req, res) => {
  try {
    const { receiverId, groupId, content, messageType } = req.body;
    const senderId = req.userId; // Provided by verifyToken middleware

    if (!content) {
      return res.status(400).json({ success: false, message: "Content is required" });
    }

    if (!receiverId && !groupId) {
      return res.status(400).json({ success: false, message: "receiverId or groupId is required" });
    }

    let savedMessage;

    if (groupId) {
      savedMessage = await saveGroupMessage(senderId, groupId, content, messageType);
    } else {
      savedMessage = await saveDirectMessage(senderId, receiverId, content, messageType);
    }

    return res.status(201).json({ success: true, message: savedMessage });
  } catch (error) {
    console.error("Error in sendMessage", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getConversations = async (req, res) => {
  try {
    const userId = req.userId;

    let conversations = await ChatConversation.find({
      participants: userId,
    })
      .populate("participants", "name email avatar")
      .populate({
        path: "lastMessage",
        select: "content messageType status createdAt senderId",
      })
      .lean();

    // Replace null participants (deleted users) with a safe placeholder
    conversations = conversations.map((c) => ({
      ...c,
      participants: c.participants.map((p) =>
        p === null
          ? { _id: null, name: "Deleted User", avatar: null, deleted: true }
          : p
      ),
    }));

    const groups = await Group.find({
      members: userId,
    }).lean();

    const allChats = [...conversations, ...groups].sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    );

    return res.status(200).json({ success: true, conversations: allChats });
  } catch (error) {
    console.error("Error in getConversations", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getConversationMessages = async (req, res) => {
  try {
    // The :conversationId param is always the OTHER user's _id (partner userId)
    const { conversationId: partnerId } = req.params;
    const { cursor, limit = 20 } = req.query;
    const currentUserId = req.userId.toString();

    // Validate it looks like a MongoDB ObjectId
    if (!partnerId || !/^[a-f\d]{24}$/i.test(partnerId)) {
      return res.status(400).json({ success: false, message: "Invalid ID" });
    }

    // Find the conversation that contains BOTH the current user and the partner
    const conversation = await ChatConversation.findOne({
      participants: { $all: [currentUserId, partnerId] },
    });

    if (!conversation) {
      // No conversation yet — return empty messages (first time chatting)
      return res.status(200).json({ success: true, messages: [], nextCursor: null });
    }

    // Security: verify current user is genuinely a participant
    const isParticipant = conversation.participants
      .map((p) => p.toString())
      .includes(currentUserId);

    if (!isParticipant) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Build the message query — scoped strictly to this pair
    const query = {
      $or: [
        { senderId: currentUserId, receiverId: partnerId },
        { senderId: partnerId, receiverId: currentUserId },
      ],
    };

    if (cursor) {
      query.createdAt = { $lt: new Date(cursor) };
    }

    const messages = await ChatMessage.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate("senderId", "name email avatar");

    return res.status(200).json({
      success: true,
      conversationId: conversation._id.toString(), // frontend needs this to join the socket room
      messages,
      nextCursor: messages.length ? messages[messages.length - 1].createdAt : null,
    });
  } catch (error) {
    console.error("Error in getConversationMessages", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
