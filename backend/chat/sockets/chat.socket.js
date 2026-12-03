import { Server } from "socket.io";
import { UserStatus } from "../models/UserStatus.js";
import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";
import { Group } from "../models/Group.js"; // BUG 2 FIX: static import instead of dynamic
import { saveDirectMessage, saveGroupMessage, markMessagesAsSeen } from "../services/messageService.js";
import { createNotification } from "../../services/notification.service.js";

let ioInstance;

export const setupSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: ["http://localhost:3000", process.env.FRONTEND_URL],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  ioInstance = io;

  // Authenticate socket connection using userId from auth payload
  io.use((socket, next) => {
    const userId = socket.handshake.auth.userId;
    if (!userId) {
      return next(new Error("Authentication error"));
    }
    socket.userId = userId;
    next();
  });

  io.on("connection", async (socket) => {
    console.log(`User connected: ${socket.userId} with socketId: ${socket.id}`);

    // Update real-time connection status
    await updateOnlineStatus(socket.userId, socket.id, true);

    // Broadcast to others that this user is online
    socket.broadcast.emit("user_online_status", { userId: socket.userId, isOnline: true });

    // Send all online users to this newly connected user
    const sendInitialOnlineUsers = async () => {
      const allOnline = await UserStatus.find({ isOnline: true });
      socket.emit(
        "initial_online_users",
        allOnline.map((u) => ({ userId: u.userId.toString(), isOnline: true, lastSeen: u.lastSeen }))
      );
    };

    await sendInitialOnlineUsers();

    // Allow frontend to request the current list on demand
    socket.on("get_online_users", sendInitialOnlineUsers);

    // Join a personal room (used for DM delivery and direct events)
    socket.join(socket.userId);

    // NOTE: join_conversation is kept for backwards compatibility but DM delivery now uses
    // personal rooms exclusively (see BUG 1 fix below). It is still safe to call.
    socket.on("join_conversation", async (conversationId) => {
      try {
        const conv = await Conversation.findOne({
          _id: conversationId,
          participants: socket.userId,
        });
        if (!conv) {
          console.warn(`User ${socket.userId} tried to join conversation_${conversationId} — denied`);
          return;
        }
        socket.join(`conversation_${conversationId}`);
        console.log(`User ${socket.userId} joined conversation_${conversationId}`);
      } catch (err) {
        console.error("join_conversation error:", err);
      }
    });

    // Join a group room — validate membership first
    socket.on("join_group", async (groupId) => {
      try {
        const group = await Group.findOne({ _id: groupId, members: socket.userId });
        if (!group) {
          console.warn(`User ${socket.userId} tried to join group_${groupId} — denied (not a member)`);
          return;
        }
        socket.join(`group_${groupId}`);
        console.log(`User ${socket.userId} joined group_${groupId}`);
      } catch (err) {
        console.error("join_group error:", err);
      }
    });

    // Handle incoming messages
    socket.on("send_message", async (data) => {
      const { receiverId, groupId, content, messageType = "text" } = data;

      try {
        let savedMessage;

        if (groupId) {
          // BUG 3 FIX: validate sender is a group member before saving
          const group = await Group.findOne({ _id: groupId, members: socket.userId });
          if (!group) {
            socket.emit("error", { message: "You are not a member of this group" });
            return;
          }

          savedMessage = await saveGroupMessage(socket.userId, groupId, content, messageType);

          // Emit to all members' personal rooms to ensure sidebar updates even if they don't have the group open
          group.members.forEach((memberId) => {
            io.to(memberId.toString()).emit("receive_message", savedMessage);
          });

        } else if (receiverId) {
          savedMessage = await saveDirectMessage(socket.userId, receiverId, content, messageType);

          // BUG 1 FIX: always deliver DMs via personal rooms instead of conversation rooms.
          // Conversation rooms caused messages to be lost for new conversations because the
          // frontend hadn't joined the room yet (no conversationId returned on empty chat).
          io.to(receiverId).emit("receive_message", savedMessage);   // receiver
          socket.emit("receive_message", savedMessage);               // sender

          // Only notify on the FIRST message between these two users
          const previousMessageCount = await Message.countDocuments({
            $or: [
              { senderId: socket.userId, receiverId },
              { senderId: receiverId, receiverId: socket.userId },
            ],
          });

          if (previousMessageCount <= 1) {
            await createNotification({
              receiver: receiverId,
              sender: socket.userId,
              type: "message",
              resourceId: savedMessage._id,
              resourceType: "message",
              text: "sent you a message",
              link: `/chat`,
            });
          }
        }

      } catch (error) {
        console.error("Socket error on send_message:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // Typing indicators
    socket.on("typing_start", ({ receiverId, groupId }) => {
      if (groupId) {
        socket.to(`group_${groupId}`).emit("user_typing", { userId: socket.userId, groupId });
      } else if (receiverId) {
        io.to(receiverId).emit("user_typing", { userId: socket.userId });
      }
    });

    socket.on("typing_stop", ({ receiverId, groupId }) => {
      if (groupId) {
        socket.to(`group_${groupId}`).emit("user_stopped_typing", { userId: socket.userId, groupId });
      } else if (receiverId) {
        io.to(receiverId).emit("user_stopped_typing", { userId: socket.userId });
      }
    });

    // Message seen (DMs only)
    socket.on("message_seen", async ({ senderId, conversationId }) => {
      try {
        await markMessagesAsSeen(socket.userId, senderId);
        io.to(senderId).emit("messages_seen_update", { seenBy: socket.userId, conversationId });
      } catch (error) {
        console.error("Error marking messages as seen:", error);
      }
    });

    // Disconnect
    socket.on("disconnect", async () => {
      console.log(`User disconnected: ${socket.userId}`);
      await updateOnlineStatus(socket.userId, null, false);
      socket.broadcast.emit("user_online_status", {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date(),
      });
    });
  });
};

export const getIO = () => ioInstance;

const updateOnlineStatus = async (userId, socketId, isOnline) => {
  try {
    await UserStatus.findOneAndUpdate(
      { userId },
      { socketId, isOnline, lastSeen: new Date() },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error("Error updating online status:", error);
  }
};
