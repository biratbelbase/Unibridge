export const getConversationId = (userId1, userId2) => {
  // Sort user IDs to ensure the conversation ID logic is consistent regardless of who initiated
  return [userId1.toString(), userId2.toString()].sort().join("_");
};
