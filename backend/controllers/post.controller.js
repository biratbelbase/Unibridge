import Post from "../models/post.model.js";
import Tag from "../models/tag.model.js";
import Comment from "../models/comment.model.js";
import { Report } from "../models/report.model.js";
import cloudinary from "../utils/cloudinary.js";
import { sanitizeQuillHtml } from "../utils/sanitizeHtml.js";
import { User } from "../models/user.model.js";
import mongoose from "mongoose";
import { createNotification } from "../services/notification.service.js";

const POST_MAX_CHARS = 30000;
const BLOG_MAX_CHARS = 150000;
const POST_MAX_LINES = 400;

const POST_TITLE_MIN = 5;
const POST_TITLE_MAX = 120;

const BLOG_TITLE_MIN = 10;
const BLOG_TITLE_MAX = 200;

const TAG_MIN = 2;
const TAG_MAX = 30;
const TAG_LIMIT = 10;

const normalizeTag = (t = "") =>
  t.trim().replace(/^#/, "").replace(/\s+/g, " ").toLowerCase();

//   IMAGE UPLOAD (QUILL INLINE)

export const uploadPostImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No image provided",
      });
    }

    // buffer → base64 data URI
    const b64 = Buffer.from(req.file.buffer).toString("base64");
    const dataURI = `data:${req.file.mimetype};base64,${b64}`;

    const result = await cloudinary.uploader.upload(dataURI, {
      folder: "unibridge/posts",
      resource_type: "image",
    });

    return res.status(200).json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id, // optional (for later deletion)
    });
  } catch (error) {
    console.error("uploadPostImage error:", error);
    return res.status(500).json({
      success: false,
      message: "Image upload failed",
    });
  }
};

// CREATE POST / BLOG (SANITIZED)

export const createPost = async (req, res) => {
  try {
    const { type, title, content, tags } = req.body;

    // Basic validation
    if (!type || !title || !content) {
      return res.status(400).json({
        success: false,
        message: "Type, title and content are required",
      });
    }

    if (type !== "post" && type !== "blog") {
      return res.status(400).json({
        success: false,
        message: "Invalid post type",
      });
    }

    const cleanTitle = String(title).trim();

    // SANITIZE BLOG HTML
    let cleanContent = String(content);
    if (type === "blog") {
      cleanContent = sanitizeQuillHtml(cleanContent);
    }

    // Title validation by type
    if (type === "post") {
      if (cleanTitle.length < POST_TITLE_MIN || cleanTitle.length > POST_TITLE_MAX) {
        return res.status(400).json({
          success: false,
          message: `Post title must be ${POST_TITLE_MIN}-${POST_TITLE_MAX} characters`,
        });
      }
    } else {
      if (cleanTitle.length < BLOG_TITLE_MIN || cleanTitle.length > BLOG_TITLE_MAX) {
        return res.status(400).json({
          success: false,
          message: `Blog title must be ${BLOG_TITLE_MIN}-${BLOG_TITLE_MAX} characters`,
        });
      }
    }

    // content size check
    const maxChars = type === "post" ? POST_MAX_CHARS : BLOG_MAX_CHARS;
    if (cleanContent.length > maxChars) {
      return res.status(400).json({
        success: false,
        message:
          type === "post"
            ? `Post is too long. Max ${POST_MAX_CHARS} characters allowed.`
            : `Blog is too long. Max ${BLOG_MAX_CHARS} characters allowed.`,
      });
    }
    // Line limit (posts only)

    if (type === "post") {
      const lines = cleanContent.split(/\r\n|\r|\n/).length;
      if (lines > POST_MAX_LINES) {
        return res.status(400).json({
          success: false,
          message: `Post is too long. Max ${POST_MAX_LINES} lines allowed.`,
        });
      }
    }

    let tagIds = [];

    if (Array.isArray(tags) && tags.length > 0) {
      const normalized = tags.map((t) => normalizeTag(String(t))).filter(Boolean);
      const deduped = [...new Set(normalized)];

      if (deduped.length > TAG_LIMIT) {
        return res.status(400).json({
          success: false,
          message: `You can select up to ${TAG_LIMIT} tags`,
        });
      }

      for (const t of deduped) {
        if (t.length < TAG_MIN || t.length > TAG_MAX) {
          return res.status(400).json({
            success: false,
            message: `Each tag must be ${TAG_MIN}-${TAG_MAX} characters`,
          });
        }
      }

      // bulk upsert tags
      const ops = deduped.map((name) => ({
        updateOne: {
          filter: { name },
          update: { $setOnInsert: { name } },
          upsert: true,
        },
      }));

      await Tag.bulkWrite(ops, { ordered: false });

      const found = await Tag.find({ name: { $in: deduped } })
        .select("_id")
        .lean();

      tagIds = found.map((t) => t._id);
    }

    const post = await Post.create({
      author: req.userId,
      type,
      title: cleanTitle,
      content: cleanContent,
      tags: tagIds,
    });

    return res.status(201).json({
      success: true,
      message:
        type === "post" ? "Post created successfully" : "Blog created successfully",
      post,
    });
  } catch (error) {
    console.error("createPost error:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Server error",
    });
  }
};

