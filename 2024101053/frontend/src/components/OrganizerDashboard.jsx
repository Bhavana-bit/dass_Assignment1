import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { authService } from '../services/authService';
import '../styles/OrganizerDashboard.css';

const OrganizerDashboard = () => {
  const [user, setUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [passwordRequestStatus, setPasswordRequestStatus] = useState('');
  const [passwordRequestError, setPasswordRequestError] = useState('');
  const [passwordResetReason, setPasswordResetReason] = useState('');
  const [myResetRequests, setMyResetRequests] = useState([]);

  useEffect(() => { fetchOrganizerData(); }, []);

  const fetchOrganizerData = async () => {
    try {
      const [profileRes, eventsRes, analyticsRes] = await Promise.all([
        authService.getProfile(),
        api.get('/events/organizer-dashboard/events'),
        api.get('/events/organizer-dashboard/analytics')
      ]);
      setUser(profileRes.data.user);
      setEvents(eventsRes.data.events || []);
      setAnalytics(analyticsRes.data.analytics || null);
      const resetRes = await authService.getMyPasswordResetRequests();
      setMyResetRequests(resetRes.data.requests || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch dashboard');
    } finally {
      setLoading(false);
    }
  };

  const requestPasswordReset = async () => {
    setPasswordRequestError(''); setPasswordRequestStatus('');
    if (!passwordResetReason.trim()) {
      setPasswordRequestError('Please provide a reason for password reset.');
      return;
    }
    try {
      await authService.requestPasswordReset(passwordResetReason.trim());
      setPasswordRequestStatus('Password reset request sent to admin.');
      setPasswordResetReason('');
      const resetRes = await authService.getMyPasswordResetRequests();
      setMyResetRequests(resetRes.data.requests || []);
    } catch (err) {
      setPasswordRequestError(err.response?.data?.message || 'Failed to submit request');
    }
  };

  if (loading) return <div className="organizer-dashboard"><div className="loading-container"><p>Loading...</p></div></div>;
  const eventTypeLabel = (type) => {
    if (type === 'MERCH') return 'Merchandise';
    if (type === 'HACKATHON') return 'Hackathon';
    return 'Normal';
  };

  return (
    <div className="organizer-dashboard">
      <div className="organizer-container">
        <h1>Organizer Dashboard</h1>
        {error && <div className="alert alert-error">{error}</div>}
        {passwordRequestStatus && <div className="alert alert-success">{passwordRequestStatus}</div>}
        {passwordRequestError && <div className="alert alert-error">{passwordRequestError}</div>}

        {user && (
          <>
            <div className="profile-section">
              <h2>Profile</h2>
              <div className="profile-grid">
                <div className="profile-item"><label>Email</label><p>{user.email}</p></div>
                <div className="profile-item"><label>Club</label><p>{user.clubName || user.organizerName}</p></div>
                <div className="profile-item"><label>Status</label><p><span className={`badge ${user.isActive !== false ? 'badge-active' : 'badge-inactive'}`}>{user.isActive !== false ? 'Active' : 'Inactive'}</span></p></div>
              </div>
            </div>

            <div className="dashboard-events-section">
              <h2>My Events</h2>
              {events.length === 0 ? (
                <p className="empty-events-msg">No events yet. <Link to="/organizer/create-event">Create your first event</Link>.</p>
              ) : (
                <div className="events-carousel">
                  {events.map(ev => (
                    <div key={ev._id} className="event-card">
                      <h3 className="event-card-name">{ev.name}</h3>
                      <p className="event-card-type">{eventTypeLabel(ev.eventType)}</p>
                      <p className={`event-card-status status-${(ev.status || '').toLowerCase()}`}>{ev.status || 'Draft'}</p>
                      <p style={{ fontSize: '0.85rem', color: '#666' }}>
                        {ev.registrationCount || 0} / {ev.registrationLimit || '?'} registered
                      </p>
                      <Link to={`/organizer/event/${ev._id}`} className="event-card-link">View & manage</Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="dashboard-analytics-section">
              <h2>Event Analytics</h2>
              <p className="analytics-subtitle">Stats for completed/closed events</p>
              {analytics && analytics.eventsClosed > 0 ? (
                <div className="analytics-grid">
                  <div className="analytics-item"><span className="analytics-value">{analytics.totalRegistrations ?? 0}</span><span className="analytics-label">Registrations</span></div>
                  <div className="analytics-item"><span className="analytics-value">{analytics.totalSales ?? 0}</span><span className="analytics-label">Sales</span></div>
                  <div className="analytics-item"><span className="analytics-value">Rs.{analytics.totalRevenue ?? 0}</span><span className="analytics-label">Revenue</span></div>
                  <div className="analytics-item"><span className="analytics-value">{analytics.totalAttendance ?? 0}</span><span className="analytics-label">Attendance</span></div>
                </div>
              ) : (
                <p className="no-analytics-msg">No completed events yet.</p>
              )}
            </div>

            <div className="password-section">
              <h2>Security</h2>
              <p>Organizers must request password reset via admin.</p>
              <div className="form-actions">
                <input
                  type="text"
                  value={passwordResetReason}
                  onChange={(e) => setPasswordResetReason(e.target.value)}
                  placeholder="Reason for reset request"
                  className="reset-reason-input"
                />
                <button className="btn btn-primary" onClick={requestPasswordReset}>Request Password Reset</button>
              </div>
              {myResetRequests.length > 0 && (
                <div style={{ marginTop: '16px', overflowX: 'auto' }}>
                  <h3 style={{ marginBottom: '10px' }}>Request History</h3>
                  <table className="organizers-table">
                    <thead>
                      <tr>
                        <th>Requested At</th>
                        <th>Reason</th>
                        <th>Status</th>
                        <th>Admin Comment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myResetRequests.map((r) => (
                        <tr key={r._id}>
                          <td>{r.createdAt ? new Date(r.createdAt).toLocaleString() : '-'}</td>
                          <td>{r.reason || '-'}</td>
                          <td>{r.status}</td>
                          <td>{r.adminResponse || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default OrganizerDashboard;
