import { Message } from "../models/Message.js";
import { Conversation } from "../models/Conversation.js";

/**
 * Save a direct message and update/create conversation
 */
export const saveDirectMessage = async (senderId, receiverId, content, messageType = "text") => {
  // 1. Create message
  const newMessage = new Message({
    senderId,
    receiverId,
    content,
    messageType,
    status: "sent",
  });

  const savedMessage = await newMessage.save();

  // 2. Find or create conversation
  let conversation = await Conversation.findOne({
    participants: { $all: [senderId, receiverId] },
  });

  if (!conversation) {
    conversation = new Conversation({
      participants: [senderId, receiverId],
      lastMessage: savedMessage._id,
    });
  } else {
    conversation.lastMessage = savedMessage._id;
  }

  await conversation.save();

  return savedMessage.populate("senderId", "name email avatar");
};

/**
 * Save a group message
 */
export const saveGroupMessage = async (senderId, groupId, content, messageType = "text") => {
  const newMessage = new Message({
    senderId,
    groupId,
    content,
    messageType,
    status: "sent",
  });

  const savedMessage = await newMessage.save();
  return savedMessage.populate("senderId", "name email avatar");
};

/**
 * Mark messages as seen for a user in a specific conversation/group
 */
export const markMessagesAsSeen = async (userId, senderId) => {
  return await Message.updateMany(
    { senderId: senderId, receiverId: userId, status: { $ne: "seen" } },
    { $set: { status: "seen" } }
  );
};
