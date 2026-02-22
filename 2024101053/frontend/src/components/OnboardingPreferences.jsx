import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/authService";
import { AREAS_OF_INTEREST } from "../data/preferencesOptions";
import "../styles/OnboardingPreferences.css";

const OnboardingPreferences = () => {
  const navigate = useNavigate();
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedClubs, setSelectedClubs] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const role = localStorage.getItem("role");
    const token = localStorage.getItem("token");
    if (!token || role !== "participant") { navigate("/login"); return; }

    const loadData = async () => {
      try {
        const [profileRes, orgsRes] = await Promise.all([
          api.get("/auth/profile"),
          api.get("/auth/organizers")
        ]);
        if (profileRes.data.user) {
          setSelectedInterests(profileRes.data.user.interests || []);
          const followIds = (profileRes.data.user.followingOrganizers || []).map(id => typeof id === 'object' ? id._id : id);
          setSelectedClubs(followIds);
        }
        setOrganizers(orgsRes.data.organizers || []);
      } catch (err) {
        console.error("Error loading data:", err);
      }
    };
    loadData();
  }, [navigate]);

  const toggleInterest = (interest) => setSelectedInterests(prev => prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]);
  const toggleClub = (clubId) => setSelectedClubs(prev => prev.includes(clubId) ? prev.filter(c => c !== clubId) : [...prev, clubId]);

  const handleSave = async () => {
    try {
      setLoading(true); setError(""); setSuccess("");
      await api.put("/auth/preferences", { areasOfInterest: selectedInterests, clubsToFollow: selectedClubs });
      setSuccess("Preferences saved! Redirecting...");
      setTimeout(() => navigate("/dashboard"), 1500);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save preferences.");
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-preferences-container">
      <div className="preferences-card">
        <h1>Personalize Your Experience</h1>
        <p className="subtitle">Select your interests and clubs to follow for personalized event recommendations.</p>
        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <div className="preferences-section">
          <div className="section-header"><h2>Areas of Interest</h2><span className="section-badge">Multiple Selection</span></div>
          <div className="checkbox-grid">
            {AREAS_OF_INTEREST.map(interest => (
              <label key={interest} className="checkbox-label">
                <input type="checkbox" checked={selectedInterests.includes(interest)} onChange={() => toggleInterest(interest)} disabled={loading} />
                <span>{interest}</span>
              </label>
            ))}
          </div>
          <p className="selected-count">{selectedInterests.length} selected</p>
        </div>

        <div className="preferences-section">
          <div className="section-header"><h2>Clubs & Organizers to Follow</h2><span className="section-badge">Optional</span></div>
          <div className="checkbox-grid">
            {organizers.map(org => (
              <label key={org._id} className="checkbox-label">
                <input type="checkbox" checked={selectedClubs.includes(org._id)} onChange={() => toggleClub(org._id)} disabled={loading} />
                <span>{org.organizerName || org.email}</span>
              </label>
            ))}
          </div>
          <p className="selected-count">{selectedClubs.length} followed</p>
        </div>

        <div className="action-buttons">
          <button className="btn-skip" onClick={() => navigate("/dashboard")} disabled={loading}>Skip for Now</button>
          <button className="btn-save" onClick={handleSave} disabled={loading}>{loading ? 'Saving...' : 'Save Preferences'}</button>
        </div>
        <p className="footer-text">You can always update preferences from your profile page</p>
      </div>
    </div>
  );
};

export default OnboardingPreferences;
