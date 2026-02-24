import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { authService } from '../services/authService';
import { Container, Card, Alert } from './UI';
import { downloadICS, getGoogleCalendarLink, getOutlookCalendarLink } from '../utils/calendar';
import '../styles/Dashboard.css';

const Dashboard = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [participationHistory, setParticipationHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('Normal');
  const [ticketModal, setTicketModal] = useState(null);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const [dashRes, historyRes] = await Promise.all([
        authService.getDashboard(),
        api.get('/events/history/all')
      ]);
      setUser(dashRes.data.user);
      setParticipationHistory(Array.isArray(historyRes.data) ? historyRes.data : []);
    } catch (err) {
      setError('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const viewTicket = async (ticketId) => {
    try {
      const res = await api.get(`/events/ticket/${ticketId}`);
      setTicketModal(res.data);
    } catch {
      alert('Failed to load ticket details');
    }
  };

  if (loading) {
    return (
      <Container><Card className="mt-20 text-center"><div className="spinner" style={{ margin: '0 auto' }}></div><p>Loading dashboard...</p></Card></Container>
    );
  }

  const now = new Date();
  const upcomingEvents = participationHistory.filter(t => t.status === 'ACTIVE' && t.event && new Date(t.event.startDate) > now);

  const getFilteredHistory = (tab) => {
    switch (tab) {
      case 'Normal': return participationHistory.filter(t => (t.eventType === 'NORMAL' || t.eventType === 'HACKATHON') && t.status !== 'CANCELLED');
      case 'Merchandise': return participationHistory.filter(t => t.eventType === 'MERCH' && t.status !== 'CANCELLED');
      case 'Completed': return participationHistory.filter(t => t.status === 'USED' || (t.event && t.event.status === 'COMPLETED'));
      case 'Cancelled/Rejected': return participationHistory.filter(t => t.status === 'CANCELLED');
      default: return [];
    }
  };
  const filteredHistoryRecords = getFilteredHistory(activeTab);
  const roleColors = { admin: '#e74c3c', organizer: '#f39c12', participant: '#27ae60' };
  const formatEventType = (eventType) => {
    if (eventType === 'MERCH') return 'Merchandise';
    if (eventType === 'HACKATHON') return 'Hackathon';
    return 'Normal';
  };

  return (
    <>
      <Container>
        <Card>
          <div className="role-badge" style={{ background: roleColors[user?.role] || '#667eea' }}>
            Role: {user?.role?.toUpperCase()}
          </div>
          <div className="user-profile">
            <p><span className="label">Email:</span> {user?.email}</p>
            <p><span className="label">Name:</span> {user?.firstName} {user?.lastName}</p>
            {user?.participanttype && (<p><span className="label">Participant Type:</span> {user?.participanttype === 'IIIT' ? 'IIIT Student' : 'Non-IIIT Participant'}</p>)}
            <p><span className="label">Joined:</span> {new Date(user?.createdAt).toLocaleDateString()}</p>
          </div>

          {error && <Alert type="error" message={error} />}

          <div className="section">
            <h2>Upcoming Events</h2>
            <p className="section-subtitle">Your registered upcoming events</p>
            {upcomingEvents.length === 0 ? (
              <p>No upcoming events. <span className="link-text" onClick={() => navigate('/events')} style={{ color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}>Browse events</span></p>
            ) : (
              <div className="events-list">
                {upcomingEvents.map(ticket => (
                  <div key={ticket._id} className="event-record-card upcoming-event-card">
                    <div className="event-card-header">
                      <h3>{ticket.event?.name || ticket.eventName}</h3>
                      <span className={`event-type-badge ${(ticket.eventType || '').toLowerCase()}`}>
                        {formatEventType(ticket.eventType)}
                      </span>
                    </div>
                    <div className="event-card-body">
                      <div className="detail-row"><span className="label">Organizer:</span><span className="value">{ticket.event?.organizer?.organizerName || 'Unknown'}</span></div>
                      <div className="detail-row"><span className="label">Schedule:</span><span className="value">{ticket.event ? new Date(ticket.event.startDate).toLocaleDateString() + ' at ' + new Date(ticket.event.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBD'}</span></div>
                      <div className="detail-row"><span className="label">Status:</span><span className={`status-badge ${(ticket.status || '').toLowerCase()}`}>{ticket.status}</span></div>
                      {ticket.teamName && <div className="detail-row"><span className="label">Team:</span><span className="value">{ticket.teamName}</span></div>}
                      <div className="detail-row">
                        <span className="label">Ticket ID:</span>
                        <span className="ticket-id-clickable" onClick={() => viewTicket(ticket.ticketId)}>{ticket.ticketId} <span className="hint">(click for details)</span></span>
                      </div>
                      <div className="detail-row" style={{ gap: '10px', alignItems: 'center' }}>
                        <button onClick={() => downloadICS(ticket.event || {})} className="btn-export">.ics</button>
                        <a href={getGoogleCalendarLink(ticket.event || {})} target="_blank" rel="noreferrer">Google</a>
                        <a href={getOutlookCalendarLink(ticket.event || {})} target="_blank" rel="noreferrer">Outlook</a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="section">
            <h2>Participation History</h2>
            <div className="tabs">
              {['Normal', 'Merchandise', 'Completed', 'Cancelled/Rejected'].map(tab => (
                <button key={tab} className={`tab-btn ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>{tab}</button>
              ))}
            </div>
            <div className="tab-content">
              {filteredHistoryRecords.length === 0 ? (
                <p>No records found for {activeTab}.</p>
              ) : (
                <div className="events-list">
                  {filteredHistoryRecords.map(ticket => (
                    <div key={ticket._id} className="event-record-card history-record-card">
                      <div className="event-card-header">
                        <h3>{ticket.event?.name || ticket.eventName}</h3>
                        <span className={`event-type-badge ${(ticket.eventType || '').toLowerCase()}`}>
                          {formatEventType(ticket.eventType)}
                        </span>
                      </div>
                      <div className="event-card-body">
                        <div className="detail-row"><span className="label">Event Type:</span><span className="value">{formatEventType(ticket.eventType)}</span></div>
                        <div className="detail-row"><span className="label">Organizer:</span><span className="value">{ticket.event?.organizer?.organizerName || 'Unknown'}</span></div>
                        <div className="detail-row"><span className="label">Status:</span><span className={`status-badge ${(ticket.status || '').toLowerCase()}`}>{ticket.status}</span></div>
                        {ticket.teamName && <div className="detail-row"><span className="label">Team Name:</span><span className="value">{ticket.teamName}</span></div>}
                        <div className="detail-row">
                          <span className="label">Ticket ID:</span>
                          <span className="ticket-id-clickable" onClick={() => viewTicket(ticket.ticketId)}>{ticket.ticketId} <span className="hint">(click)</span></span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </Container>

      {ticketModal && (
        <div className="modal-overlay" onClick={() => setTicketModal(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <button className="modal-close" onClick={() => setTicketModal(null)}>x</button>
            <h2>Ticket Details</h2>
            <div style={{ padding: '16px 0' }}>
              <p><strong>Ticket ID:</strong> {ticketModal.ticketId}</p>
              <p><strong>Event:</strong> {ticketModal.eventName || ticketModal.event?.name}</p>
              <p><strong>Type:</strong> {formatEventType(ticketModal.eventType)}</p>
              <p><strong>Status:</strong> {ticketModal.status}</p>
              <p><strong>QR Code:</strong> {ticketModal.qrCode}</p>
              <p><strong>Participant:</strong> {ticketModal.participantName || ticketModal.participant?.firstName + ' ' + ticketModal.participant?.lastName}</p>
              <p><strong>Email:</strong> {ticketModal.participantEmail || ticketModal.participant?.email}</p>
              <p><strong>Date:</strong> {new Date(ticketModal.registrationDate).toLocaleString()}</p>
              {ticketModal.merchandiseDetails && (
                <>
                  <hr style={{ margin: '12px 0' }} />
                  <p><strong>Item:</strong> {ticketModal.merchandiseDetails.itemName}</p>
                  <p><strong>Size:</strong> {ticketModal.merchandiseDetails.size || 'N/A'}</p>
                  <p><strong>Color:</strong> {ticketModal.merchandiseDetails.color || 'N/A'}</p>
                  <p><strong>Qty:</strong> {ticketModal.merchandiseDetails.quantity}</p>
                  <p><strong>Total:</strong> Rs.{ticketModal.merchandiseDetails.totalPrice}</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Dashboard;
