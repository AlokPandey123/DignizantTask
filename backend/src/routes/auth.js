const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { generateToken } = require('../utils/token');
const { authenticate, adminOnly } = require('../middleware/auth');

const router = express.Router();

/**
 * POST /auth/register-org-admin
 * Register a new organization along with its first admin user.
 */
router.post(
  '/register-org-admin',
  [
    body('orgName').trim().isLength({ min: 2 }).withMessage('Organization name must be at least 2 characters'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { orgName, name, email, password } = req.body;

      // Create the organization
      const organization = await Organization.create({ name: orgName });

      // Check if email already exists within this org (shouldn't, since org is new)
      const existing = await User.findOne({ email, orgId: organization._id });
      if (existing) {
        await Organization.findByIdAndDelete(organization._id);
        return res.status(409).json({ error: 'User already exists in this organization' });
      }

      // Create admin user
      const user = await User.create({
        email,
        password,
        name,
        role: 'ADMIN',
        orgId: organization._id,
      });

      const token = generateToken(user);

      res.status(201).json({
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          orgId: user.orgId,
        },
        organization: {
          id: organization._id,
          name: organization.name,
        },
      });
    } catch (error) {
      console.error('Register org admin error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

/**
 * POST /auth/register-member
 * Register a new member in the admin's organization (admin-only, JWT-protected).
 * orgId is taken from the authenticated admin's JWT — not from the request body.
 */
router.post(
  '/register-member',
  authenticate,
  adminOnly,
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, email, password } = req.body;
      const orgId = req.user.orgId; // From JWT — strict tenant isolation

      // Check if user already exists in this org
      const existing = await User.findOne({ email, orgId });
      if (existing) {
        return res.status(409).json({ error: 'User already exists in this organization' });
      }

      const user = await User.create({
        email,
        password,
        name,
        role: 'MEMBER',
        orgId,
      });

      res.status(201).json({
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          orgId: user.orgId,
        },
      });
    } catch (error) {
      console.error('Register member error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

/**
 * POST /auth/login
 * Login with email + password + orgId.
 * orgId is needed because email uniqueness is per-org.
 */
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password } = req.body;

      // Find user across all orgs by email (simple approach)
      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = generateToken(user);

      res.json({
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          orgId: user.orgId,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
