/**
 * Login - Section 4: Authentication & Security
 * 4.1: Participant (IIIT/Non-IIIT), Organizer (Admin-provisioned), Admin (backend-provisioned)
 * 4.3: On successful login, redirect to respective Dashboard
 * Integration: Redirect new participants to onboarding preferences
 */
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../services/authService';
import { Container, Card, Input, Button, Alert } from './UI';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const eTrim = (email || '').trim();
      const pVal = password || '';

      if (!eTrim || !pVal) {
        setError('Email and password are required');
        setLoading(false);
        return;
      }

      const { data } = await authService.login(eTrim, pVal);

      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.role);
      localStorage.setItem('userId', data.userId);
      localStorage.setItem('email', data.email);

      // 4.3: Redirect to respective Dashboard on successful login
      // For new participants without preferences, redirect to onboarding
      if (data.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (data.role === 'organizer') {
        navigate('/organizer', { replace: true });
      } else {
        // Check if participant has set preferences
        // If not (no interests), suggest onboarding preferences
        if (data.needsOnboarding) {
          navigate('/onboarding-preferences', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Login failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container>
      <Card className="mt-20">
        <h2 style={{ textAlign: 'center', marginBottom: '30px', color: '#333' }}>Login</h2>
        {error && <Alert type="error" message={error} />}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email">Email</label>
            <Input
              type="email"
              id="login-email"
              name="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={loading}
            />
          </div>
          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <Input
              type="password"
              id="login-password"
              name="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              disabled={loading}
            />
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </Button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '20px', color: '#666' }}>
          Don't have an account? <Link to="/register" className="link">Register here</Link>
        </p>
      </Card>
    </Container>
  );
};

export default Login;
