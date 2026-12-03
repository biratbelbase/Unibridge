import Notification from "../models/notification.model.js";
import { getIO } from "../chat/sockets/chat.socket.js";

export const createNotification = async ({ receiver, sender, type, resourceId, resourceType, text, link }) => {
  try {
    // Don't notify if sender is the same as receiver
    if (receiver.toString() === sender.toString()) {
      return null;
    }

    const notification = await Notification.create({
      receiver,
      sender,
      type,
      resourceId,
      resourceType,
      text,
      link,
    });

    const populatedNotification = await notification.populate("sender", "name avatar");

    const io = getIO();
    if (io) {
      // The socket logic joins rooms for users using their string representation of ID
      io.to(receiver.toString()).emit("new_notification", populatedNotification);
    } else {
        console.warn("Socket.io instance not initialized, real-time notification could not be sent.");
    }

    return populatedNotification;
  } catch (error) {
    console.error("Error creating notification:", error);
    return null;
  }
};
