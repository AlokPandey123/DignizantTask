const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Message = require('../models/Message');
const Group = require('../models/Group');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// All message routes require authentication
router.use(authenticate);

/**
 * GET /groups/:groupId/messages?limit=50&before=<messageId>
 * Fetch messages for a group (must be a member). Supports cursor-based pagination.
 */
router.get('/:groupId/messages', async (req, res) => {
  try {
    const { groupId } = req.params;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const before = req.query.before; // cursor: messageId

    // Verify user is member of this group & same org
    const group = await Group.findOne({
      _id: groupId,
      orgId: req.user.orgId,
      members: req.user.userId,
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found or access denied' });
    }

    // Build query
    const filter = { groupId, orgId: req.user.orgId };
    if (before) {
      filter._id = { $lt: before };
    }

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('senderId', 'name email');

    res.json(messages.reverse()); // Return in chronological order
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /groups/:groupId/messages
 * Send a message to a group (must be a member).
 */
router.post(
  '/:groupId/messages',
  [body('content').trim().isLength({ min: 1, max: 5000 }).withMessage('Message content is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { groupId } = req.params;
      const { content } = req.body;

      // Verify user is member of this group & same org
      const group = await Group.findOne({
        _id: groupId,
        orgId: req.user.orgId,
        members: req.user.userId,
      });

      if (!group) {
        return res.status(404).json({ error: 'Group not found or access denied' });
      }

      const message = await Message.create({
        content,
        groupId,
        senderId: req.user.userId,
        orgId: req.user.orgId,
      });

      // Populate sender info for the response
      await message.populate('senderId', 'name email');

      // Emit to socket room if io is available
      const io = req.app.get('io');
      if (io) {
        io.to(`group:${groupId}`).emit('receive_message', message);
      }

      res.status(201).json(message);
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
