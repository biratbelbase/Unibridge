import { User } from "../models/user.model.js";
import Post from "../models/post.model.js";
import { createNotification } from "../services/notification.service.js";
import { getIO } from "../chat/sockets/chat.socket.js";
import cloudinary from "../utils/cloudinary.js";

export const getAllUsers = async (req, res) => {
  try {
    const keyword = req.query.search
      ? {
          $or: [
            { name: { $regex: req.query.search, $options: "i" } },
            { email: { $regex: req.query.search, $options: "i" } },
          ],
        }
      : {};

    // Exclude current user and superadmins from all user listings
    let users = await User.find(keyword)
      .find({ _id: { $ne: req.userId }, role: { $ne: "superadmin" }, isVerified: true })
      .select("-password")
      .lean();
    
    // Check if following
    const currentUser = await User.findById(req.userId).lean();
    if (currentUser && currentUser.following) {
       const followingStrings = currentUser.following.map(id => id.toString());
       users = users.map(u => ({ ...u, isFollowing: followingStrings.includes(u._id.toString()) }));
    }

    res.status(200).json({ success: true, users });
  } catch (error) {
    console.log("Error in getAllUsers ", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getUserProfile = async (req, res) => {
  try {
    const { id } = req.params;
    let userId = id;

    if (id === "me") {
       userId = req.userId;
    }

    const user = await User.findById(userId).select("-password").lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Superadmin is invisible to regular users
    if (user.role === "superadmin" && req.userRole !== "superadmin") {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Unverified users are invisible
    if (!user.isVerified) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const totalPosts = await Post.countDocuments({ author: userId });
    
    // Assign to userObj directly since we used .lean()
    const userObj = user;
    userObj.totalPosts = totalPosts;
    userObj.bookmarksCount = user.bookmarks ? user.bookmarks.length : 0;
    userObj.followersCount = user.followers ? user.followers.length : 0;
    userObj.followingCount = user.following ? user.following.length : 0;
    
    // Determine isFollowing correctly. If userObj is NOT current user, check if currentUser's ID is in their followers array
    const isFollowing = req.userId && user.followers ? user.followers.some(f => f.toString() === req.userId.toString()) : false;
    userObj.isFollowing = isFollowing;

    return res.status(200).json({ success: true, user: userObj });
  } catch (error) {
    console.error("getUserProfile error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getUserPosts = async (req, res) => {
  try {
    const { id } = req.params;
    let userId = id === "me" ? req.userId : id;

    const posts = await Post.find({ author: userId })
      .sort({ createdAt: -1 })
      .populate("tags", "name")
      .populate("author", "name avatar role")
      .lean();

    return res.status(200).json({ success: true, posts });
  } catch (error) {
    console.error("getUserPosts error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getUserBookmarks = async (req, res) => {
  try {
    const { id } = req.params;
    let userId = id === "me" ? req.userId : id;

    const user = await User.findById(userId).populate({
      path: "bookmarks",
      options: { sort: { createdAt: -1 } },
      populate: [
        { path: "author", select: "name avatar role" },
        { path: "tags", select: "name" }
      ]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({ success: true, bookmarks: user.bookmarks || [] });
  } catch (error) {
    console.error("getUserBookmarks error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { bio } = req.body;
    const userId = req.userId;

    let user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (bio !== undefined) {
      user.bio = bio;
    }

    if (req.file) {
      const b64 = Buffer.from(req.file.buffer).toString("base64");
      const dataURI = `data:${req.file.mimetype};base64,${b64}`;

      const result = await cloudinary.uploader.upload(dataURI, {
        folder: "unibridge/users",
        resource_type: "image",
      });

      user.avatar = result.secure_url;
    }

    await user.save();

    const userObj = user.toObject();
    delete userObj.password;

    return res.status(200).json({ success: true, user: userObj });
  } catch (error) {
    console.error("updateProfile error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const toggleFollow = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.userId;

    if (id === currentUserId.toString()) {
      return res.status(400).json({ success: false, message: "You cannot follow yourself" });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "Target user not found" });
    }

    // Superadmin cannot be followed
    if (targetUser.role === "superadmin") {
      return res.status(403).json({ success: false, message: "Action not allowed" });
    }

    if (!targetUser.isVerified) {
      return res.status(404).json({ success: false, message: "Target user not found" });
    }

    const currentUser = await User.findById(currentUserId);
    const isFollowing = currentUser.following.includes(id);

    if (isFollowing) {
      // Unfollow - use $pull to atomically remove
      await User.findByIdAndUpdate(currentUserId, { $pull: { following: id } });
      await User.findByIdAndUpdate(id, { $pull: { followers: currentUserId } });

      const freshTarget = await User.findById(id);
      const freshCurrent = await User.findById(currentUserId);

      const io = getIO();
      if (io) {
        const payload = {
          targetId: id.toString(),
          targetFollowersCount: freshTarget.followers.length,
          sourceId: currentUserId.toString(),
          sourceFollowingCount: freshCurrent.following.length,
        };
        io.to(id.toString()).emit("user_follow_change", payload);
        io.to(currentUserId.toString()).emit("user_follow_change", payload);
      }

      return res.status(200).json({
        success: true,
        message: "Unfollowed successfully",
        isFollowing: false,
        targetFollowersCount: freshTarget.followers.length,
        currentUserFollowingCount: freshCurrent.following.length,
      });
    } else {
      // Follow - use $addToSet to natively prevent duplications
      await User.findByIdAndUpdate(currentUserId, { $addToSet: { following: id } });
      await User.findByIdAndUpdate(id, { $addToSet: { followers: currentUserId } });

      await createNotification({
        receiver: id,
        sender: currentUserId,
        type: "follow",
        resourceId: currentUserId,
        resourceType: "user",
        text: "started following you",
        link: `/profile/${currentUserId}`,
      });

      const freshTarget = await User.findById(id);
      const freshCurrent = await User.findById(currentUserId);

      const io = getIO();
      if (io) {
        const payload = {
          targetId: id.toString(),
          targetFollowersCount: freshTarget.followers.length,
          sourceId: currentUserId.toString(),
          sourceFollowingCount: freshCurrent.following.length,
        };
        io.to(id.toString()).emit("user_follow_change", payload);
        io.to(currentUserId.toString()).emit("user_follow_change", payload);
      }

      return res.status(200).json({
        success: true,
        message: "Followed successfully",
        isFollowing: true,
        targetFollowersCount: freshTarget.followers.length,
        currentUserFollowingCount: freshCurrent.following.length,
      });
    }
  } catch (error) {
    console.error("toggleFollow error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getFollowers = async (req, res) => {
  try {
    let { id } = req.params;
    if (id === "me") id = req.userId;

    const user = await User.findById(id).populate("followers", "_id name avatar role").lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const currentUser = await User.findById(req.userId).lean();
    if (currentUser && currentUser.following) {
      const followingStrings = currentUser.following.map(fid => fid.toString());
      user.followers.forEach(f => {
        f.isFollowing = followingStrings.includes(f._id.toString());
      });
    }

    return res.status(200).json({ success: true, followers: user.followers || [] });
  } catch (error) {
    console.error("getFollowers error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getFollowing = async (req, res) => {
  try {
    let { id } = req.params;
    if (id === "me") id = req.userId;

    const user = await User.findById(id).populate("following", "_id name avatar role").lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const currentUser = await User.findById(req.userId).lean();
    if (currentUser && currentUser.following) {
      const followingStrings = currentUser.following.map(fid => fid.toString());
      user.following.forEach(f => {
        f.isFollowing = followingStrings.includes(f._id.toString());
      });
    }

    return res.status(200).json({ success: true, following: user.following || [] });
  } catch (error) {
    console.error("getFollowing error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