// GET FEED (HOME + INFINITE LOAD)

export const getFeed = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit || "10", 10)));

    const type = req.query.type; // "post" | "blog"
    const q = req.query.q; // optional search
    const tagQuery = req.query.tag; // optional tag filter

    const filter = {};
    if (type === "post" || type === "blog") filter.type = type;

    if (q && String(q).trim()) {
      filter.$text = { $search: String(q).trim() };
    }

    if (tagQuery && String(tagQuery).trim()) {
      const tag = await Tag.findOne({ name: { $regex: new RegExp(`^${String(tagQuery).trim()}$`, "i") } });
      if (tag) {
        filter.tags = tag._id;
      } else {
        // Tag doesn't exist, so force query to return empty
        filter.tags = null;
      }
    }

    const posts = await Post.find(filter, q ? { score: { $meta: "textScore" } } : {})
      .sort(q ? { score: { $meta: "textScore" }, createdAt: -1 } : { createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("tags", "name")
      .populate("author", "name avatar")
      .lean();

    const total = await Post.countDocuments(filter);

    return res.status(200).json({
      success: true,
      page,
      limit,
      total,
      posts,
      hasMore: page * limit < total,
    });
  } catch (error) {
    console.error("getFeed error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// GET SINGLE POST / BLOG

export const getPostById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid id" });
    }

    const post = await Post.findById(id)
      .populate("tags", "name")
      .populate("author", "name avatar")
      .lean();

    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    return res.status(200).json({ success: true, post });
  } catch (error) {
    console.error("getPostById error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// TOGGLE UPVOTE ON POST
export const toggleUpvote = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    const isLiked = post.likedBy.some(id => id.toString() === userId.toString());

    if (isLiked) {
      post.likedBy.pull(userId);
      post.likesCount = Math.max(0, post.likesCount - 1);
    } else {
      post.likedBy.push(userId);
      post.likesCount += 1;
      
      if (post.author.toString() !== userId.toString()) {
        await createNotification({
          receiver: post.author,
          sender: userId,
          type: "like",
          resourceId: post._id,
          resourceType: "post",
          text: "liked your post",
          link: `/post/${post._id}`
        });
      }
    }

    await post.save();
    return res.status(200).json({ success: true, likesCount: post.likesCount, isLiked: !isLiked });
  } catch (error) {
    console.error("toggleUpvote error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ADD COMMENT (TOP LEVEL OR REPLY)
export const addComment = async (req, res) => {

  try {
    console.log("i am here at post.controller/addComment")
    const { id } = req.params;
    const { content, parentCommentId } = req.body;
    const userId = req.userId;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: "Content is required" });
    }

    const trimmedContent = content.trim();

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    let parentCommentObj = null;

    if (parentCommentId) {
      if (!mongoose.Types.ObjectId.isValid(parentCommentId)) {
        return res.status(400).json({ success: false, message: "Invalid parent comment ID" });
      }

      parentCommentObj = await Comment.findById(parentCommentId);

      if (!parentCommentObj) {
        return res.status(404).json({ success: false, message: "Parent comment not found" });
      }

      if (parentCommentObj.post.toString() !== id) {
        return res.status(400).json({ success: false, message: "Parent comment belongs to different post" });
      }

      if (parentCommentObj.parentComment) {
        const grandParent = await Comment.findById(parentCommentObj.parentComment);
        if (grandParent && grandParent.parentComment) {
          return res.status(400).json({ success: false, message: "Max two levels of replies allowed" });
        }
      }
    }

    const newComment = await Comment.create({
      content: trimmedContent,
      user: userId,
      post: id,
      parentComment: parentCommentId || null
    });

    await Post.findByIdAndUpdate(id, { $inc: { commentsCount: 1 } });

    if (post.author.toString() !== userId.toString()) {
      await createNotification({
        receiver: post.author,
        sender: userId,
        type: "comment",
        resourceId: post._id,
        resourceType: "post",
        text: "commented on your post",
        link: `/post/${post._id}`
      });
    }

    await newComment.populate("user", "name avatar role");

    const rawComment = newComment.toObject();
    rawComment.replies = [];

    return res.status(201).json({ success: true, comment: rawComment });

  } catch (error) {
    console.error("addComment error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// GET POST COMMENTS (TREE RESOLUTION)
export const getComments = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid post ID" });
    }

    const comments = await Comment.find({ post: id })
      .populate("user", "name avatar role")
      .sort({ createdAt: -1 })
      .lean();

    const map = {};
    const roots = [];

    comments.forEach(c => {
      map[c._id.toString()] = { ...c, replies: [] };
    });

    comments.forEach(c => {
      if (c.parentComment) {
        const parentId = c.parentComment.toString();

        if (map[parentId]) {
          map[parentId].replies.push(map[c._id.toString()]);
        }
      } else {
        roots.push(map[c._id.toString()]);
      }
    });

    return res.status(200).json({ success: true, comments: roots });

  } catch (error) {
    console.error("getComments error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// TOGGLE BOOKMARK ON POST
export const toggleBookmark = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isBookmarked = user.bookmarks.some(b => b.toString() === id.toString());

    if (isBookmarked) {
      user.bookmarks.pull(id);
    } else {
      user.bookmarks.push(id);
    }

    await user.save();
    return res.status(200).json({ success: true, isBookmarked: !isBookmarked });
  } catch (error) {
    console.error("toggleBookmark error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// UPDATE POST / BLOG
export const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, tags } = req.body;
    const userId = req.userId;

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    if (post.author.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to edit this post" });
    }

    let cleanTitle = title ? String(title).trim() : post.title;
    let cleanContent = content ? String(content) : post.content;

    if (title) {
      if (post.type === "post") {
        if (cleanTitle.length < POST_TITLE_MIN || cleanTitle.length > POST_TITLE_MAX) {
          return res.status(400).json({ success: false, message: `Post title must be ${POST_TITLE_MIN}-${POST_TITLE_MAX} characters` });
        }
      } else {
        if (cleanTitle.length < BLOG_TITLE_MIN || cleanTitle.length > BLOG_TITLE_MAX) {
          return res.status(400).json({ success: false, message: `Blog title must be ${BLOG_TITLE_MIN}-${BLOG_TITLE_MAX} characters` });
        }
      }
    }

    if (content) {
      if (post.type === "blog") {
        cleanContent = sanitizeQuillHtml(cleanContent);
      }
      const maxChars = post.type === "post" ? POST_MAX_CHARS : BLOG_MAX_CHARS;
      if (cleanContent.length > maxChars) {
        return res.status(400).json({ success: false, message: `Content is too long. Max ${maxChars} characters allowed.` });
      }

      if (post.type === "post") {
        const lines = cleanContent.split(/\r\n|\r|\n/).length;
        if (lines > POST_MAX_LINES) {
          return res.status(400).json({ success: false, message: `Post is too long. Max ${POST_MAX_LINES} lines allowed.` });
        }
      }
    }

    let tagIds = post.tags;

    if (tags !== undefined) {
      if (Array.isArray(tags) && tags.length > 0) {
        const normalized = tags.map((t) => normalizeTag(String(t))).filter(Boolean);
        const deduped = [...new Set(normalized)];

        if (deduped.length > TAG_LIMIT) {
          return res.status(400).json({ success: false, message: `You can select up to ${TAG_LIMIT} tags` });
        }

        for (const t of deduped) {
          if (t.length < TAG_MIN || t.length > TAG_MAX) {
            return res.status(400).json({ success: false, message: `Each tag must be ${TAG_MIN}-${TAG_MAX} characters` });
          }
        }

        const ops = deduped.map((name) => ({
          updateOne: {
            filter: { name },
            update: { $setOnInsert: { name } },
            upsert: true,
          },
        }));

        await Tag.bulkWrite(ops, { ordered: false });

        const found = await Tag.find({ name: { $in: deduped } }).select("_id").lean();
        tagIds = found.map((t) => t._id);
      } else {
        tagIds = [];
      }
    }

    post.title = cleanTitle;
    post.content = cleanContent;
    post.tags = tagIds;
    
    await post.save();

    return res.status(200).json({ success: true, message: "Post updated successfully", post });
  } catch (error) {
    console.error("updatePost error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// DELETE POST / BLOG
export const deletePost = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    if (post.author.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this post" });
    }

    await Comment.deleteMany({ post: id });
    await Post.findByIdAndDelete(id);

    return res.status(200).json({ success: true, message: "Post deleted successfully" });
  } catch (error) {
    console.error("deletePost error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// UPDATE COMMENT
export const updateComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;
    const { content } = req.body;
    const userId = req.userId;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: "Content is required" });
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found" });
    }

    if (comment.post.toString() !== id) {
      return res.status(400).json({ success: false, message: "Comment belongs to a different post" });
    }

    if (comment.user.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to edit this comment" });
    }

    comment.content = content.trim();
    await comment.save();

    return res.status(200).json({ success: true, message: "Comment updated successfully", comment });
  } catch (error) {
    console.error("updateComment error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// DELETE COMMENT
export const deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;
    const userId = req.userId;

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found" });
    }

    if (comment.post.toString() !== id) {
      return res.status(400).json({ success: false, message: "Comment belongs to a different post" });
    }

    if (comment.user.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this comment" });
    }

    const getRepliesIds = async (parentId) => {
      const replies = await Comment.find({ parentComment: parentId }).select("_id");
      let ids = replies.map(r => r._id);
      for (let r of replies) {
        const subIds = await getRepliesIds(r._id);
        ids = ids.concat(subIds);
      }
      return ids;
    };

    const idsToDelete = [commentId, ...(await getRepliesIds(commentId))];

    await Comment.deleteMany({ _id: { $in: idsToDelete } });

    await Post.findByIdAndUpdate(id, { $inc: { commentsCount: -idsToDelete.length } });

    return res.status(200).json({ success: true, message: "Comment deleted successfully", deletedIds: idsToDelete });
  } catch (error) {
    console.error("deleteComment error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// REPORT POST / BLOG
export const reportPost = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, details } = req.body;
    const userId = req.userId;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: "Reason is required" });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid post ID" });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    // Check if user already reported this post and it's still pending
    const existingReport = await Report.findOne({
      post: id,
      reportedBy: userId,
      status: "pending",
    });

    if (existingReport) {
      return res.status(400).json({
        success: false,
        message: "You have already reported this post and it is pending review.",
      });
    }

    const report = await Report.create({
      post: id,
      reportedBy: userId,
      reason: reason.trim(),
      details: details ? details.trim() : "",
    });

    return res.status(201).json({
      success: true,
      message: "Report submitted successfully",
      report,
    });
  } catch (error) {
    console.error("reportPost error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
