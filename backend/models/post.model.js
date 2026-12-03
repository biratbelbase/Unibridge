import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true, // helps with author-based queries
    },

    type: {
      type: String,
      enum: ["post", "blog"],
      required: true,
      index: true, // helps filtering posts vs blogs
    },

    title: {
      type: String,
      required: true,
      trim: true,
      index: true, // enables fast title search
    },

    content: {
      type: String,
      required: true,
    },

    tags: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tag",
        index: true,
      },
    ],

    likedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    likesCount: {
      type: Number,
      default: 0,
    },

    commentsCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true, // createdAt + updatedAt
  },
);

postSchema.index({
  title: "text",
  content: "text",
});

export default mongoose.model("Post", postSchema);
