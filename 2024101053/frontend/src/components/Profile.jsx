import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { authService } from '../services/authService';
import { AREAS_OF_INTEREST } from '../data/preferencesOptions';
import '../styles/Profile.css';

const Profile = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingPreferences, setEditingPreferences] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedClubs, setSelectedClubs] = useState([]);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [passwordReset, setPasswordReset] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [resettingPassword, setResettingPassword] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({ firstName: '', lastName: '', contactNumber: '', collegeOrOrgName: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [organizersList, setOrganizersList] = useState([]);
  const [organizerProfile, setOrganizerProfile] = useState({ email: '', organizerName: '', organizerCategory: '', organizerDescription: '', contactEmail: '', contactNumber: '', discordWebhook: '' });
  const [editingOrganizerProfile, setEditingOrganizerProfile] = useState(false);
  const [savingOrganizerProfile, setSavingOrganizerProfile] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { navigate('/login'); return; }
    fetchProfile();
  }, [navigate]);

  useEffect(() => {
    if (user?.role !== 'participant') return;
    api.get('/auth/organizers')
      .then((res) => setOrganizersList(res.data.organizers || []))
      .catch(() => setOrganizersList([]));
  }, [user?.role]);

  const fetchProfile = async () => {
    try {
      const response = await authService.getProfile();
      if (response.data.user) {
        const u = response.data.user;
        setUser(u);
        if (u.role === 'participant') {
          setSelectedInterests(u.interests || []);
          setSelectedClubs((u.followingOrganizers || []).map(id => typeof id === 'object' ? id._id : id));
          setProfileData({ firstName: u.firstName || '', lastName: u.lastName || '', contactNumber: u.contactNumber || '', collegeOrOrgName: u.collegeOrOrgName || '' });
        } else if (u.role === 'organizer') {
          try {
            const orgRes = await authService.getOrganizerProfile();
            setOrganizerProfile(orgRes.data);
          } catch {
            setOrganizerProfile({ email: u.email || '', organizerName: u.organizerName || '', organizerCategory: u.organizerCategory || '', organizerDescription: u.organizerDescription || '', contactEmail: u.contactEmail || '', contactNumber: u.contactNumber || '', discordWebhook: '' });
          }
        }
      }
    } catch (err) {
      setError('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePreferences = async () => {
    try {
      setSavingPreferences(true);
      await authService.savePreferences({ areasOfInterest: selectedInterests, clubsToFollow: selectedClubs });
      setUser({ ...user, interests: selectedInterests, followingOrganizers: selectedClubs });
      setEditingPreferences(false);
      setSuccess('Preferences saved successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save preferences');
    } finally {
      setSavingPreferences(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (passwordReset.newPassword !== passwordReset.confirmPassword) { setError('New passwords do not match'); return; }
    if (passwordReset.newPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    try {
      setResettingPassword(true);
      await authService.changePassword({ currentPassword: passwordReset.currentPassword, newPassword: passwordReset.newPassword, confirmPassword: passwordReset.confirmPassword });
      setSuccess('Password changed successfully');
      setPasswordReset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordReset(false);
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change password');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await authService.updateProfile(profileData);
      setUser({ ...user, ...profileData });
      setSuccess('Profile updated successfully');
      setEditingProfile(false);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveOrganizerProfile = async (e) => {
    e.preventDefault();
    try {
      setSavingOrganizerProfile(true);
      const res = await authService.updateOrganizerProfile({
        organizerName: organizerProfile.organizerName, organizerCategory: organizerProfile.organizerCategory,
        organizerDescription: organizerProfile.organizerDescription, contactEmail: organizerProfile.contactEmail,
        contactNumber: organizerProfile.contactNumber, discordWebhook: organizerProfile.discordWebhook
      });
      setOrganizerProfile(res.data);
      setSuccess('Organizer profile updated');
      setEditingOrganizerProfile(false);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update organizer profile');
    } finally {
      setSavingOrganizerProfile(false);
    }
  };

  if (loading) return <div className="profile-wrapper"><div className="profile-container"><div className="loading-state"><div className="spinner"></div><p>Loading profile...</p></div></div></div>;
  if (!user) return <div className="profile-wrapper"><div className="profile-container"><div className="error-state"><h2>Error</h2><p>{error || 'Failed to load profile'}</p><button onClick={() => navigate('/dashboard')} className="btn-primary">Go to Dashboard</button></div></div></div>;

  return (
    <div className="profile-wrapper">
      <div className="profile-header"><h1>User Profile</h1></div>
      <div className="profile-container">
        <div className="profile-card">
          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}

          <div className="profile-section">
            <div className="profile-item"><span className="label">Email:</span><span className="value">{user.email}</span></div>
            <div className="profile-item"><span className="label">Role:</span><span className="value">{user.role?.charAt(0).toUpperCase() + user.role?.slice(1)}</span></div>
            {user.participanttype && <div className="profile-item"><span className="label">Participant Type:</span><span className="value">{user.participanttype === 'IIIT' ? 'IIIT Student' : 'Non-IIIT'} (non-editable)</span></div>}

            {user.role === 'participant' && (
              <>
                <div className="profile-header-section">
                  <h3 style={{ margin: 0 }}>Participant Details</h3>
                  <button onClick={() => setEditingProfile(!editingProfile)} className={`btn-edit ${editingProfile ? 'editing' : ''}`}>{editingProfile ? 'Cancel' : 'Edit'}</button>
                </div>
                {!editingProfile ? (
                  <>
                    <div className="profile-item"><span className="label">First Name:</span><span className="value">{user.firstName || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Last Name:</span><span className="value">{user.lastName || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Contact Number:</span><span className="value">{user.contactNumber || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">College / Organization:</span><span className="value">{user.collegeOrOrgName || 'N/A'}</span></div>
                  </>
                ) : (
                  <form onSubmit={handleSaveProfile} className="profile-edit-form">
                    <div className="form-group"><label>First Name</label><input type="text" value={profileData.firstName} onChange={e => setProfileData({ ...profileData, firstName: e.target.value })} disabled={savingProfile} /></div>
                    <div className="form-group"><label>Last Name</label><input type="text" value={profileData.lastName} onChange={e => setProfileData({ ...profileData, lastName: e.target.value })} disabled={savingProfile} /></div>
                    <div className="form-group"><label>Contact Number</label><input type="tel" value={profileData.contactNumber} onChange={e => setProfileData({ ...profileData, contactNumber: e.target.value })} disabled={savingProfile} /></div>
                    <div className="form-group"><label>College / Organization</label><input type="text" value={profileData.collegeOrOrgName} onChange={e => setProfileData({ ...profileData, collegeOrOrgName: e.target.value })} disabled={savingProfile} /></div>
                    <button type="submit" disabled={savingProfile} className="btn-save-preferences">{savingProfile ? 'Saving...' : 'Save Changes'}</button>
                  </form>
                )}
              </>
            )}

            {user.role === 'organizer' && (
              <>
                <div className="profile-header-section">
                  <h3 style={{ margin: 0 }}>Organizer Profile</h3>
                  <button onClick={() => setEditingOrganizerProfile(!editingOrganizerProfile)} className={`btn-edit ${editingOrganizerProfile ? 'editing' : ''}`}>{editingOrganizerProfile ? 'Cancel' : 'Edit'}</button>
                </div>
                {!editingOrganizerProfile ? (
                  <>
                    <div className="profile-item"><span className="label">Login Email (non-editable):</span><span className="value">{organizerProfile.email || user.email}</span></div>
                    <div className="profile-item"><span className="label">Name:</span><span className="value">{organizerProfile.organizerName || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Category:</span><span className="value">{organizerProfile.organizerCategory || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Description:</span><span className="value">{organizerProfile.organizerDescription || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Contact Email:</span><span className="value">{organizerProfile.contactEmail || 'N/A'}</span></div>
                    <div className="profile-item"><span className="label">Contact Number:</span><span className="value">{organizerProfile.contactNumber || 'N/A'}</span></div>
                    {organizerProfile.discordWebhook && <div className="profile-item"><span className="label">Discord Webhook:</span><span className="value">Configured</span></div>}
                  </>
                ) : (
                  <form onSubmit={handleSaveOrganizerProfile} className="profile-edit-form">
                    <div className="form-group"><label>Login Email (non-editable)</label><input type="email" value={organizerProfile.email || user.email} disabled /></div>
                    <div className="form-group"><label>Name</label><input type="text" value={organizerProfile.organizerName} onChange={e => setOrganizerProfile({ ...organizerProfile, organizerName: e.target.value })} disabled={savingOrganizerProfile} /></div>
                    <div className="form-group"><label>Category</label><input type="text" value={organizerProfile.organizerCategory} onChange={e => setOrganizerProfile({ ...organizerProfile, organizerCategory: e.target.value })} disabled={savingOrganizerProfile} /></div>
                    <div className="form-group"><label>Description</label><textarea value={organizerProfile.organizerDescription} onChange={e => setOrganizerProfile({ ...organizerProfile, organizerDescription: e.target.value })} rows={3} disabled={savingOrganizerProfile} /></div>
                    <div className="form-group"><label>Contact Email</label><input type="email" value={organizerProfile.contactEmail} onChange={e => setOrganizerProfile({ ...organizerProfile, contactEmail: e.target.value })} disabled={savingOrganizerProfile} /></div>
                    <div className="form-group"><label>Contact Number</label><input type="tel" value={organizerProfile.contactNumber} onChange={e => setOrganizerProfile({ ...organizerProfile, contactNumber: e.target.value })} disabled={savingOrganizerProfile} /></div>
                    <div className="form-group"><label>Discord Webhook URL</label><input type="url" value={organizerProfile.discordWebhook} onChange={e => setOrganizerProfile({ ...organizerProfile, discordWebhook: e.target.value })} placeholder="https://discord.com/api/webhooks/..." disabled={savingOrganizerProfile} /></div>
                    <button type="submit" disabled={savingOrganizerProfile} className="btn-save-preferences">{savingOrganizerProfile ? 'Saving...' : 'Save'}</button>
                  </form>
                )}
              </>
            )}

            <div className="profile-item"><span className="label">Account Status:</span><span className={`value ${user.isActive !== false ? 'status-active' : 'status-inactive'}`}>{user.isActive !== false ? 'Active' : 'Inactive'}</span></div>
            <div className="profile-item"><span className="label">Member Since:</span><span className="value">{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span></div>
          </div>

          {user.role === 'participant' && (
            <div className="preferences-section">
              <div className="preferences-header">
                <h3>Your Preferences</h3>
                <button onClick={() => setEditingPreferences(!editingPreferences)} className={`btn-edit ${editingPreferences ? 'editing' : ''}`}>{editingPreferences ? 'Cancel' : 'Edit'}</button>
              </div>
              {!editingPreferences ? (
                <div className="preference-display">
                  <div className="preference-item">
                    <h4>Areas of Interest</h4>
                    {selectedInterests.length > 0 ? <div className="tags">{selectedInterests.map(i => <span key={i} className="tag">{i}</span>)}</div> : <p className="empty-state">None selected</p>}
                  </div>
                  <div className="preference-item">
                    <h4>Followed Clubs</h4>
                    {(user.followingOrganizerDetails?.length > 0) ? <div className="tags">{user.followingOrganizerDetails.map(o => <span key={o._id} className="tag">{o.organizerName || o._id}</span>)}</div> : <p className="empty-state">None followed</p>}
                  </div>
                </div>
              ) : (
                <div className="preference-edit">
                  <div className="edit-section">
                    <h4>Areas of Interest</h4>
                    <div className="checkbox-grid-small">
                      {AREAS_OF_INTEREST.map(interest => (
                        <label key={interest} className="checkbox-label-small">
                          <input type="checkbox" checked={selectedInterests.includes(interest)} onChange={() => setSelectedInterests(prev => prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest])} />
                          <span>{interest}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="edit-section">
                    <h4>Clubs & Organizers</h4>
                    <div className="checkbox-grid-small">
                      {organizersList.map(org => (
                        <label key={org._id} className="checkbox-label-small">
                          <input type="checkbox" checked={selectedClubs.includes(org._id)} onChange={() => setSelectedClubs(prev => prev.includes(org._id) ? prev.filter(c => c !== org._id) : [...prev, org._id])} />
                          <span>{org.organizerName || org.email}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="preference-actions">
                    <button onClick={handleSavePreferences} disabled={savingPreferences} className="btn-save-preferences">{savingPreferences ? 'Saving...' : 'Save Preferences'}</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {user.role === 'participant' && (
            <div className="security-section">
              <div className="security-header">
                <h3>Security Settings</h3>
                <button onClick={() => setShowPasswordReset(!showPasswordReset)} className={`btn-edit ${showPasswordReset ? 'editing' : ''}`}>{showPasswordReset ? 'Cancel' : 'Change Password'}</button>
              </div>
              {showPasswordReset && (
                <form onSubmit={handlePasswordReset} className="password-reset-form">
                  <div className="form-group"><label>Current Password</label><input type="password" value={passwordReset.currentPassword} onChange={e => setPasswordReset({ ...passwordReset, currentPassword: e.target.value })} required disabled={resettingPassword} /></div>
                  <div className="form-group"><label>New Password</label><input type="password" value={passwordReset.newPassword} onChange={e => setPasswordReset({ ...passwordReset, newPassword: e.target.value })} required disabled={resettingPassword} /></div>
                  <div className="form-group"><label>Confirm New Password</label><input type="password" value={passwordReset.confirmPassword} onChange={e => setPasswordReset({ ...passwordReset, confirmPassword: e.target.value })} required disabled={resettingPassword} /></div>
                  <button type="submit" disabled={resettingPassword} className="btn-save-preferences">{resettingPassword ? 'Updating...' : 'Update Password'}</button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
