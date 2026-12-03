# Frontend Integration Guide for Real-Time Chat

This guide explains how to connect your React/Vue frontend to the new WhatsApp-like chat module backend.

## 1. Socket Connection Setup

First, install the socket.io client:
```bash
npm install socket.io-client
```

Connect to the Socket server, passing the `userId` in the auth payload. This represents the ID of the logged-in user.

```javascript
import { io } from "socket.io-client";

// Initialize socket connection (Do this after successful login)
const URL = "http://localhost:5000"; // adjust to your actual backend URL

const socket = io(URL, {
  auth: {
    userId: "LOGGED_IN_USER_ID", // Pass actual logged-in user's ID
  },
  withCredentials: true,
});

socket.on("connect", () => {
    console.log("Connected to Chat Server!", socket.id);
});

socket.on("connect_error", (err) => {
    console.error("Connection failed:", err.message);
});
```

## 2. Event Listeners (React Example)

You should listen for events to update your UI.

```javascript
import { useEffect, useState } from "react";

function ChatApp() {
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  useEffect(() => {
    // Listen for new incoming messages
    socket.on("receive_message", (message) => {
      setMessages((prev) => [...prev, message]);
    });

    // Listen for new messages if the user hasn't explicitly joined the room
    socket.on("new_message_notification", (message) => {
      // You can show a notification or update unread counts here
      console.log("New message notification!", message);
    });

    // Listen for typing indicators
    socket.on("user_typing", ({ userId }) => {
      // Show "User is typing..."
      setIsTyping(true);
    });

    socket.on("user_stopped_typing", () => {
      setIsTyping(false);
    });

    // Listen to online presence
    socket.on("user_online_status", ({ userId, isOnline, lastSeen }) => {
      setOnlineUsers(prev => {
        const newSet = new Set(prev);
        if (isOnline) newSet.add(userId);
        else newSet.delete(userId);
        return newSet;
      });
    });

    return () => {
      socket.off("receive_message");
      socket.off("new_message_notification");
      socket.off("user_typing");
      socket.off("user_stopped_typing");
      socket.off("user_online_status");
    };
  }, []);

  // ...
}
```

## 3. Joining Rooms

When a user opens a DM or a Group, join the respective room:

```javascript
// Open DM conversation
socket.emit("join_conversation", "CONVERSATION_ID");

// Open Group
socket.emit("join_group", "GROUP_ID");
```

## 4. Message Sending Example

Messages can be text, image, or files.

```javascript
const sendMessage = (receiverId, content) => {
  const messageData = {
    receiverId, // use groupId if it's a group
    content,
    messageType: "text" // or "image", "file"
  };

  socket.emit("send_message", messageData);

  // Optimistic UI Update Option: Add to local state instantly
  // setMessages(prev => [...prev, { ...messageData, status: "sent", senderId: currentUserId }]);
};
```

## 5. Typing Indicator Handling

Trigger typing indicators when user types in the input box.

```javascript
const handleKeyDown = () => {
  socket.emit("typing_start", { conversationId: "CONVERSATION_ID" });

  // Clear previous timeout and set a new one to stop typing
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit("typing_stop", { conversationId: "CONVERSATION_ID" });
  }, 2000);
};
```

## 6. UI Update Strategy (Real-Time Rendering)

- **Message Thread:** Maintain an array of messages `messages[]`. Update it immediately (optimistic update) when sending, and append to it when `receive_message` triggers.
- **Seen Status:** When the user opens the chat, emit `message_seen`:
  ```javascript
  socket.emit("message_seen", { senderId: "OTHER_USER_ID", conversationId: "CONV_ID" });
  ```
  Listen for `"messages_seen_update"` to turn message tick marks blue (like WhatsApp).
- **Online Presence:** Maintain a `Map` or hash table in your Redux/Context state mapping `userId` -> `{ isOnline, lastSeen }`. Update it on `user_online_status` events.
