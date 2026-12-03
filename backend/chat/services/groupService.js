import { Group } from "../models/Group.js";


export const createGroup = async (name, adminId, members = []) => {
  // Ensure admin is in members
  if (!members.includes(adminId.toString())) {
    members.push(adminId.toString());
  }

  const newGroup = new Group({
    name,
    adminId,
    members,
  });

  return await newGroup.save();
};


export const getGroupDetails = async (groupId) => {
  return await Group.findById(groupId).populate("members", "name email avatar");
};

export const addMemberToGroup = async (groupId, adminId, newMemberId) => {
  const group = await Group.findById(groupId);
  if (!group) {
    throw new Error("Group not found");
  }

  if (group.adminId.toString() !== adminId.toString()) {
    throw new Error("Only the admin can add members");
  }

  if (group.members.includes(newMemberId)) {
    throw new Error("User is already a member");
  }

  group.members.push(newMemberId);
  return await group.save();
};
