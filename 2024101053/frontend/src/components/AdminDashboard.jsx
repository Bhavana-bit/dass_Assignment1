import React, { useState, useEffect } from 'react';
import api from '../services/authService';
import '../styles/AdminDashboard.css';

const AdminDashboard = () => {
  const [organizers, setOrganizers] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    email: '', firstName: '', lastName: '', clubId: '', clubName: '',
    organizerCategory: '', organizerDescription: '', contactEmail: ''
  });
  const [clubForm, setClubForm] = useState({ clubId: '', name: '', description: '' });
  const [resetRequests, setResetRequests] = useState([]);
  const [loadingResets, setLoadingResets] = useState(false);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetchOrganizers();
    fetchClubs();
    fetchPasswordResetRequests();
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await api.get('/auth/admin/stats');
      setStats(res.data);
    } catch { /* ignore */ }
  };

  const fetchClubs = async () => {
    try {
      const res = await api.get('/auth/admin/clubs');
      setClubs(res.data.clubs || []);
    } catch { setClubs([]); }
  };

  const fetchOrganizers = async () => {
    try {
      setLoading(true);
      const response = await api.get('/auth/admin/organizers');
      setOrganizers(response.data.organizers || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch organizers');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrganizer = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData, organizerName: formData.clubName || formData.email || formData.clubId };
      const response = await api.post('/auth/admin/organizers', payload);
      const tempPass = response.data.tempPassword;
      setSuccess(`Organizer created!\nEmail: ${response.data.email}\nTemporary Password: ${tempPass}\n\nPlease share these credentials with the organizer.`);
      alert(`Organizer Created Successfully!\n\nLogin Email: ${response.data.email}\nTemporary Password: ${tempPass}\n\nPlease note down and share these credentials with the organizer.`);
      setFormData({ email: '', firstName: '', lastName: '', clubId: '', clubName: '', organizerCategory: '', organizerDescription: '', contactEmail: '' });
      setShowCreateForm(false);
      fetchOrganizers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create organizer');
    }
  };

  const handleDeleteOrganizer = async (organizerId) => {
    if (!window.confirm('Permanently delete this organizer?')) return;
    try {
      await api.delete(`/auth/admin/organizers/${organizerId}`);
      fetchOrganizers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete organizer');
    }
  };

  const handleDisableOrganizer = async (organizerId) => {
    if (!window.confirm('Disable this organizer? They will not be able to log in.')) return;
    try {
      await api.put(`/auth/admin/organizers/${organizerId}/disable`);
      fetchOrganizers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to disable organizer');
    }
  };

  const handleEnableOrganizer = async (organizerId) => {
    try {
      await api.put(`/auth/admin/organizers/${organizerId}/enable`);
      fetchOrganizers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to enable organizer');
    }
  };

  const handleClubSelect = (e) => {
    const clubId = e.target.value;
    const club = clubs.find(c => c.clubId === clubId);
    if (club) {
      setFormData(prev => ({
        ...prev,
        clubName: club.name,
        clubId: club.clubId,
        organizerCategory: club.description || '',
        organizerDescription: club.description || '',
        contactEmail: prev.contactEmail || `${club.clubId.toLowerCase()}@clubs.iiit.ac.in`
      }));
    } else {
      setFormData(prev => ({ ...prev, clubName: '', clubId: '', organizerCategory: '', organizerDescription: '' }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleClubFormChange = (e) => {
    const { name, value } = e.target;
    setClubForm(prev => ({ ...prev, [name]: value }));
  };

  const handleCreateClub = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/admin/clubs', { clubId: clubForm.clubId, name: clubForm.name, description: clubForm.description });
      setClubForm({ clubId: '', name: '', description: '' });
      fetchClubs();
      alert('Club created successfully');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create club');
    }
  };

  const handleDeleteClub = async (clubId) => {
    if (!window.confirm('Delete this club?')) return;
    try {
      await api.delete(`/auth/admin/clubs/${clubId}`);
      fetchClubs();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete club');
    }
  };

  const fetchPasswordResetRequests = async () => {
    try {
      setLoadingResets(true);
      const res = await api.get('/auth/admin/password-reset-requests');
      setResetRequests(res.data.requests || []);
    } catch (err) {
      console.error('Failed to load password reset requests', err);
    } finally {
      setLoadingResets(false);
    }
  };

  const handleApproveReset = async (requestId) => {
    try {
      const comment = window.prompt('Optional admin comment for approval:', '') || '';
      const res = await api.put(`/auth/admin/password-reset-requests/${requestId}/approve`, { comment });
      const newPass = res.data.temporaryPassword;
      fetchPasswordResetRequests();
      alert(`Password Reset Approved!\n\nNew Temporary Password: ${newPass}\n\nPlease share this new password with the organizer so they can log in.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve request');
    }
  };

  const handleRejectReset = async (requestId) => {
    try {
      const comment = window.prompt('Rejection comment (required):', '') || '';
      if (!comment.trim()) {
        alert('Rejection comment is required.');
        return;
      }
      await api.put(`/auth/admin/password-reset-requests/${requestId}/reject`, { comment: comment.trim() });
      fetchPasswordResetRequests();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject request');
    }
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-container">
        <h1>Admin Dashboard</h1>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success" style={{ whiteSpace: 'pre-line' }}>{success}</div>}

        {/* Stats */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            <div style={{ background: '#667eea', color: 'white', padding: '20px', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.totalOrganizers}</div>
              <div>Organizers</div>
            </div>
            <div style={{ background: '#27ae60', color: 'white', padding: '20px', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.totalParticipants}</div>
              <div>Participants</div>
            </div>
            <div style={{ background: '#f39c12', color: 'white', padding: '20px', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.activeEvents}</div>
              <div>Active Events</div>
            </div>
            <div style={{ background: '#e74c3c', color: 'white', padding: '20px', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.totalRegistrations}</div>
              <div>Registrations</div>
            </div>
          </div>
        )}

        {/* Organizer Management */}
        <div className="admin-header" id="manage-organizers">
          <h2>Organizer Management</h2>
          <button className="btn btn-primary" onClick={() => setShowCreateForm(!showCreateForm)}>
            {showCreateForm ? 'Cancel' : '+ Create Organizer'}
          </button>
        </div>

        {showCreateForm && (
          <form className="organizer-form" onSubmit={handleCreateOrganizer}>
            <h3>Create New Organizer Account</h3>
            <p style={{ color: '#666', marginBottom: '16px', fontSize: '0.9rem' }}>
              System will auto-generate a login password. Share it with the organizer.
            </p>

            <div className="form-group">
              <label>Login Email (Optional)</label>
              <input type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="Leave blank to auto-generate" />
              <small style={{ color: '#666' }}>If blank, system auto-generates login email and password.</small>
            </div>

            <div className="form-row">
              <div className="form-group"><label>First Name</label><input type="text" name="firstName" value={formData.firstName} onChange={handleInputChange} placeholder="John" /></div>
              <div className="form-group"><label>Last Name</label><input type="text" name="lastName" value={formData.lastName} onChange={handleInputChange} placeholder="Doe" /></div>
            </div>

            <div className="form-group">
              <label>Select Club * (from registered clubs below)</label>
              <select name="clubId" value={formData.clubId} onChange={handleClubSelect} required>
                <option value="">-- Select a club --</option>
                {clubs.map(c => (
                  <option key={c.clubId} value={c.clubId}>{c.name} ({c.clubId})</option>
                ))}
              </select>
              {clubs.length === 0 && <p style={{ color: '#e74c3c', fontSize: '0.85rem', marginTop: '4px' }}>No clubs found. Create a club first in the Club Management section below.</p>}
            </div>

            <div className="form-row">
              <div className="form-group"><label>Club ID</label><input type="text" name="clubId" value={formData.clubId} readOnly placeholder="Auto-filled" /></div>
              <div className="form-group"><label>Contact Email *</label><input type="email" name="contactEmail" value={formData.contactEmail} onChange={handleInputChange} required placeholder="club@clubs.iiit.ac.in" /></div>
            </div>

            <div className="form-row">
              <div className="form-group"><label>Category</label><input type="text" name="organizerCategory" value={formData.organizerCategory} onChange={handleInputChange} placeholder="e.g. Programming" /></div>
              <div className="form-group"><label>Description</label><input type="text" name="organizerDescription" value={formData.organizerDescription} onChange={handleInputChange} placeholder="Short description" /></div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-success">Create Organizer</button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreateForm(false)}>Cancel</button>
            </div>
          </form>
        )}

        <div className="organizers-list">
          <h3>{organizers.length} Organizer(s)</h3>
          {loading && <p className="loading">Loading...</p>}
          {organizers.length === 0 && !loading && <p className="no-data">No organizers yet.</p>}
          {organizers.length > 0 && (
            <table className="organizers-table">
              <thead><tr><th>Email</th><th>Organizer Name</th><th>Club</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
              <tbody>
                {organizers.map(org => (
                  <tr key={org._id}>
                    <td>{org.email}</td>
                    <td>{org.organizerName || `${org.firstName || ''} ${org.lastName || ''}`.trim() || 'N/A'}</td>
                    <td>{org.clubName || org.clubId || 'N/A'}</td>
                    <td><span className={`status ${org.isActive ? 'active' : 'inactive'}`}>{org.isActive ? 'Active' : 'Disabled'}</span></td>
                    <td>{org.createdAt ? new Date(org.createdAt).toLocaleDateString() : 'N/A'}</td>
                    <td className="actions">
                      <button className="btn btn-sm btn-secondary" onClick={() => (org.isActive ? handleDisableOrganizer(org._id) : handleEnableOrganizer(org._id))}>
                        {org.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDeleteOrganizer(org._id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Club Management */}
        <div className="clubs-section">
          <div className="admin-header"><h2>Club Management</h2></div>
          <p style={{ color: '#666', marginBottom: '12px', fontSize: '0.9rem' }}>
            Create clubs here first, then create organizer accounts for them above.
          </p>
          <form className="club-form" onSubmit={handleCreateClub}>
            <div className="form-row">
              <div className="form-group"><label>Club ID *</label><input type="text" name="clubId" value={clubForm.clubId} onChange={handleClubFormChange} required placeholder="e.g. AI" /></div>
              <div className="form-group"><label>Club Name *</label><input type="text" name="name" value={clubForm.name} onChange={handleClubFormChange} required placeholder="e.g. AI Club" /></div>
            </div>
            <div className="form-group"><label>Description</label><input type="text" name="description" value={clubForm.description} onChange={handleClubFormChange} placeholder="Short description" /></div>
            <div className="form-actions"><button type="submit" className="btn btn-success">Create Club</button></div>
          </form>

          <div className="clubs-list">
            <h3>{clubs.length} Club(s)</h3>
            {clubs.length === 0 ? <p className="no-data">No clubs yet.</p> : (
              <table className="organizers-table">
                <thead><tr><th>Club ID</th><th>Name</th><th>Description</th><th>Actions</th></tr></thead>
                <tbody>
                  {clubs.map(club => (
                    <tr key={club._id || club.clubId}>
                      <td>{club.clubId}</td><td>{club.name}</td><td>{club.description}</td>
                      <td className="actions"><button type="button" className="btn btn-sm btn-danger" onClick={() => handleDeleteClub(club.clubId)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Password Reset Requests */}
        <div className="password-requests-section" id="password-requests">
          <div className="admin-header"><h2>Password Reset Requests</h2></div>
          {loadingResets && <p className="loading">Loading...</p>}
          {!loadingResets && resetRequests.length === 0 && <p className="no-data">No password reset requests.</p>}
          {resetRequests.length > 0 && (
            <table className="organizers-table">
              <thead><tr><th>User/Club</th><th>Role</th><th>Reason</th><th>Status</th><th>Requested At</th><th>Admin Comment</th><th>Processed At</th><th>Actions</th></tr></thead>
              <tbody>
                {resetRequests.map(req => (
                  <tr key={req._id}>
                    <td>
                      <div>{req.organizerName || req.email}</div>
                      <small style={{ color: '#666' }}>{req.clubName || req.email}</small>
                    </td>
                    <td>{req.role}</td>
                    <td>{req.reason || '-'}</td>
                    <td><span className={`status ${req.status === 'approved' ? 'active' : req.status === 'rejected' ? 'inactive' : ''}`}>{req.status}</span></td>
                    <td>{req.createdAt ? new Date(req.createdAt).toLocaleString() : 'N/A'}</td>
                    <td>{req.adminResponse || '-'}</td>
                    <td>{req.processedAt ? new Date(req.processedAt).toLocaleString() : '-'}</td>
                    <td className="actions">
                      {req.status === 'pending' ? (
                        <>
                          <button type="button" className="btn btn-sm btn-success" onClick={() => handleApproveReset(req._id)}>Approve</button>
                          <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleRejectReset(req._id)}>Reject</button>
                        </>
                      ) : (
                        <span style={{ fontStyle: 'italic', color: '#999' }}>{req.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
