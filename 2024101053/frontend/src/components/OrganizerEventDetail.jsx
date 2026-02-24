import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/authService';
import { Container, Card, Alert } from './UI';
import '../styles/OrganizerEventDetail.css';

const OrganizerEventDetail = () => {
  const { eventId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [participants, setParticipants] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editLimit, setEditLimit] = useState('');
  const [showEditForm, setShowEditForm] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('ALL');

  const fetchEventDetails = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`/events/organizer-event/${eventId}/details`);
      setData(res.data);
      setParticipants(res.data.participants || []);
      if (res.data?.event?.type === 'MERCH') {
        const orderRes = await api.get(`/events/organizer-event/${eventId}/orders`);
        setOrders(orderRes.data.orders || []);
      } else {
        setOrders([]);
      }
      if (res.data.event) {
        setEditDescription(res.data.event.description || '');
        setEditDeadline(res.data.event.registrationDeadline ? new Date(res.data.event.registrationDeadline).toISOString().slice(0, 16) : '');
        setEditLimit(res.data.event.registrationLimit || '');
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load event');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => { fetchEventDetails(); }, [fetchEventDetails]);

  const handleStatusChange = async (newStatus) => {
    if (!window.confirm(`Change event status to ${newStatus}?`)) return;
    try {
      setUpdating(true);
      await api.put(`/events/${eventId}`, { status: newStatus });
      setSuccess(`Event status changed to ${newStatus}`);
      fetchEventDetails();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleEditSave = async () => {
    try {
      setUpdating(true);
      const payload = {};
      if (editDescription !== data.event.description) payload.description = editDescription;
      if (editDeadline) payload.registrationDeadline = new Date(editDeadline).toISOString();
      if (editLimit && Number(editLimit) !== data.event.registrationLimit) payload.registrationLimit = Number(editLimit);
      await api.put(`/events/${eventId}`, payload);
      setSuccess('Event updated successfully');
      setShowEditForm(false);
      fetchEventDetails();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update event');
    } finally {
      setUpdating(false);
    }
  };

  const formatDateTime = (value) => value ? new Date(value).toLocaleString() : '--';

  const handleOrderStatus = async (orderId, status) => {
    try {
      let payload = { status };
      if (status === 'REJECTED') {
        const reason = window.prompt('Rejection reason:', '') || '';
        if (!reason.trim()) return;
        payload.rejectionReason = reason.trim();
      }
      await api.put(`/events/merchandise/${orderId}/status`, payload);
      setSuccess(`Order ${status.toLowerCase()} successfully`);
      fetchEventDetails();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update order');
    }
  };

  const handleExportCsv = () => {
    if (!participants.length) return;
    const header = ['Name', 'Email', 'Reg Date', 'Payment', 'Team', 'Attendance'];
    const rows = participants.map(p => [p.name || '', p.email || '', p.registeredAt ? new Date(p.registeredAt).toISOString() : '', p.payment || '', p.team || '', p.attended ? 'Yes' : 'No']);
    const csv = [header, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.setAttribute('download', `event-${eventId}-participants.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredParticipants = participants.filter(p => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (p.name || '').toLowerCase().includes(term) || (p.email || '').toLowerCase().includes(term);
  });

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'ALL') return true;
    if (orderFilter === 'SUCCESSFUL' && o.status === 'APPROVED') return true;
    return o.status === orderFilter;
  });

  const orderStatusLabel = (status) => {
    if (status === 'PENDING_APPROVAL') return 'Pending Approval';
    if (status === 'APPROVED') return 'Successful';
    if (status === 'SUCCESSFUL') return 'Successful';
    if (status === 'DELIVERED') return 'Delivered';
    if (status === 'REJECTED') return 'Rejected';
    return status;
  };

  if (loading) return <Container className="wide"><Card className="organizer-event-detail-card mt-20"><p>Loading...</p></Card></Container>;
  if (error && !data?.event) return <Container className="wide"><Card className="organizer-event-detail-card mt-20">{error && <Alert type="error" message={error} />}<Link to="/organizer">Back to Dashboard</Link></Card></Container>;

  const { event, analytics } = data;
  const eventTypeLabel = (type) => {
    if (type === 'MERCH') return 'Merchandise';
    if (type === 'HACKATHON') return 'Hackathon';
    return 'Normal';
  };
  const statusActions = {
    DRAFT: [{ label: 'Publish', status: 'PUBLISHED', color: '#27ae60' }],
    PUBLISHED: [{ label: 'Close Registrations', status: 'CLOSED', color: '#e74c3c' }],
    ONGOING: [{ label: 'Mark Completed', status: 'COMPLETED', color: '#3498db' }, { label: 'Close', status: 'CLOSED', color: '#e74c3c' }],
    COMPLETED: [{ label: 'Close', status: 'CLOSED', color: '#e74c3c' }]
  };

  return (
    <Container className="wide">
      <Card className="organizer-event-detail-card mt-20">
        <Link to="/organizer" className="back-link">Back to Dashboard</Link>
        {error && <Alert type="error" message={error} />}
        {success && <Alert type="success" message={success} />}

        <h1>{event.name}</h1>
        <p className="event-status-badge">{event.status}</p>
        {event.description && <p className="description">{event.description}</p>}

        <div className="event-meta">
          <span>Type: {eventTypeLabel(event.type)}</span>
          <span>Eligibility: {event.eligibility || 'ALL'}</span>
          <span>Fee: {event.registrationFee ? `Rs.${event.registrationFee}` : 'Free'}</span>
          <span>Deadline: {formatDateTime(event.registrationDeadline)}</span>
          <span>Start: {formatDateTime(event.startDate)}</span>
          <span>End: {formatDateTime(event.endDate)}</span>
          <span>Registered: {event.registrationCount || 0} / {event.registrationLimit}</span>
        </div>

        {/* Status Actions */}
        <div style={{ margin: '20px 0', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {(statusActions[event.status] || []).map(action => (
            <button key={action.status} onClick={() => handleStatusChange(action.status)} disabled={updating}
              style={{ padding: '8px 20px', background: action.color, color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}>
              {action.label}
            </button>
          ))}
          {(event.status === 'DRAFT' || event.status === 'PUBLISHED') && (
            <button onClick={() => setShowEditForm(!showEditForm)} style={{ padding: '8px 20px', background: '#667eea', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
              {showEditForm ? 'Cancel Edit' : 'Edit Event'}
            </button>
          )}
        </div>

        {/* Edit Form (for DRAFT and PUBLISHED events) */}
        {showEditForm && (event.status === 'DRAFT' || event.status === 'PUBLISHED') && (
          <div style={{ background: '#f8f9fa', padding: '16px', borderRadius: '8px', marginBottom: '20px' }}>
            <h3>{event.status === 'DRAFT' ? 'Edit Draft Event' : 'Edit Published Event'}</h3>
            <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: '12px' }}>
              {event.status === 'DRAFT'
                ? 'Draft events can be edited freely before publishing.'
                : 'You can update description, extend deadline, or increase limit.'}
            </p>
            <div style={{ marginBottom: '12px' }}><label style={{ fontWeight: '600', display: 'block', marginBottom: '4px' }}>Description</label><textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} rows={3} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }} /></div>
            <div style={{ marginBottom: '12px' }}><label style={{ fontWeight: '600', display: 'block', marginBottom: '4px' }}>Extend Deadline</label><input type="datetime-local" value={editDeadline} onChange={e => setEditDeadline(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }} /></div>
            <div style={{ marginBottom: '12px' }}><label style={{ fontWeight: '600', display: 'block', marginBottom: '4px' }}>Increase Registration Limit</label><input type="number" value={editLimit} onChange={e => setEditLimit(e.target.value)} min={event.registrationCount} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }} /></div>
            <button onClick={handleEditSave} disabled={updating} style={{ padding: '10px 24px', background: '#27ae60', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}>{updating ? 'Saving...' : 'Save Changes'}</button>
          </div>
        )}

        {/* Analytics */}
        {analytics && (
          <div className="analytics-block">
            <h2>Event Analytics</h2>
            <p><strong>Registrations:</strong> {analytics.totalRegistrations}</p>
            <p><strong>Sales:</strong> {analytics.merchandiseSold ?? analytics.ticketsSold ?? 0}</p>
            <p><strong>Attendance (est.):</strong> {analytics.estimatedAttendance ?? 0}</p>
            <p><strong>Team completion:</strong> {analytics.teamCompletion ?? 0}%</p>
            <p><strong>Revenue:</strong> Rs.{analytics.totalRevenue ?? 0}</p>
          </div>
        )}

        {/* Participants */}
        <div className="participants-section">
          <div className="participants-header">
            <h2>Participants ({participants.length})</h2>
            <div className="participants-actions">
              <input type="text" placeholder="Search by name, email..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              <button type="button" className="btn-export" onClick={handleExportCsv} disabled={!participants.length}>Export CSV</button>
            </div>
          </div>
          {participants.length === 0 ? (
            <p className="no-participants-msg">No registrations yet.</p>
          ) : (
            <div className="participants-table-wrapper">
              <table className="participants-table">
                <thead><tr><th>Name</th><th>Email</th><th>Reg Date</th><th>Payment</th><th>Ticket ID</th><th>Attendance</th></tr></thead>
                <tbody>
                  {filteredParticipants.map(p => (
                    <tr key={p._id}>
                      <td>{p.name}</td><td>{p.email}</td>
                      <td>{p.registeredAt ? formatDateTime(p.registeredAt) : '--'}</td>
                      <td>{p.payment}</td><td style={{ fontSize: '0.8rem' }}>{p.ticketId || 'N/A'}</td>
                      <td>{p.attended ? 'Yes' : 'Pending'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredParticipants.length === 0 && <p className="no-participants-msg">No matches.</p>}
            </div>
          )}
        </div>

        {event.type === 'MERCH' && (
          <div className="participants-section" style={{ marginTop: '24px' }}>
            <div className="participants-header">
              <h2>Merchandise Orders ({orders.length})</h2>
              <div className="participants-actions">
                <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
                  <option value="ALL">All</option>
                  <option value="PENDING_APPROVAL">Pending Approval</option>
                  <option value="SUCCESSFUL">Successful</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>
            {filteredOrders.length === 0 ? (
              <p className="no-participants-msg">No orders in this category.</p>
            ) : (
              <div className="participants-table-wrapper">
                <table className="participants-table">
                  <thead>
                    <tr>
                      <th>Participant</th>
                      <th>Item</th>
                      <th>Amount</th>
                      <th>Proof</th>
                      <th>Status</th>
                      <th>Requested At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => (
                      <tr key={o._id}>
                        <td>{o.participant ? `${o.participant.firstName || ''} ${o.participant.lastName || ''}`.trim() || o.participant.email : 'Unknown'}</td>
                        <td>{o.merchandiseItem?.name} x{o.merchandiseItem?.quantity}</td>
                        <td>Rs.{o.merchandiseItem?.totalPrice || 0}</td>
                        <td>
                          {o.paymentProofData ? (
                            <a href={o.paymentProofData} target="_blank" rel="noreferrer">View Proof</a>
                          ) : o.paymentProofUrl ? (
                            <a href={o.paymentProofUrl} target="_blank" rel="noreferrer">View Proof</a>
                          ) : 'N/A'}
                        </td>
                        <td>{orderStatusLabel(o.status)}</td>
                        <td>{formatDateTime(o.createdAt)}</td>
                        <td>
                          {o.status === 'PENDING_APPROVAL' ? (
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button onClick={() => handleOrderStatus(o._id, 'SUCCESSFUL')} style={{ padding: '6px 10px', background: '#27ae60', color: '#fff', border: 'none', borderRadius: '4px' }}>Approve</button>
                              <button onClick={() => handleOrderStatus(o._id, 'REJECTED')} style={{ padding: '6px 10px', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '4px' }}>Reject</button>
                            </div>
                          ) : o.status === 'SUCCESSFUL' ? (
                            <button onClick={() => handleOrderStatus(o._id, 'DELIVERED')} style={{ padding: '6px 10px', background: '#2b8a3e', color: '#fff', border: 'none', borderRadius: '4px' }}>Mark Delivered</button>
                          ) : (
                            <span style={{ color: '#888' }}>Processed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>
    </Container>
  );
};

export default OrganizerEventDetail;
