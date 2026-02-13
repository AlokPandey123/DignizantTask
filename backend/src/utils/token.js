const jwt = require('jsonwebtoken');

/**
 * Generate a JWT token with userId, orgId, and role.
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      orgId: user.orgId,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

module.exports = { generateToken };
