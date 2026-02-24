import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/authService';
import '../styles/TeamDashboard.css';

const TeamDashboard = () => {
  const location = useLocation();
  const [teams, setTeams] = useState([]);
  const [invites, setInvites] = useState([]);
  const [hackathonEvents, setHackathonEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [createForm, setCreateForm] = useState({ eventId: '', teamName: '', maxSize: 4 });
  const [joinCode, setJoinCode] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatAttachment, setChatAttachment] = useState('');
  const [chatAttachmentName, setChatAttachmentName] = useState('');
  const [typingUsers, setTypingUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [unreadByTeam, setUnreadByTeam] = useState({});
  const [chatToast, setChatToast] = useState('');
  const lastMsgRef = useRef(null);
  const lastNotifiedMsgRef = useRef(null);
  const currentUserId = localStorage.getItem('userId');

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const inviteCode = (params.get('inviteCode') || '').trim();
    if (inviteCode) {
      setJoinCode(inviteCode.toUpperCase());
      setShowJoin(true);
    }
  }, [location.search]);

  useEffect(() => {
    if (!selectedTeam?._id) return undefined;

    let active = true;
    const load = async () => {
      try {
        await api.post(`/events/teams/${selectedTeam._id}/chat/presence`);
        const [messagesRes, presenceRes] = await Promise.all([
          api.get(`/events/teams/${selectedTeam._id}/chat/messages`, {
            params: { since: lastMsgRef.current || undefined, limit: 80 }
          }),
          api.get(`/events/teams/${selectedTeam._id}/chat/presence`)
        ]);
        if (!active) return;
        const incoming = messagesRes.data.messages || [];
        const externalIncoming = incoming.filter(
          (m) => (m.sender?._id || '').toString() !== (currentUserId || '').toString()
        );
        setChatMessages((prev) => {
          if (!lastMsgRef.current) return incoming;
          if (!incoming.length) return prev;
          const dedup = new Map(prev.map((m) => [m._id, m]));
          incoming.forEach((m) => dedup.set(m._id, m));
          return Array.from(dedup.values()).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        });
        if (incoming.length) {
          const latest = incoming[incoming.length - 1].createdAt;
          lastMsgRef.current = latest;
        }
        if (externalIncoming.length > 0) {
          const lastExternal = externalIncoming[externalIncoming.length - 1];
          if (lastNotifiedMsgRef.current !== lastExternal._id) {
            lastNotifiedMsgRef.current = lastExternal._id;
            if (document.hidden) {
              setUnreadByTeam((prev) => ({
                ...prev,
                [selectedTeam._id]: (prev[selectedTeam._id] || 0) + externalIncoming.length
              }));
            }
            const senderName = `${lastExternal.sender?.firstName || ''} ${lastExternal.sender?.lastName || ''}`.trim() || lastExternal.sender?.email || 'Teammate';
            setChatToast(`New message from ${senderName}`);
            if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
              new Notification(`Team chat: ${senderName}`, {
                body: lastExternal.text || 'Shared an attachment'
              });
            }
          }
        }
        setTypingUsers(presenceRes.data.typingUsers || []);
        setOnlineUsers(presenceRes.data.onlineUsers || []);
      } catch {
        // ignore polling errors
      }
    };

    setChatMessages([]);
    lastMsgRef.current = null;
    load();
    const interval = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedTeam?._id, currentUserId]);

  useEffect(() => {
    if (!chatToast) return undefined;
    const t = setTimeout(() => setChatToast(''), 3500);
    return () => clearTimeout(t);
  }, [chatToast]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [teamsRes, invitesRes, eventsRes] = await Promise.all([
        api.get('/events/teams/my'),
        api.get('/events/teams/invites'),
        api.get('/events')
      ]);
      setTeams(teamsRes.data.teams || []);
      setInvites(invitesRes.data.invites || []);
      const allEvents = eventsRes.data.events || eventsRes.data || [];
      setHackathonEvents(allEvents.filter(e => e.eventType === 'HACKATHON'));
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const res = await api.post('/events/teams/create', createForm);
      setMsg(`Team created! Invite code: ${res.data.team.inviteCode}`);
      setShowCreate(false);
      setCreateForm({ eventId: '', teamName: '', maxSize: 4 });
      fetchData();
    } catch (err) { setErr(err.response?.data?.message || 'Failed'); }
  };

  const handleJoin = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const res = await api.post('/events/teams/join', { inviteCode: joinCode });
      setMsg(res.data.message);
      setShowJoin(false); setJoinCode('');
      fetchData();
    } catch (err) { setErr(err.response?.data?.message || 'Invalid code'); }
  };

  const handleInvite = async (teamId) => {
    if (!inviteEmail.trim()) return;
    try {
      const res = await api.post(`/events/teams/${teamId}/invite`, { emails: [inviteEmail.trim()] });
      setMsg(res.data.message);
      setInviteEmail('');
      fetchData();
    } catch (err) { setErr(err.response?.data?.message || 'Failed to invite'); }
  };

  const handleRespond = async (teamId, accept) => {
    try {
      const res = await api.put(`/events/teams/${teamId}/respond`, { accept });
      setMsg(res.data.message);
      fetchData();
    } catch (err) { setErr(err.response?.data?.message || 'Failed'); }
  };

  const statusBadge = (status) => {
    const colors = { FORMING: '#f39c12', COMPLETE: '#27ae60', REGISTERED: '#667eea', CANCELLED: '#e74c3c' };
    return <span style={{ background: colors[status] || '#999', color: '#fff', padding: '2px 10px', borderRadius: '12px', fontSize: '0.8rem' }}>{status}</span>;
  };

  const handleChatTyping = async () => {
    if (!selectedTeam?._id) return;
    try {
      await api.post(`/events/teams/${selectedTeam._id}/chat/typing`, { isTyping: true });
    } catch { /* ignore */ }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedTeam?._id) return;
    if (!chatInput.trim() && !chatAttachment.trim()) return;
    try {
      const res = await api.post(`/events/teams/${selectedTeam._id}/chat/messages`, {
        text: chatInput.trim(),
        attachmentUrl: chatAttachment.trim()
      });
      const m = res.data.message;
      setChatMessages((prev) => [...prev, m]);
      setChatInput('');
      setChatAttachment('');
      setChatAttachmentName('');
      lastMsgRef.current = m.createdAt;
      await api.post(`/events/teams/${selectedTeam._id}/chat/typing`, { isTyping: false });
    } catch (err) {
      setErr(err.response?.data?.message || 'Failed to send message');
    }
  };

  const handleChatFileSelect = (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErr('Attachment too large. Max allowed is 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setChatAttachment(reader.result);
      setChatAttachmentName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const toggleTeamSelection = (team) => {
    if (selectedTeam?._id === team._id) {
      setSelectedTeam(null);
      return;
    }
    setSelectedTeam(team);
    setUnreadByTeam((prev) => ({ ...prev, [team._id]: 0 }));
  };

  if (loading) return <div className="team-dashboard"><p>Loading...</p></div>;

  return (
    <div className="team-dashboard">
      <div className="team-container">
        <h1>Team Management</h1>
        {msg && <div className="alert alert-success" onClick={() => setMsg('')}>{msg}</div>}
        {err && <div className="alert alert-error" onClick={() => setErr('')}>{err}</div>}
        {chatToast && <div className="alert alert-success">{chatToast}</div>}

        <div className="team-actions-bar">
          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? 'Cancel' : '+ Create Team'}
          </button>
          <button className="btn btn-secondary" onClick={() => setShowJoin(!showJoin)}>
            {showJoin ? 'Cancel' : 'Join by Code'}
          </button>
        </div>

        {showCreate && (
          <form className="team-form" onSubmit={handleCreate}>
            <h3>Create New Team</h3>
            <div className="form-group">
              <label>Hackathon Event *</label>
              <select value={createForm.eventId} onChange={e => setCreateForm({ ...createForm, eventId: e.target.value })} required>
                <option value="">Select event...</option>
                {hackathonEvents.map(ev => <option key={ev._id} value={ev._id}>{ev.name}</option>)}
              </select>
              {hackathonEvents.length === 0 && <p style={{ color: '#e74c3c', fontSize: '0.85rem' }}>No hackathon events available</p>}
            </div>
            <div className="form-group">
              <label>Team Name *</label>
              <input value={createForm.teamName} onChange={e => setCreateForm({ ...createForm, teamName: e.target.value })} required placeholder="e.g. Code Warriors" />
            </div>
            <div className="form-group">
              <label>Max Team Size</label>
              <input type="number" min={2} max={10} value={createForm.maxSize} onChange={e => setCreateForm({ ...createForm, maxSize: parseInt(e.target.value) || 4 })} />
            </div>
            <button type="submit" className="btn btn-primary">Create Team</button>
          </form>
        )}

        {showJoin && (
          <form className="team-form" onSubmit={handleJoin}>
            <h3>Join Team by Invite Code</h3>
            <div className="form-group">
              <label>Invite Code *</label>
              <input value={joinCode} onChange={e => setJoinCode(e.target.value)} required placeholder="e.g. A1B2C3D4E5F6" style={{ textTransform: 'uppercase', letterSpacing: '2px', fontFamily: 'monospace', fontSize: '1.1rem' }} />
            </div>
            <button type="submit" className="btn btn-primary">Join Team</button>
          </form>
        )}

        {invites.length > 0 && (
          <div className="section">
            <h2>Pending Invitations ({invites.length})</h2>
            {invites.map(inv => (
              <div key={inv.teamId} className="invite-card">
                <div className="invite-info">
                  <h3>{inv.teamName}</h3>
                  <p>Event: {inv.event?.name || 'Unknown'}</p>
                  <p>Leader: {inv.leader?.firstName} {inv.leader?.lastName} ({inv.leader?.email})</p>
                  <p>Members: {inv.currentSize} / {inv.maxSize}</p>
                </div>
                <div className="invite-actions">
                  <button className="btn btn-success" onClick={() => handleRespond(inv.teamId, true)}>Accept</button>
                  <button className="btn btn-danger" onClick={() => handleRespond(inv.teamId, false)}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="section">
          <h2>My Teams ({teams.length})</h2>
          {teams.length === 0 ? <p className="no-data">No teams yet. Create or join one!</p> : (
            teams.map(team => (
              <div key={team._id} className="team-card" onClick={() => toggleTeamSelection(team)}>
                <div className="team-header">
                  <h3>{team.name}</h3>
                  {(unreadByTeam[team._id] || 0) > 0 && (
                    <span style={{ background: '#e74c3c', color: '#fff', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', marginLeft: '8px' }}>
                      {unreadByTeam[team._id]} new
                    </span>
                  )}
                  {statusBadge(team.status)}
                </div>
                <p className="team-event">Event: {team.event?.name || 'Unknown'}</p>
                <p>Leader: {team.leader?.firstName} {team.leader?.lastName}</p>
                <p>Members: {team.members?.filter(m => m.status === 'ACCEPTED').length} / {team.maxSize}</p>
                {team.inviteCode && team.status === 'FORMING' && (
                  <div className="invite-code-box">
                    <span>Invite Code: </span>
                    <code>{team.inviteCode}</code>
                    <button className="btn-copy" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(team.inviteCode); setMsg('Code copied!'); }}>Copy</button>
                    <button
                      className="btn-copy"
                      onClick={(e) => {
                        e.stopPropagation();
                        const base = `${window.location.origin}/teams`;
                        const link = `${base}?inviteCode=${encodeURIComponent(team.inviteCode)}`;
                        navigator.clipboard.writeText(link);
                        setMsg('Invite link copied!');
                      }}
                    >
                      Copy Link
                    </button>
                  </div>
                )}

                {selectedTeam?._id === team._id && (
                  <div className="team-detail" onClick={e => e.stopPropagation()}>
                    <h4>Members</h4>
                    <table className="members-table">
                      <thead><tr><th>Name</th><th>Email</th><th>Status</th></tr></thead>
                      <tbody>
                        {team.members?.map((m, i) => (
                          <tr key={i}>
                            <td>{m.user ? `${m.user.firstName} ${m.user.lastName}` : 'Pending'}</td>
                            <td>{m.email}</td>
                            <td><span className={`member-status ${m.status.toLowerCase()}`}>{m.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {team.status === 'FORMING' && team.leader?._id === localStorage.getItem('userId') && (
                      <div className="invite-section">
                        <h4>Invite Member</h4>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input placeholder="member@email.com" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} style={{ flex: 1 }} />
                          <button className="btn btn-primary" onClick={() => handleInvite(team._id)}>Send Invite</button>
                        </div>
                      </div>
                    )}

                    {team.ticketIds && team.ticketIds.length > 0 && (
                      <div style={{ marginTop: '12px' }}>
                        <h4>Tickets</h4>
                        {team.ticketIds.map((tid, i) => <p key={i}><code>{tid}</code></p>)}
                      </div>
                    )}

                    {(team.status === 'COMPLETE' || team.status === 'REGISTERED') && (
                      <div style={{ marginTop: '16px', borderTop: '1px solid #eee', paddingTop: '12px' }}>
                        <h4>Team Chat</h4>
                        <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: '8px' }}>
                          Online: {onlineUsers.length} | {typingUsers.length > 0 ? `${typingUsers.map(u => u.name || u.email).join(', ')} typing...` : 'No one typing'}
                        </div>
                        <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #ddd', borderRadius: '8px', padding: '8px', background: '#fafafa', marginBottom: '10px' }}>
                          {chatMessages.length === 0 ? (
                            <p style={{ margin: 0, color: '#888' }}>No messages yet.</p>
                          ) : (
                            chatMessages.map((m) => (
                              <div key={m._id} style={{ marginBottom: '8px', paddingBottom: '8px', borderBottom: '1px solid #eee' }}>
                                <div style={{ fontSize: '0.8rem', color: '#666' }}>
                                  <strong>{`${m.sender?.firstName || ''} ${m.sender?.lastName || ''}`.trim() || m.sender?.email || 'Member'}</strong> • {new Date(m.createdAt).toLocaleTimeString()}
                                </div>
                                {m.text && <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>}
                                {m.attachmentUrl && (
                                  <a href={m.attachmentUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.9rem' }}>
                                    Shared link/file
                                  </a>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                        <form onSubmit={handleSendMessage}>
                          <div className="chat-input-grid">
                            <input
                              value={chatInput}
                              onChange={(e) => { setChatInput(e.target.value); handleChatTyping(); }}
                              placeholder="Type your message..."
                            />
                            <input
                              value={chatAttachment}
                              onChange={(e) => setChatAttachment(e.target.value)}
                              placeholder="Optional file/link URL"
                            />
                            <div className="chat-file-row">
                              <input type="file" onChange={(e) => handleChatFileSelect(e.target.files?.[0])} />
                              {chatAttachmentName && <span className="chat-file-name">{chatAttachmentName}</span>}
                            </div>
                            <button type="submit" className="btn btn-primary">Send</button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamDashboard;
