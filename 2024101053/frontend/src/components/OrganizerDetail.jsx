import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/authService';
import { Container, Card, Alert } from './UI';
import '../styles/OrganizerDetail.css';

const OrganizerDetail = () => {
  const { organizerId } = useParams();
  const [organizer, setOrganizer] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [orgRes, eventsRes, profileRes] = await Promise.all([
          api.get(`/auth/organizers/${organizerId}`),
          api.get(`/events/organizer/${organizerId}`),
          api.get('/auth/profile')
        ]);
        setOrganizer(orgRes.data.organizer);
        setUpcomingEvents(eventsRes.data.upcomingEvents || []);
        setPastEvents(eventsRes.data.pastEvents || []);
        const followedIds = (profileRes.data?.user?.followingOrganizers || []).map(id => typeof id === 'object' ? id._id : id);
        setFollowing(followedIds.includes(organizerId));
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load organizer details');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [organizerId]);

  const handleFollow = async () => {
    try {
      await api.post(`/auth/organizers/${organizerId}/follow`);
      setFollowing(true);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to follow');
    }
  };

  const handleUnfollow = async () => {
    try {
      await api.post(`/auth/organizers/${organizerId}/unfollow`);
      setFollowing(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to unfollow');
    }
  };

  if (loading) return <Container><Card className="mt-20 text-center"><p>Loading...</p></Card></Container>;
  const eventTypeLabel = (type) => {
    if (type === 'MERCH') return 'Merchandise';
    if (type === 'HACKATHON') return 'Hackathon';
    return 'Normal';
  };

  return (
    <Container>
      <Card className="mt-20">
        <Link to="/organizers" style={{ display: 'inline-block', marginBottom: '16px', color: '#667eea' }}>Back to Clubs</Link>
        {error && <Alert type="error" message={error} />}
        {organizer && (
          <div className="organizer-detail">
            <div className="organizer-detail-header">
              <div>
                <h1>{organizer.organizerName || organizer.email}</h1>
                <p className="organizer-category">{organizer.organizerCategory || 'Club'}</p>
              </div>
              <button className={`btn-follow-detail ${following ? 'following' : ''}`} onClick={following ? handleUnfollow : handleFollow}>
                {following ? 'Following' : '+ Follow'}
              </button>
            </div>
            {organizer.organizerDescription && <p className="organizer-description">{organizer.organizerDescription}</p>}
            {organizer.contactEmail && <p className="contact-info">Contact: <a href={`mailto:${organizer.contactEmail}`}>{organizer.contactEmail}</a></p>}

            <div className="events-section">
              <h2>Upcoming Events ({upcomingEvents.length})</h2>
              {upcomingEvents.length === 0 ? <p className="empty-msg">No upcoming events</p> : (
                <div className="events-list-detail">
                  {upcomingEvents.map(ev => (
                    <div key={ev._id} className="event-item-detail">
                      <h3>{ev.name}</h3>
                      <p>{ev.description}</p>
                      <div className="event-meta-detail">
                        <span>{eventTypeLabel(ev.eventType)}</span>
                        <span>{ev.startDate ? new Date(ev.startDate).toLocaleDateString() : 'TBD'}</span>
                        {ev.registrationFee > 0 && <span>Rs.{ev.registrationFee}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="events-section">
              <h2>Past Events ({pastEvents.length})</h2>
              {pastEvents.length === 0 ? <p className="empty-msg">No past events</p> : (
                <div className="events-list-detail">
                  {pastEvents.map(ev => (
                    <div key={ev._id} className="event-item-detail past">
                      <h3>{ev.name}</h3>
                      <div className="event-meta-detail">
                        <span>{eventTypeLabel(ev.eventType)}</span>
                        <span>{ev.startDate ? new Date(ev.startDate).toLocaleDateString() : 'TBD'}</span>
                        <span className="status-past">{ev.status || 'Past'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </Container>
  );
};

export default OrganizerDetail;
