/**
 * Organizers/Clubs View - Section 5: User Onboarding & Preferences
 * Display all available clubs/organizers with follow/unfollow functionality
 * Participants can follow clubs from onboarding or this page
 */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/authService";
import { Container, Card, Alert } from "./UI";
import "../styles/Organizers.css";

const Organizers = () => {
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [following, setFollowing] = useState(new Set());
  const [successMessage, setSuccessMessage] = useState("");
  const role = localStorage.getItem("role");

  useEffect(() => {
    fetchOrganizers();
    if (role === "participant") {
      api.get("/auth/profile").then((res) => {
        const ids = (res.data?.user?.followingOrganizers || []).map((id) =>
          typeof id === "object" ? id._id || id : id
        );
        setFollowing(new Set(ids));
      }).catch(() => {});
    }
  }, [role]);

  const fetchOrganizers = async () => {
    try {
      setLoading(true);
      const response = await api.get("/auth/organizers");
      setOrganizers(response.data.organizers || []);
      setError("");
    } catch (err) {
      setError("Failed to load clubs/organizers");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async (organizerId) => {
    try {
      await api.post(`/auth/organizers/${organizerId}/follow`);
      setFollowing((prev) => new Set([...prev, organizerId]));
      setSuccessMessage("✓ Successfully followed!");
      setTimeout(() => setSuccessMessage(""), 2000);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to follow");
    }
  };

  const handleUnfollow = async (organizerId) => {
    try {
      await api.post(`/auth/organizers/${organizerId}/unfollow`);
      setFollowing((prev) => {
        const next = new Set(prev);
        next.delete(organizerId);
        return next;
      });
      setSuccessMessage("✓ Successfully unfollowed!");
      setTimeout(() => setSuccessMessage(""), 2000);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to unfollow");
    }
  };

  if (loading) {
    return (
      <Container>
        <Card className="mt-20 text-center">
          <div className="loading-spinner">⏳</div>
          <p>Loading clubs & organizers...</p>
        </Card>
      </Container>
    );
  }

  return (
    <Container>
      <Card className="mt-20">
        <div className="organizers-header">
          <div>
            <h2>🏢 Clubs & Organizers</h2>
            <p className="header-subtitle">
              {role === "participant" 
                ? "Follow clubs to stay updated with their latest events" 
                : "Browse all clubs and organizers on the platform"}
            </p>
          </div>
          <div className="stats">
            <span className="stat-badge">{organizers.length} clubs</span>
            {role === "participant" && following.size > 0 && (
              <span className="stat-badge following">Following: {following.size}</span>
            )}
          </div>
        </div>

        {error && <Alert type="error" message={error} />}
        {successMessage && (
          <div className="success-message">{successMessage}</div>
        )}

        {organizers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No clubs or organizers available yet.</p>
            <p className="empty-hint">Check back soon for new clubs to join!</p>
          </div>
        ) : (
          <div className="organizers-grid">
            {organizers.map((org) => (
              <div key={org._id} className="organizer-card">
                <div className="card-header">
                  <div>
                    <h3>{org.organizerName || org.email}</h3>
                    <p className="category-badge">{org.organizerCategory || "Club"}</p>
                  </div>
                </div>

                <div className="card-body">
                  {org.organizerDescription && (
                    <p className="description">{org.organizerDescription}</p>
                  )}
                  {org.contactEmail && (
                    <div className="contact-info">
                      <span className="label">Contact:</span>
                      <a href={`mailto:${org.contactEmail}`}>{org.contactEmail}</a>
                    </div>
                  )}
                </div>

                <div className="card-footer">
                  {role === "participant" && (
                    <button
                      className={`btn-follow ${following.has(org._id) ? 'following' : ''}`}
                      onClick={() =>
                        following.has(org._id) 
                          ? handleUnfollow(org._id) 
                          : handleFollow(org._id)
                      }
                    >
                      {following.has(org._id) ? (
                        <>✓ Following</>
                      ) : (
                        <>+ Follow</>
                      )}
                    </button>
                  )}
                  <Link to={`/organizers/${org._id}`} className="btn-view-events">
                    View Events →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Container>
  );
};

export default Organizers;
