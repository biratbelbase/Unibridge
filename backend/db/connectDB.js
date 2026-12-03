import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    mongoose.set("bufferCommands", false);

    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing in .env file");
    }

    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000, // wait up to 15s to find a server
      socketTimeoutMS: 60000,          // allow 60s for slow operations
      connectTimeoutMS: 15000,         // time to establish initial connection
      maxPoolSize: 10,                 // maintain up to 10 socket connections
      minPoolSize: 2,                  // keep at least 2 connections warm
      maxIdleTimeMS: 30000,            // close idle connections after 30s
      heartbeatFrequencyMS: 10000,     // ping the server every 10s to keep alive
      retryWrites: true,               // automatically retry failed writes
      retryReads: true,                // automatically retry failed reads
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Log when connection drops so we know about it
    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected. Mongoose will auto-reconnect.");
    });
    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB reconnected successfully.");
    });
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection error:", err.message);
    });

  } catch (error) {
    console.error("Error connecting to MongoDB:", error.message);
    process.exit(1);
  }
};