import React from 'react';
import { Navigate } from 'react-router-dom';

/**
 * ProtectedRoute Component - 4.2: Role-based access control
 * All frontend pages except login and signup must be protected.
 * 
 * Usage:
 *   <ProtectedRoute><Dashboard /></ProtectedRoute>
 *   <ProtectedRoute requiredRole="admin"><AdminPanel /></ProtectedRoute>
 *   <ProtectedRoute requiredRole={['admin', 'organizer']}><ManagePanel /></ProtectedRoute>
 */
const ProtectedRoute = ({ children, requiredRole = null }) => {
  const token = localStorage.getItem('token');
  const userRole = localStorage.getItem('role');

  // Not authenticated - redirect to login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Role-based access control
  if (requiredRole) {
    const allowedRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!allowedRoles.includes(userRole)) {
      return (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          fontSize: '1.2rem',
          flexDirection: 'column',
          gap: '20px'
        }}>
          <h1>🚫 Access Denied</h1>
          <p>You don't have permission to access this page.</p>
          <p>Required role: {allowedRoles.join(' or ')}</p>
          <p>Your role: {userRole}</p>
          <a href="/dashboard" style={{
            color: 'white',
            textDecoration: 'underline',
            marginTop: '20px'
          }}>
            Go back to dashboard
          </a>
        </div>
      );
    }
  }

  return children;
};

export default ProtectedRoute;
