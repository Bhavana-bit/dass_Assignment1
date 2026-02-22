import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Login from "./components/Login";
import Register from "./components/Register";
import Dashboard from "./components/Dashboard";
import Profile from "./components/Profile";
import Events from "./components/Events";
import Organizers from "./components/Organizers";
import OnboardingPreferences from "./components/OnboardingPreferences";
import AdminDashboard from "./components/AdminDashboard";
import OrganizerDashboard from "./components/OrganizerDashboard";
import OrganizerDetail from "./components/OrganizerDetail";
import CreateEvent from "./components/CreateEvent";
import OngoingEvents from "./components/OngoingEvents";
import OrganizerEventDetail from "./components/OrganizerEventDetail";
import TeamDashboard from "./components/TeamDashboard";
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';

import "./components/UI/index.css";

// 4.3: Sessions persist across browser restarts (localStorage) until explicit logout
// Redirect already-authenticated users away from public pages (login/register)
const PublicRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  if (token) {
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'organizer') return <Navigate to="/organizer" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        {/* Public routes - no auth required */}
        <Route path="/" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        {/* Participant-only routes (4.2: RBAC) */}
        <Route path="/dashboard" element={<ProtectedRoute requiredRole="participant"><Dashboard /></ProtectedRoute>} />
        <Route path="/events" element={<ProtectedRoute requiredRole="participant"><Events /></ProtectedRoute>} />
        <Route path="/organizers" element={<ProtectedRoute requiredRole="participant"><Organizers /></ProtectedRoute>} />
        <Route path="/organizers/:organizerId" element={<ProtectedRoute requiredRole="participant"><OrganizerDetail /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute requiredRole={['participant', 'organizer', 'admin']}><Profile /></ProtectedRoute>} />
        <Route path="/onboarding-preferences" element={<ProtectedRoute requiredRole="participant"><OnboardingPreferences /></ProtectedRoute>} />
        <Route path="/teams" element={<ProtectedRoute requiredRole="participant"><TeamDashboard /></ProtectedRoute>} />

        {/* Organizer-only routes */}
        <Route path="/organizer" element={<ProtectedRoute requiredRole="organizer"><OrganizerDashboard /></ProtectedRoute>} />
        <Route path="/organizer/create-event" element={<ProtectedRoute requiredRole="organizer"><CreateEvent /></ProtectedRoute>} />
        <Route path="/organizer/ongoing" element={<ProtectedRoute requiredRole="organizer"><OngoingEvents /></ProtectedRoute>} />
        <Route path="/organizer/event/:eventId" element={<ProtectedRoute requiredRole="organizer"><OrganizerEventDetail /></ProtectedRoute>} />

        {/* Admin-only route */}
        <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>} />

        {/* Catch-all: redirect to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;

