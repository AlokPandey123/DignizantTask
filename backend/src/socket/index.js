const jwt = require('jsonwebtoken');
const Group = require('../models/Group');

/**
 * Initialize Socket.IO with JWT auth and room management.
 * Strict tenant isolation: users can only join rooms for groups
 * they are members of and that belong to their organization.
 */
const initializeSocket = (io) => {
  // JWT Authentication middleware for Socket.IO
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        userId: decoded.userId,
        orgId: decoded.orgId,
        role: decoded.role,
      };
      next();
    } catch (error) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.user.userId} (Org: ${socket.user.orgId})`);

    // Join the user's org room for potential org-wide broadcasts
    socket.join(`org:${socket.user.orgId}`);

    /**
     * join_group: User requests to join a group's socket room.
     * Validates membership and org matching before allowing.
     */
    socket.on('join_group', async (groupId, callback) => {
      try {
        // Verify the user is a member of this group AND it belongs to their org
        const group = await Group.findOne({
          _id: groupId,
          orgId: socket.user.orgId,
          members: socket.user.userId,
        });

        if (!group) {
          if (callback) callback({ error: 'Access denied or group not found' });
          return;
        }

        socket.join(`group:${groupId}`);
        console.log(`User ${socket.user.userId} joined group room: ${groupId}`);
        if (callback) callback({ success: true });
      } catch (error) {
        console.error('join_group error:', error);
        if (callback) callback({ error: 'Failed to join group' });
      }
    });

    /**
     * leave_group: User leaves a group's socket room.
     */
    socket.on('leave_group', (groupId) => {
      socket.leave(`group:${groupId}`);
      console.log(`User ${socket.user.userId} left group room: ${groupId}`);
    });

    /**
     * send_message: Real-time message sending via socket.
     * Validates membership, saves to DB, and broadcasts to group.
     */
    socket.on('send_message', async (data, callback) => {
      try {
        const { groupId, content } = data;

        if (!content || !content.trim()) {
          if (callback) callback({ error: 'Message content is required' });
          return;
        }

        // Verify membership & org
        const group = await Group.findOne({
          _id: groupId,
          orgId: socket.user.orgId,
          members: socket.user.userId,
        });

        if (!group) {
          if (callback) callback({ error: 'Access denied' });
          return;
        }

        // Save message to DB
        const Message = require('../models/Message');
        const message = await Message.create({
          content: content.trim(),
          groupId,
          senderId: socket.user.userId,
          orgId: socket.user.orgId,
        });

        await message.populate('senderId', 'name email');

        // Broadcast only within the group room
        io.to(`group:${groupId}`).emit('receive_message', message);

        if (callback) callback({ success: true, message });
      } catch (error) {
        console.error('send_message error:', error);
        if (callback) callback({ error: 'Failed to send message' });
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.user.userId}`);
    });
  });
};

module.exports = initializeSocket;
