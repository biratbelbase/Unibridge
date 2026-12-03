import { createGroup, getGroupDetails, addMemberToGroup } from "../services/groupService.js";
import { Message as ChatMessage } from "../models/Message.js";
import { Group } from "../models/Group.js";

export const createNewGroup = async (req, res) => {
  try {
    const { name, members } = req.body; // members array of userIds
    const adminId = req.userId;

    if (!name) {
      return res.status(400).json({ success: false, message: "Group name is required" });
    }

    const groupMembers = members ? (Array.isArray(members) ? members : [members]) : [];

    const group = await createGroup(name, adminId, groupMembers);

    return res.status(201).json({ success: true, group });
  } catch (error) {
    console.error("Error in createNewGroup", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const addMember = async (req, res) => {
  try {
    const { groupId, newMemberId } = req.body;
    const adminId = req.userId;

    if (!groupId || !newMemberId) {
       return res.status(400).json({ success: false, message: "GroupId and newMemberId are required" });
    }

    const group = await addMemberToGroup(groupId, adminId, newMemberId);

    return res.status(200).json({ success: true, group });
  } catch (error) {
    console.error("Error in addMember", error);
    if (error.message === "Group not found" || error.message === "Only the admin can add members" || error.message === "User is already a member") {
       return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getGroupData = async (req, res) => {
  try {
    const { id } = req.params;
    const { cursor, limit = 20 } = req.query;
    const userId = req.userId;

    const group = await getGroupDetails(id);

    if (!group) {
        return res.status(404).json({ success: false, message: "Group not found" });
    }

    // Check if user is a member
    const isMember = group.members.some(member => member._id.toString() === userId.toString());
    if (!isMember) {
        return res.status(403).json({ success: false, message: "Access denied" });
    }

    const query = { groupId: id };
    
    if (cursor) {
      query.createdAt = { $lt: new Date(cursor) };
    }

    const messages = await ChatMessage.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate("senderId", "name email avatar");

    return res.status(200).json({ 
      success: true, 
      group, 
      messages,
      nextCursor: messages.length ? messages[messages.length - 1].createdAt : null 
    });
  } catch (error) {
    console.error("Error in getGroupData", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const deleteGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const group = await Group.findById(id);

    if (!group) {
      return res.status(404).json({ success: false, message: "Group not found" });
    }

    // Only the admin can delete the group
    if (group.adminId.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Only the group admin can delete this group" });
    }

    // Delete all messages belonging to this group
    await ChatMessage.deleteMany({ groupId: id });

    // Delete the group itself
    await Group.findByIdAndDelete(id);

    return res.status(200).json({ success: true, message: "Group deleted successfully" });
  } catch (error) {
    console.error("Error in deleteGroup", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
