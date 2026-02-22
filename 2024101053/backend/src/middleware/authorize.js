/**
 * Role-based access control middleware
 * 
 * Usage:
 *   router.post('/admin/users', protect, authorize('admin'), createUser);
 *   router.get('/organizer/dashboard', protect, authorize('organizer'), getDashboard);
 */

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}`,
        userRole: req.user.role
      });
    }

    next();
  };
};

module.exports = authorize;
