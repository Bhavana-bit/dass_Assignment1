import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../services/authService';
import { Container, Card, Input, Select, Button, Alert } from './UI';

const Register = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    contactNumber: '',
    collegeOrOrgName: '',
    participanttype: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const { email, password, firstName, lastName, contactNumber, collegeOrOrgName, participanttype } = formData;

      if (!email || !password || !firstName || !lastName || !contactNumber || !collegeOrOrgName || !participanttype) {
        setError('All fields are required');
        setLoading(false);
        return;
      }

      // 4.1.1: IIIT participants - email domain validation mandatory (client-side for UX; server enforces)
      if (participanttype === 'IIIT') {
        const allowed = (process.env.REACT_APP_IIIT_EMAIL_DOMAINS || 'iiit.ac.in').split(',').map(s => s.trim().toLowerCase());
        const domain = (email.split('@')[1] || '').toLowerCase();
        if (!domain || !allowed.includes(domain)) {
          setError(`IIIT registration requires an IIIT-issued email domain: ${allowed.join(', ')}`);
          setLoading(false);
          return;
        }
      }
      // 4.1.1: Non-IIIT participants use standard email and password

      await authService.register(email, password, participanttype, {
        firstName,
        lastName,
        contactNumber,
        collegeOrOrgName
      });
      setSuccess('Registration successful! Redirecting to login...');
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container>
      <Card className="mt-20">
        <h2 style={{ textAlign: 'center', marginBottom: '30px', color: '#333' }}>Register</h2>
        {error && <Alert type="error" message={error} />}
        {success && <Alert type="success" message={success} />}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <Input type="email" name="email" placeholder="Enter your email" value={formData.email} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <Input type="password" name="password" placeholder="Enter your password" value={formData.password} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>First Name</label>
            <Input type="text" name="firstName" placeholder="Enter your first name" value={formData.firstName} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Last Name</label>
            <Input type="text" name="lastName" placeholder="Enter your last name" value={formData.lastName} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Contact Number</label>
            <Input type="tel" name="contactNumber" placeholder="Enter your contact number" value={formData.contactNumber} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>College / Organization Name</label>
            <Input type="text" name="collegeOrOrgName" placeholder="Enter your college or organization name" value={formData.collegeOrOrgName} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Participant Type</label>
            <Select name="participanttype" options={[{ value: '', label: 'Select Participant Type' }, { value: 'IIIT', label: 'IIIT Student' }, { value: 'NONIIIT', label: 'Non-IIIT Participant' }]} value={formData.participanttype} onChange={handleChange} required />
          </div>
          <Button type="submit" disabled={loading}>{loading ? 'Registering...' : 'Register'}</Button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '20px', color: '#666' }}>
          Already have an account? <Link to="/login" className="link">Login here</Link>
        </p>
      </Card>
    </Container>
  );
};

export default Register;
