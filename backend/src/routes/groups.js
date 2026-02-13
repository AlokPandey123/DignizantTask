const express = require('express');
const { body, param, validationResult } = require('express-validator');
const Group = require('../models/Group');
const User = require('../models/User');
const { authenticate, adminOnly } = require('../middleware/auth');

const router = express.Router();

// All group routes require authentication
router.use(authenticate);

/**
 * POST /groups
 * Create a new group (Admin only). Auto-adds the creator as member.
 */
router.post(
  '/',
  adminOnly,
  [body('name').trim().isLength({ min: 1 }).withMessage('Group name is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name } = req.body;

      const group = await Group.create({
        name,
        orgId: req.user.orgId,
        members: [req.user.userId],
        createdBy: req.user.userId,
      });

      res.status(201).json(group);
    } catch (error) {
      console.error('Create group error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

/**
 * GET /groups/users/org
 * List all users in the current user's organization.
 * NOTE: Must be defined before /:groupId routes to avoid route conflicts.
 */
router.get('/users/org', async (req, res) => {
  try {
    const users = await User.find({ orgId: req.user.orgId }).select('name email role');
    res.json(users);
  } catch (error) {
    console.error('Get org users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /groups
 * List all groups the current user is a member of (scoped to their org).
 */
router.get('/', async (req, res) => {
  try {
    const groups = await Group.find({
      orgId: req.user.orgId,
      members: req.user.userId,
    }).sort({ createdAt: -1 });

    res.json(groups);
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /groups/:groupId/members
 * Add a member to a group (Admin only).
 * The user being added must belong to the same org.
 */
router.post(
  '/:groupId/members',
  adminOnly,
  [body('userId').notEmpty().withMessage('User ID is required')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { groupId } = req.params;
      const { userId } = req.body;

      // Find the group, ensure it belongs to admin's org
      const group = await Group.findOne({ _id: groupId, orgId: req.user.orgId });
      if (!group) {
        return res.status(404).json({ error: 'Group not found' });
      }

      // Ensure the target user belongs to the same org
      const targetUser = await User.findOne({ _id: userId, orgId: req.user.orgId });
      if (!targetUser) {
        return res.status(404).json({ error: 'User not found in this organization' });
      }

      // Check if already a member
      if (group.members.includes(userId)) {
        return res.status(409).json({ error: 'User is already a member of this group' });
      }

      group.members.push(userId);
      await group.save();

      res.json(group);
    } catch (error) {
      console.error('Add member error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

/**
 * GET /groups/:groupId/members
 * List all members of a group (must be a member).
 */
router.get('/:groupId/members', async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findOne({
      _id: groupId,
      orgId: req.user.orgId,
      members: req.user.userId,
    }).populate('members', 'name email role');

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    res.json(group.members);
  } catch (error) {
    console.error('Get members error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /groups/:groupId
 * Get a single group by id (must be a member).
 */
router.get('/:groupId', async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findOne({
      _id: groupId,
      orgId: req.user.orgId,
      members: req.user.userId,
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    res.json(group);
  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
