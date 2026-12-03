import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";

import { connectDB } from "./db/connectDB.js";

import authRoutes from "./routes/auth.route.js";
import postRoutes from "./routes/post.routes.js";
import chatRoutes from "./chat/routes/chat.routes.js";
import userRoutes from "./routes/user.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import adminRoutes from "./routes/admin.routes.js";

import http from "http";
import { setupSocket } from "./chat/sockets/chat.socket.js";
import { UserStatus } from "./chat/models/UserStatus.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1);
const server = http.createServer(app);

// Setup Socket.IO
setupSocket(server);
const PORT = process.env.PORT || 5000;
const __dirname = path.resolve();

const allowedOrigins = [
  "http://localhost:3000",
  process.env.FRONTEND_URL,
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json()); // allows us to parse incoming requests:req.body
app.use(cookieParser()); // allows us to parse incoming cookies

app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/ping", (req, res) => {
  res.status(200).json({ message: "pong" });
});

// if (process.env.NODE_ENV === "production") {
//   app.use(express.static(path.join(__dirname, "/frontend/dist")));

//   app.get("*", (req, res) => {
//     res.sendFile(path.resolve(__dirname, "frontend", "dist", "index.html"));
//   });
// }

const startServer = async () => {
  await connectDB();
  
  server.listen(PORT, async () => {
    console.log("Server is running on port: ", PORT);
    
    try {
      await UserStatus.updateMany({}, { $set: { isOnline: false } });
      console.log("Reset user online statuses to offline.");
    } catch (error) {
      console.error("Failed to reset online status:", error);
    }
  });
};

startServer();
