import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { clearAuthTokens } from "../services/authService";
import "./UI/index.css";

const Navbar = () => {
  const navigate = useNavigate();
  useLocation();
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  const handleLogout = () => {
    clearAuthTokens();
    navigate("/login");
  };

  if (!token) return null;

  return (
    <nav className="navbar">
      <div className="navbar-container container">
        <Link to={role === 'admin' ? '/admin' : role === 'organizer' ? '/organizer' : '/dashboard'} className="navbar-logo">
          Felicity EMS
        </Link>
        <div className="navbar-links">
          {role === 'participant' && (
            <>
              <Link to="/dashboard" className="navbar-link">Dashboard</Link>
              <Link to="/events" className="navbar-link">Browse Events</Link>
              <Link to="/organizers" className="navbar-link">Clubs/Organizers</Link>
              <Link to="/profile" className="navbar-link">Profile</Link>
            </>
          )}
          {role === 'organizer' && (
            <>
              <Link to="/organizer" className="navbar-link">Dashboard</Link>
              <Link to="/organizer/create-event" className="navbar-link">Create Event</Link>
              <Link to="/organizer/ongoing" className="navbar-link">Ongoing Events</Link>
              <Link to="/profile" className="navbar-link">Profile</Link>
            </>
          )}
          {role === 'admin' && (
            <>
              <Link to="/admin" className="navbar-link">Dashboard</Link>
              <Link to="/admin#manage-organizers" className="navbar-link">Manage Clubs/Organizers</Link>
              <Link to="/admin#password-requests" className="navbar-link">Password Reset Requests</Link>
            </>
          )}
        </div>
        <div className="navbar-actions">
          <button onClick={handleLogout} className="btn danger btn-sm">Logout</button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
