import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/authService';
import { Container, Card, Alert } from './UI';
import '../styles/OngoingEvents.css';

const OngoingEvents = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { fetchEvents(); }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await api.get('/events/organizer-dashboard/events');
      const all = res.data.events || [];
      const now = new Date();
      const ongoing = all.filter(e => {
        if (e.status === 'ONGOING') return true;
        if (e.status === 'PUBLISHED' && e.startDate) {
          const start = new Date(e.startDate);
          const end = e.endDate ? new Date(e.endDate) : null;
          return start <= now && (!end || end >= now);
        }
        return false;
      });
      setEvents(ongoing);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Container><Card className="ongoing-card mt-20"><p className="loading-state">Loading...</p></Card></Container>;
  const eventTypeLabel = (type) => {
    if (type === 'MERCH') return 'Merchandise';
    if (type === 'HACKATHON') return 'Hackathon';
    return 'Normal';
  };

  return (
    <Container>
      <Card className="ongoing-card mt-20">
        <h1>Ongoing Events</h1>
        {error && <Alert type="error" message={error} />}
        {events.length === 0 ? <p className="empty-state">No ongoing events.</p> : (
          <ul className="ongoing-list">
            {events.map(ev => (
              <li key={ev._id} className="ongoing-item">
                <Link to={`/organizer/event/${ev._id}`} className="ongoing-link">
                  <strong>{ev.name}</strong>
                  <span className="meta">{eventTypeLabel(ev.eventType)} - {ev.status}</span>
                  <span className="meta">{ev.registrationCount || 0} registered</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to="/organizer" className="back-link">Back to Dashboard</Link>
      </Card>
    </Container>
  );
};

export default OngoingEvents;
