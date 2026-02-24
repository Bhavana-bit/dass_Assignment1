import React, { useState, useEffect } from "react";
import api from "../services/authService";
import { downloadICS, getGoogleCalendarLink, getOutlookCalendarLink } from "../utils/calendar";
import "./Events.css";

const Events = () => {
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [recommendedEvents, setRecommendedEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEventType, setSelectedEventType] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: "", end: "" });
  const [eligibilityFilter, setEligibilityFilter] = useState("all");
  const [followedClubsOnly, setFollowedClubsOnly] = useState(false);
  const [followedOrganizers, setFollowedOrganizers] = useState(new Set());
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({ itemName: "", size: "", color: "", quantity: 1 });
  const [purchasing, setPurchasing] = useState(false);
  const [customFieldResponses, setCustomFieldResponses] = useState({});
  const [successMsg, setSuccessMsg] = useState("");
  const [paymentProof, setPaymentProof] = useState("");

  useEffect(() => {
    fetchEvents();
    fetchFollowedOrganizers();
  }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const response = await api.get("/events");
      const data = response.data;
      const eventsList = data.events || data || [];
      setEvents(eventsList);
      setFilteredEvents(eventsList);
      setTrendingEvents(data.trending || []);
      setRecommendedEvents(data.recommendations || []);
      setError("");
    } catch (err) {
      setError("Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  const fetchFollowedOrganizers = async () => {
    try {
      const response = await api.get("/auth/profile");
      const followedIds = (response.data?.user?.followingOrganizers || []).map(org => typeof org === "object" ? org._id || org : org);
      setFollowedOrganizers(new Set(followedIds));
    } catch (err) { /* ignore */ }
  };

  const fuzzyMatch = (searchStr, targetStr) => {
    const search = searchStr.toLowerCase();
    const target = targetStr.toLowerCase();
    if (target.includes(search)) return true;
    let searchIdx = 0;
    for (let i = 0; i < target.length && searchIdx < search.length; i++) {
      if (target[i] === search[searchIdx]) searchIdx++;
    }
    return searchIdx === search.length;
  };

  useEffect(() => {
    let filtered = events;
    if (selectedEventType !== "all") {
      filtered = filtered.filter(event => event.eventType.toLowerCase() === selectedEventType.toLowerCase());
    }
    if (searchTerm) {
      filtered = filtered.filter(event => {
        return fuzzyMatch(searchTerm, event.name) ||
          fuzzyMatch(searchTerm, event.organizer?.organizerName || "") ||
          fuzzyMatch(searchTerm, event.organizer?.email || "") ||
          (event.tags && event.tags.some(tag => fuzzyMatch(searchTerm, tag)));
      });
    }
    if (dateRangeFilter.start) {
      const startDate = new Date(dateRangeFilter.start);
      filtered = filtered.filter(event => new Date(event.startDate) >= startDate);
    }
    if (dateRangeFilter.end) {
      const endDate = new Date(dateRangeFilter.end);
      endDate.setHours(23, 59, 59, 999);
      filtered = filtered.filter(event => new Date(event.startDate) <= endDate);
    }
    if (eligibilityFilter !== "all") {
      filtered = filtered.filter(event => event.eligibility === eligibilityFilter || event.eligibility === "ALL");
    }
    if (followedClubsOnly) {
      filtered = filtered.filter(event => followedOrganizers.has(event.organizer?._id));
    }
    setFilteredEvents(filtered);
  }, [selectedEventType, searchTerm, events, dateRangeFilter, eligibilityFilter, followedClubsOnly, followedOrganizers]);

  const handleRegister = async (eventId) => {
    const event = events.find(e => e._id === eventId);
    if (!event) return;
    if (event.registrationDeadline && new Date(event.registrationDeadline) < new Date()) {
      alert("Registration deadline has passed."); return;
    }
    if (event.registrationCount >= event.registrationLimit) {
      alert("This event is full."); return;
    }
    try {
      setRegistering(true);
      const payload = {};
      if (Object.keys(customFieldResponses).length > 0) payload.customFieldResponses = customFieldResponses;
      const res = await api.post(`/events/${eventId}/register`, payload);
      setSuccessMsg(`Registered successfully! Ticket ID: ${res.data.ticket?.ticketId || 'Generated'}`);
      setShowDetailModal(false);
      setSelectedEvent(null);
      setCustomFieldResponses({});
      fetchEvents();
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to register");
    } finally {
      setRegistering(false);
    }
  };

  const handlePaymentProofUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { alert("File too large. Max 5MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setPaymentProof(reader.result);
    reader.readAsDataURL(file);
  };

  const handleCustomFileUpload = (fieldId, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomFieldResponses((prev) => ({ ...prev, [fieldId]: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handlePurchase = async () => {
    if (!selectedEvent || !purchaseForm.itemName) return;
    if (!paymentProof) { alert("Please upload a payment proof screenshot."); return; }
    try {
      setPurchasing(true);
      const res = await api.post(`/events/${selectedEvent._id}/purchase`, {
        itemName: purchaseForm.itemName,
        size: purchaseForm.size,
        color: purchaseForm.color,
        quantity: purchaseForm.quantity,
        paymentProof
      });
      setSuccessMsg(res.data.message || "Order placed! Awaiting organizer approval.");
      setShowPurchaseModal(false);
      setSelectedEvent(null);
      setPurchaseForm({ itemName: "", size: "", color: "", quantity: 1 });
      setPaymentProof("");
      fetchEvents();
      setTimeout(() => setSuccessMsg(""), 7000);
    } catch (err) {
      alert(err.response?.data?.message || err.message || "Purchase failed");
    } finally {
      setPurchasing(false);
    }
  };

  const canRegister = (event) => {
    const deadlinePassed = event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
    const limitExhausted = event.registrationCount >= event.registrationLimit;
    return !deadlinePassed && !limitExhausted;
  };

  const canPurchase = (event) => {
    const deadlinePassed = event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
    const hasStock = event.merchandiseItems && event.merchandiseItems.some(item => item.stock > 0);
    return !deadlinePassed && hasStock;
  };

  const getNormalBlockedReason = (event) => {
    if (event.registrationDeadline && new Date(event.registrationDeadline) < new Date()) {
      return "Registration deadline passed";
    }
    if (event.registrationCount >= event.registrationLimit) {
      return "Registration limit reached";
    }
    return "";
  };

  const getMerchBlockedReason = (event) => {
    if (event.registrationDeadline && new Date(event.registrationDeadline) < new Date()) {
      return "Purchase deadline passed";
    }
    const hasStock = event.merchandiseItems && event.merchandiseItems.some(item => item.stock > 0);
    if (!hasStock) return "Out of stock";
    return "";
  };

  const getTypeLabel = (type) => type === "NORMAL" ? "Normal Event" : type === "HACKATHON" ? "Hackathon" : "Merchandise";
  const getTypeColor = (type) => type === "NORMAL" ? "#667eea" : type === "HACKATHON" ? "#27ae60" : "#f093fb";

  const openEventDetail = (event) => {
    setSelectedEvent(event);
    setShowDetailModal(true);
    setCustomFieldResponses({});
  };

  const openPurchaseModal = (event) => {
    setSelectedEvent(event);
    const firstItem = event.merchandiseItems?.find(i => i.stock > 0);
    setPurchaseForm({ itemName: firstItem?.name || "", size: firstItem?.sizes?.[0] || "", color: firstItem?.colors?.[0] || "", quantity: 1 });
    setShowPurchaseModal(true);
  };

  if (loading) {
    return <div className="events-container"><div className="loading">Loading events...</div></div>;
  }

  const noFiltersActive = searchTerm === "" && selectedEventType === "all" && !dateRangeFilter.start && !dateRangeFilter.end && eligibilityFilter === "all" && !followedClubsOnly;

  return (
    <div className="events-container">
      <div className="events-header">
        <h1>Browse Events</h1>
        <p>Discover and register for upcoming events</p>
      </div>

      {successMsg && <div className="success-banner">{successMsg}</div>}
      {error && <div className="error-message">{error}</div>}

      <div className="events-search">
        <input type="text" placeholder="Search events or organizer names... (fuzzy matching)" className="search-input" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label>Event Type:</label>
          <div className="filter-buttons">
            {[["all", "All Events"], ["normal", "Normal"], ["hackathon", "Hackathon"], ["merch", "Merchandise"]].map(([val, lbl]) => (
              <button key={val} className={`filter-btn ${selectedEventType === val ? "active" : ""}`} onClick={() => setSelectedEventType(val)}>{lbl}</button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <label>Eligibility:</label>
          <select value={eligibilityFilter} onChange={(e) => setEligibilityFilter(e.target.value)} className="filter-select">
            <option value="all">All</option>
            <option value="ALL">Open to All</option>
            <option value="IIIT">IIIT Students Only</option>
            <option value="NONIIIT">Non-IIIT Only</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Date Range:</label>
          <div className="date-range-inputs">
            <input type="date" value={dateRangeFilter.start} onChange={(e) => setDateRangeFilter({ ...dateRangeFilter, start: e.target.value })} className="date-input" />
            <span className="date-separator">to</span>
            <input type="date" value={dateRangeFilter.end} onChange={(e) => setDateRangeFilter({ ...dateRangeFilter, end: e.target.value })} className="date-input" />
          </div>
        </div>
        <div className="filter-group">
          <label><input type="checkbox" checked={followedClubsOnly} onChange={(e) => setFollowedClubsOnly(e.target.checked)} /> Followed Clubs Only</label>
        </div>
      </div>

      {noFiltersActive && trendingEvents.length > 0 && (
        <div className="trending-section">
          <h2>Trending (Top 5)</h2>
          <div className="events-grid">
            {trendingEvents.map((event) => (
              <div key={event._id} className="event-card trending-badge">
                <div className="event-type-badge" style={{ backgroundColor: getTypeColor(event.eventType) }}>{getTypeLabel(event.eventType)}</div>
                <div className="event-card-content">
                  <h3 className="event-title">{event.name}</h3>
                  <p className="event-description">{event.description}</p>
                  <div className="event-details">
                    <div className="detail-item"><span className="label">Date:</span><span className="value">{event.startDate ? new Date(event.startDate).toLocaleDateString() : 'TBD'}</span></div>
                    <div className="detail-item"><span className="label">Registrations:</span><span className="value">{event.registrationCount || 0}</span></div>
                  </div>
                  <div className="organizer-info"><span>By {event.organizer?.organizerName || "Unknown"}</span></div>
                </div>
                <div className="event-actions">
                  <button className="btn-details" onClick={() => openEventDetail(event)}>View Details</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {noFiltersActive && recommendedEvents.length > 0 && (
        <div className="trending-section">
          <h2>Recommended For You</h2>
          <div className="events-grid">
            {recommendedEvents.map((event) => (
              <div key={event._id} className="event-card recommended-badge">
                <div className="event-type-badge" style={{ backgroundColor: getTypeColor(event.eventType) }}>{getTypeLabel(event.eventType)}</div>
                <div className="event-card-content">
                  <h3 className="event-title">{event.name}</h3>
                  <p className="event-description">{event.description}</p>
                  <div className="event-details">
                    <div className="detail-item"><span className="label">Date:</span><span className="value">{event.startDate ? new Date(event.startDate).toLocaleDateString() : 'TBD'}</span></div>
                    <div className="detail-item"><span className="label">Organizer:</span><span className="value">{event.organizer?.organizerName || "Unknown"}</span></div>
                  </div>
                </div>
                <div className="event-actions">
                  <button className="btn-details" onClick={() => openEventDetail(event)}>View Details</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {filteredEvents.length === 0 ? (
        <div className="no-events"><p>No events found matching your criteria</p></div>
      ) : (
        <>
          <h2 className="all-events-heading">All Events ({filteredEvents.length})</h2>
          <div className="events-grid">
            {filteredEvents.map((event) => (
              <div key={event._id} className="event-card">
                <div className="event-type-badge" style={{ backgroundColor: getTypeColor(event.eventType) }}>{getTypeLabel(event.eventType)}</div>
                <div className="event-card-content">
                  <h3 className="event-title">{event.name}</h3>
                  <p className="event-description">{event.description}</p>
                  <div className="event-details">
                    <div className="detail-item"><span className="label">Date:</span><span className="value">{event.startDate ? new Date(event.startDate).toLocaleDateString() : 'TBD'}</span></div>
                    {event.eventType === "NORMAL" && (
                      <>
                        <div className="detail-item"><span className="label">Spots:</span><span className="value">{Math.max(0, event.registrationLimit - event.registrationCount)} / {event.registrationLimit}</span></div>
                        {event.registrationFee > 0 && <div className="detail-item"><span className="label">Fee:</span><span className="value">Rs.{event.registrationFee}</span></div>}
                      </>
                    )}
                    {event.eventType === "MERCH" && event.merchandiseItems && (
                      <div className="detail-item"><span className="label">Items:</span><span className="value">{event.merchandiseItems.length}</span></div>
                    )}
                  </div>
                  {event.tags && event.tags.length > 0 && (
                    <div className="event-tags">{event.tags.map((tag, idx) => <span key={idx} className="tag">{tag}</span>)}</div>
                  )}
                  <div className="organizer-info"><span>By {event.organizer?.organizerName || "Unknown"}</span></div>
                </div>
                <div className="event-actions">
                  <button className="btn-details" onClick={() => openEventDetail(event)}>View Details</button>
                  {event.eventType === "NORMAL" ? (
                    <button className="btn-register" onClick={() => { openEventDetail(event); }} disabled={!canRegister(event)}>
                      {!canRegister(event) ? getNormalBlockedReason(event) : "Register"}
                    </button>
                  ) : event.eventType === "HACKATHON" ? (
                    <button className="btn-register" style={{ background: '#27ae60' }} onClick={() => window.location.href = '/teams'}>
                      Create/Join Team
                    </button>
                  ) : (
                    <button className="btn-purchase" onClick={() => openPurchaseModal(event)} disabled={!canPurchase(event)}>
                      {!canPurchase(event) ? getMerchBlockedReason(event) : "Purchase"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {showDetailModal && selectedEvent && (
        <div className="modal-overlay" onClick={() => { setShowDetailModal(false); setSelectedEvent(null); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => { setShowDetailModal(false); setSelectedEvent(null); }}>x</button>
            <div className="modal-header">
              <h2>{selectedEvent.name}</h2>
              <div className="modal-badge" style={{ backgroundColor: getTypeColor(selectedEvent.eventType) }}>{getTypeLabel(selectedEvent.eventType)}</div>
            </div>
            <div className="modal-body">
              <p><strong>Description:</strong> {selectedEvent.description || 'No description'}</p>
              <p><strong>Organizer:</strong> {selectedEvent.organizer?.organizerName || "Unknown"}</p>
              <p><strong>Eligibility:</strong> {selectedEvent.eligibility === 'ALL' ? 'Open to All' : selectedEvent.eligibility}</p>
              <div className="details-grid">
                <div><strong>Start:</strong><p>{selectedEvent.startDate ? new Date(selectedEvent.startDate).toLocaleString() : 'TBD'}</p></div>
                <div><strong>End:</strong><p>{selectedEvent.endDate ? new Date(selectedEvent.endDate).toLocaleString() : 'TBD'}</p></div>
                <div><strong>Deadline:</strong><p>{new Date(selectedEvent.registrationDeadline).toLocaleString()}</p></div>
              </div>
              {selectedEvent.eventType === "NORMAL" && (
                <>
                  <div className="details-grid">
                    <div><strong>Capacity:</strong><p>{selectedEvent.registrationLimit}</p></div>
                    <div><strong>Registered:</strong><p>{selectedEvent.registrationCount} / {selectedEvent.registrationLimit}</p></div>
                    {selectedEvent.registrationFee > 0 && <div><strong>Fee:</strong><p>Rs.{selectedEvent.registrationFee}</p></div>}
                  </div>
                  {selectedEvent.customFields && selectedEvent.customFields.length > 0 && (
                    <div style={{ marginTop: '16px' }}>
                      <h3>Registration Form</h3>
                      {selectedEvent.customFields.map(field => (
                        <div key={field.fieldId} style={{ marginBottom: '12px' }}>
                          <label style={{ display: 'block', fontWeight: '600', marginBottom: '4px' }}>
                            {field.fieldName} {field.required && <span style={{ color: 'red' }}>*</span>}
                          </label>
                          {field.fieldType === 'dropdown' ? (
                            <select value={customFieldResponses[field.fieldId] || ''} onChange={e => setCustomFieldResponses({ ...customFieldResponses, [field.fieldId]: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }}>
                              <option value="">Select...</option>
                              {(field.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                          ) : field.fieldType === 'checkbox' ? (
                            <div>{(field.options || []).map(opt => (
                              <label key={opt} style={{ display: 'inline-block', marginRight: '12px' }}>
                                <input type="checkbox" checked={(customFieldResponses[field.fieldId] || '').includes(opt)} onChange={e => {
                                  const current = customFieldResponses[field.fieldId] || '';
                                  const vals = current.split(',').filter(Boolean);
                                  const newVals = e.target.checked ? [...vals, opt] : vals.filter(v => v !== opt);
                                  setCustomFieldResponses({ ...customFieldResponses, [field.fieldId]: newVals.join(',') });
                                }} /> {opt}
                              </label>
                            ))}</div>
                          ) : field.fieldType === 'file' ? (
                            <input type="file" onChange={e => handleCustomFileUpload(field.fieldId, e.target.files?.[0])} style={{ width: '100%' }} />
                          ) : (
                            <input type={field.fieldType === 'email' ? 'email' : field.fieldType === 'phone' ? 'tel' : 'text'} value={customFieldResponses[field.fieldId] || ''} onChange={e => setCustomFieldResponses({ ...customFieldResponses, [field.fieldId]: e.target.value })} placeholder={field.fieldName} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ddd' }} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
              {selectedEvent.eventType === "MERCH" && selectedEvent.merchandiseItems && (
                <>
                  <h3 style={{ marginTop: '16px' }}>Available Merchandise</h3>
                  <div className="merchandise-list">
                    {selectedEvent.merchandiseItems.map((item) => (
                      <div key={item.itemId || item._id || item.name} className="merch-item">
                        <div className="merch-info">
                          <h4>{item.name}</h4>
                          <p>{item.description}</p>
                          <p className="price">Rs.{item.price}</p>
                          {item.sizes?.length > 0 && <p>Sizes: {item.sizes.join(', ')}</p>}
                          {item.colors?.length > 0 && <p>Colors: {item.colors.join(', ')}</p>}
                        </div>
                        <div className="merch-stock">
                          {item.stock > 0 ? <span className="in-stock">{item.stock} in stock</span> : <span className="out-of-stock">Out of stock</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => { setShowDetailModal(false); setSelectedEvent(null); }}>Close</button>
              <button className="btn-details" onClick={() => downloadICS(selectedEvent)} style={{ marginRight: '8px' }}>Download .ics</button>
              <a className="btn-details" href={getGoogleCalendarLink(selectedEvent)} target="_blank" rel="noreferrer" style={{ marginRight: '8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Google Calendar</a>
              <a className="btn-details" href={getOutlookCalendarLink(selectedEvent)} target="_blank" rel="noreferrer" style={{ marginRight: '8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Outlook</a>
              {selectedEvent.eventType === "NORMAL" && (
                <button className="btn-register-modal" onClick={() => handleRegister(selectedEvent._id)} disabled={registering || !canRegister(selectedEvent)}>
                  {registering ? "Registering..." : !canRegister(selectedEvent) ? getNormalBlockedReason(selectedEvent) : "Register"}
                </button>
              )}
              {selectedEvent.eventType === "MERCH" && (
                <button className="btn-purchase-modal" onClick={() => { setShowDetailModal(false); openPurchaseModal(selectedEvent); }} disabled={!canPurchase(selectedEvent)}>
                  {!canPurchase(selectedEvent) ? getMerchBlockedReason(selectedEvent) : "Purchase Now"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showPurchaseModal && selectedEvent && (
        <div className="modal-overlay" onClick={() => { setShowPurchaseModal(false); setSelectedEvent(null); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => { setShowPurchaseModal(false); setSelectedEvent(null); }}>x</button>
            <div className="modal-header">
              <h2>Purchase from {selectedEvent.name}</h2>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>Select Item *</label>
                <select value={purchaseForm.itemName} onChange={e => {
                  const item = selectedEvent.merchandiseItems?.find(i => i.name === e.target.value);
                  setPurchaseForm({ itemName: e.target.value, size: item?.sizes?.[0] || '', color: item?.colors?.[0] || '', quantity: 1 });
                }} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }}>
                  <option value="">Choose an item...</option>
                  {(selectedEvent.merchandiseItems || []).filter(i => i.stock > 0).map(item => (
                    <option key={item.name} value={item.name}>{item.name} - Rs.{item.price} ({item.stock} in stock)</option>
                  ))}
                </select>
              </div>
              {purchaseForm.itemName && (() => {
                const item = selectedEvent.merchandiseItems?.find(i => i.name === purchaseForm.itemName);
                if (!item) return null;
                return (
                  <>
                    {item.sizes?.length > 0 && (
                      <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>Size</label>
                        <select value={purchaseForm.size} onChange={e => setPurchaseForm({ ...purchaseForm, size: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }}>
                          {item.sizes.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    )}
                    {item.colors?.length > 0 && (
                      <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>Color</label>
                        <select value={purchaseForm.color} onChange={e => setPurchaseForm({ ...purchaseForm, color: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }}>
                          {item.colors.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    )}
                    <div style={{ marginBottom: '16px' }}>
                      <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>Quantity (max {Math.min(item.stock, item.purchaseLimitPerParticipant || 10)})</label>
                      <input type="number" min={1} max={Math.min(item.stock, item.purchaseLimitPerParticipant || 10)} value={purchaseForm.quantity} onChange={e => setPurchaseForm({ ...purchaseForm, quantity: parseInt(e.target.value) || 1 })} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }} />
                    </div>
                    <div style={{ padding: '12px', background: '#f0f0f0', borderRadius: '6px', marginBottom: '16px' }}>
                      <strong>Total: Rs.{item.price * purchaseForm.quantity}</strong>
                    </div>
                    <div style={{ marginBottom: '16px' }}>
                      <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px' }}>Payment Proof (screenshot) *</label>
                      <input type="file" accept="image/*" onChange={handlePaymentProofUpload} style={{ width: '100%' }} />
                      {paymentProof && <img src={paymentProof} alt="proof" style={{ maxWidth: '200px', maxHeight: '150px', marginTop: '8px', borderRadius: '6px', border: '1px solid #ddd' }} />}
                      <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '4px' }}>Upload a screenshot of your payment. Order will be pending until organizer approves.</p>
                    </div>
                  </>
                );
              })()}
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => { setShowPurchaseModal(false); setSelectedEvent(null); }}>Cancel</button>
              <button className="btn-register-modal" onClick={handlePurchase} disabled={purchasing || !purchaseForm.itemName} style={{ background: '#f093fb' }}>
                {purchasing ? "Processing..." : "Confirm Purchase"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Events;
