import Notification from "../models/notification.model.js";

export const getNotifications = async (req, res) => {
  try {
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

    const notifications = await Notification.find({ 
      receiver: req.userId,
      $or: [
        { isRead: false },
        { isRead: true, updatedAt: { $gte: twoMinutesAgo } }
      ]
    })
      .populate("sender", "name avatar")
      .sort({ createdAt: -1 })
      .limit(50);
    
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    console.error("getNotifications error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// Mark one notification as read
export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndUpdate(
      { _id: id, receiver: req.userId },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    return res.status(200).json({ success: true, notification });
  } catch (error) {
    console.error("markAsRead error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// Mark all as read
export const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { receiver: req.userId, isRead: false },
      { $set: { isRead: true } }
    );
    return res.status(200).json({ success: true, message: "All marked as read" });
  } catch (error) {
    console.error("markAllAsRead error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
