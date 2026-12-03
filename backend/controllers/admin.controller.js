import Post from "../models/post.model.js";
import Comment from "../models/comment.model.js";
import { Report } from "../models/report.model.js";
import { User } from "../models/user.model.js";
import mongoose from "mongoose";

// USERS: LIST
export const getAllAdminUsers = async (_req, res) => {
  try {
    const users = await User.find({})
      .select("_id name email role isSuspended createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, users });
  } catch (error) {
    console.error("getAllAdminUsers error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// USERS: SUSPEND
export const suspendUser = async (req, res) => {
  try {
    const { id } = req.params;

    const targetUser = await User.findById(id).select("_id role isSuspended");
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (targetUser._id.toString() === req.userId.toString()) {
      return res
        .status(400)
        .json({ success: false, message: "You cannot suspend your own account" });
    }

    if (targetUser.role === "superadmin") {
      return res
        .status(403)
        .json({ success: false, message: "You cannot suspend another superadmin" });
    }

    if (targetUser.isSuspended) {
      return res
        .status(200)
        .json({ success: true, message: "User is already suspended" });
    }

    targetUser.isSuspended = true;
    await targetUser.save();

    return res
      .status(200)
      .json({ success: true, message: "User suspended successfully" });
  } catch (error) {
    console.error("suspendUser error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// USERS: UNSUSPEND
export const unsuspendUser = async (req, res) => {
  try {
    const { id } = req.params;

    const targetUser = await User.findById(id).select("_id role isSuspended");
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (targetUser.role === "superadmin") {
      return res
        .status(403)
        .json({
          success: false,
          message: "Cannot unsuspend a superadmin from this route",
        });
    }

    if (!targetUser.isSuspended) {
      return res.status(200).json({ success: true, message: "User is already active" });
    }

    targetUser.isSuspended = false;
    await targetUser.save();

    return res
      .status(200)
      .json({ success: true, message: "User unsuspended successfully" });
  } catch (error) {
    console.error("unsuspendUser error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// USERS: DELETE
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const targetUser = await User.findById(id).select("_id role");
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (targetUser._id.toString() === req.userId.toString()) {
      return res
        .status(400)
        .json({ success: false, message: "You cannot delete your own account" });
    }

    if (targetUser.role === "superadmin") {
      return res
        .status(403)
        .json({ success: false, message: "You cannot delete another superadmin" });
    }

    const targetPostIds = await Post.find({ author: id }).distinct("_id");

    await Comment.deleteMany({
      $or: [{ user: id }, { post: { $in: targetPostIds } }],
    });

    await Post.deleteMany({ author: id });

    await User.updateMany(
      {},
      {
        $pull: {
          bookmarks: { $in: targetPostIds },
          followers: targetUser._id,
          following: targetUser._id,
        },
      },
    );

    if (targetPostIds.length > 0) {
      await Report.updateMany({ post: { $in: targetPostIds } }, { status: "reviewed" });
    }

    await Report.deleteMany({ reportedBy: id });
    await User.findByIdAndDelete(id);

    return res.status(200).json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    console.error("deleteUser error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// POSTS: LIST
export const getAllPosts = async (_req, res) => {
  try {
    const posts = await Post.find({})
      .select("_id title type author createdAt commentsCount")
      .populate("author", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ success: true, posts });
  } catch (error) {
    console.error("getAllPosts error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// GET ALL REPORTS
export const getReports = async (req, res) => {
  try {
    const reports = await Report.find()
      .populate("post", "title type")
      .populate("reportedBy", "name email avatar")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, reports });
  } catch (error) {
    console.error("getReports error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// DELETE POST AND MARK REPORTS REVIEWED
export const adminDeletePost = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid post id" });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    // Delete post and its comments
    await Comment.deleteMany({ post: id });
    await Post.findByIdAndDelete(id);
    await User.updateMany({}, { $pull: { bookmarks: id } });

    // Mark related reports as reviewed
    await Report.updateMany({ post: id }, { status: "reviewed" });

    return res
      .status(200)
      .json({ success: true, message: "Post deleted and reports reviewed" });
  } catch (error) {
    console.error("adminDeletePost error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// DELETE COMMENT (AND ITS REPLIES)
export const adminDeleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(postId) ||
      !mongoose.Types.ObjectId.isValid(commentId)
    ) {
      return res.status(400).json({ success: false, message: "Invalid ids" });
    }

    const post = await Post.findById(postId).select("_id commentsCount");
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    const comment = await Comment.findOne({ _id: commentId, post: postId });
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found" });
    }

    const getRepliesIds = async (parentId) => {
      const replies = await Comment.find({ parentComment: parentId }).select("_id");
      let ids = replies.map((r) => r._id);
      for (let r of replies) {
        const subIds = await getRepliesIds(r._id);
        ids = ids.concat(subIds);
      }
      return ids;
    };

    const idsToDelete = [commentId, ...(await getRepliesIds(commentId))];

    await Comment.deleteMany({ _id: { $in: idsToDelete } });

    const remainingComments = await Comment.countDocuments({ post: postId });
    await Post.findByIdAndUpdate(postId, { commentsCount: remainingComments });

    return res
      .status(200)
      .json({
        success: true,
        message: "Comment deleted successfully",
        deletedIds: idsToDelete,
      });
  } catch (error) {
    console.error("adminDeleteComment error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// MARK REPORT REVIEWED
export const markReportReviewed = async (req, res) => {
  try {
    const { id } = req.params;

    const report = await Report.findByIdAndUpdate(
      id,
      { status: "reviewed" },
      { new: true },
    );

    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    return res
      .status(200)
      .json({ success: true, message: "Report marked as reviewed", report });
  } catch (error) {
    console.error("markReportReviewed error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
