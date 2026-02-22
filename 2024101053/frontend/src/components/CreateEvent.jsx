import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/authService';
import { Container, Card, Alert } from './UI';
import '../styles/CreateEvent.css';

const CreateEvent = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '', description: '', registrationDeadline: '', startDate: '', endDate: '',
    registrationLimit: 100, registrationFee: 0, eventType: 'NORMAL', eligibility: 'ALL',
    status: 'DRAFT', tags: '', teamMinSize: 2, teamMaxSize: 4
  });
  const [customFields, setCustomFields] = useState([]);
  const [merchandiseItems, setMerchandiseItems] = useState([]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: name === 'registrationLimit' || name === 'registrationFee' ? (value === '' ? '' : Number(value)) : value }));
  };

  const addField = () => {
    setCustomFields(prev => [...prev, { fieldId: `field_${Date.now()}_${prev.length + 1}`, fieldName: '', fieldType: 'text', required: false, optionsText: '' }]);
  };
  const updateField = (index, patch) => setCustomFields(prev => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  const removeField = (index) => setCustomFields(prev => prev.filter((_, i) => i !== index));
  const moveField = (index, direction) => {
    setCustomFields(prev => {
      const next = [...prev]; const newIndex = index + direction;
      if (newIndex < 0 || newIndex >= next.length) return prev;
      const [item] = next.splice(index, 1); next.splice(newIndex, 0, item); return next;
    });
  };

  const addMerchItem = () => {
    setMerchandiseItems(prev => [...prev, { itemId: `merch_${Date.now()}`, name: '', description: '', price: 0, sizes: '', colors: '', stock: 0, purchaseLimitPerParticipant: 10 }]);
  };
  const updateMerchItem = (index, patch) => setMerchandiseItems(prev => prev.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  const removeMerchItem = (index) => setMerchandiseItems(prev => prev.filter((_, i) => i !== index));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.registrationDeadline) { setError('Name and Registration Deadline are required.'); return; }
    if (form.eventType === 'MERCH' && merchandiseItems.length === 0) { setError('Add at least one merchandise item.'); return; }
    try {
      setLoading(true);
      const payload = {
        name: form.name, description: form.description || undefined,
        registrationDeadline: new Date(form.registrationDeadline).toISOString(),
        startDate: form.startDate ? new Date(form.startDate).toISOString() : undefined,
        endDate: form.endDate ? new Date(form.endDate).toISOString() : undefined,
        registrationLimit: form.registrationLimit || 100,
        registrationFee: form.registrationFee || 0,
        eventType: form.eventType || 'NORMAL',
        eligibility: form.eligibility || 'ALL',
        status: form.status || 'DRAFT',
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        teamMinSize: form.eventType === 'HACKATHON' ? Number(form.teamMinSize) || 2 : undefined,
        teamMaxSize: form.eventType === 'HACKATHON' ? Number(form.teamMaxSize) || 4 : undefined,
        customFields: customFields.map(f => ({
          fieldId: f.fieldId, fieldName: f.fieldName, fieldType: f.fieldType, required: !!f.required,
          options: (f.fieldType === 'dropdown' || f.fieldType === 'checkbox') ? (f.optionsText || '').split(',').map(o => o.trim()).filter(Boolean) : []
        })),
        merchandiseItems: form.eventType === 'MERCH' ? merchandiseItems.map(m => ({
          itemId: m.itemId, name: m.name, description: m.description, price: Number(m.price) || 0,
          sizes: m.sizes ? m.sizes.split(',').map(s => s.trim()).filter(Boolean) : [],
          colors: m.colors ? m.colors.split(',').map(c => c.trim()).filter(Boolean) : [],
          stock: Number(m.stock) || 0, purchaseLimitPerParticipant: Number(m.purchaseLimitPerParticipant) || 10
        })) : []
      };
      await api.post('/events', payload);
      navigate('/organizer');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container>
      <Card className="create-event-card mt-20">
        <h1>Create Event</h1>
        {error && <Alert type="error" message={error} />}
        <form onSubmit={handleSubmit} className="create-event-form">
          <div className="form-row"><label>Event Name *</label><input name="name" value={form.name} onChange={handleChange} required placeholder="Event name" /></div>
          <div className="form-row"><label>Description</label><textarea name="description" value={form.description} onChange={handleChange} placeholder="Description" rows={3} /></div>
          <div className="form-row"><label>Registration Deadline *</label><input name="registrationDeadline" type="datetime-local" value={form.registrationDeadline} onChange={handleChange} required /></div>
          <div className="form-row two-cols">
            <div><label>Start Date</label><input name="startDate" type="datetime-local" value={form.startDate} onChange={handleChange} /></div>
            <div><label>End Date</label><input name="endDate" type="datetime-local" value={form.endDate} onChange={handleChange} /></div>
          </div>
          <div className="form-row two-cols">
            <div><label>Registration Limit</label><input name="registrationLimit" type="number" min={1} value={form.registrationLimit} onChange={handleChange} /></div>
            <div><label>Registration Fee (Rs.)</label><input name="registrationFee" type="number" min={0} step={0.01} value={form.registrationFee} onChange={handleChange} /></div>
          </div>
          <div className="form-row two-cols">
            <div>
              <label>Event Type</label>
              <select name="eventType" value={form.eventType} onChange={handleChange}>
                <option value="NORMAL">Normal</option><option value="MERCH">Merchandise</option><option value="HACKATHON">Hackathon (Team)</option>
              </select>
            </div>
            <div>
              <label>Eligibility</label>
              <select name="eligibility" value={form.eligibility} onChange={handleChange}>
                <option value="ALL">Open to All</option><option value="IIIT">IIIT Students Only</option><option value="NONIIIT">Non-IIIT Only</option>
              </select>
            </div>
          </div>
          <div className="form-row two-cols">
            <div>
              <label>Status</label>
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option>
              </select>
            </div>
            <div><label>Tags (comma separated)</label><input name="tags" value={form.tags} onChange={handleChange} placeholder="e.g. Programming, AI, Workshop" /></div>
          </div>

          {form.eventType === 'HACKATHON' && (
            <div className="form-row two-cols" style={{ background: '#e8f5e9', padding: '16px', borderRadius: '8px', marginBottom: '12px' }}>
              <div><label>Min Team Size</label><input name="teamMinSize" type="number" min={2} max={10} value={form.teamMinSize} onChange={handleChange} /></div>
              <div><label>Max Team Size</label><input name="teamMaxSize" type="number" min={2} max={10} value={form.teamMaxSize} onChange={handleChange} /></div>
            </div>
          )}

          {form.eventType === 'MERCH' && (
            <div className="form-row">
              <h2 className="form-builder-title">Merchandise Items</h2>
              <p className="form-builder-subtitle">Add items for sale: T-shirts, hoodies, kits, etc.</p>
              {merchandiseItems.map((item, index) => (
                <div key={item.itemId} className="custom-field-row" style={{ background: '#f9f0ff', marginBottom: '12px' }}>
                  <div className="field-main">
                    <div><label>Item Name *</label><input type="text" value={item.name} onChange={e => updateMerchItem(index, { name: e.target.value })} placeholder="T-shirt" /></div>
                    <div><label>Price (Rs.) *</label><input type="number" min={0} value={item.price} onChange={e => updateMerchItem(index, { price: e.target.value })} /></div>
                    <div><label>Stock *</label><input type="number" min={0} value={item.stock} onChange={e => updateMerchItem(index, { stock: e.target.value })} /></div>
                  </div>
                  <div className="field-main" style={{ marginTop: '8px' }}>
                    <div><label>Description</label><input type="text" value={item.description} onChange={e => updateMerchItem(index, { description: e.target.value })} placeholder="Item description" /></div>
                    <div><label>Sizes (comma sep)</label><input type="text" value={item.sizes} onChange={e => updateMerchItem(index, { sizes: e.target.value })} placeholder="S, M, L, XL" /></div>
                    <div><label>Colors (comma sep)</label><input type="text" value={item.colors} onChange={e => updateMerchItem(index, { colors: e.target.value })} placeholder="Black, White, Blue" /></div>
                  </div>
                  <div className="field-main" style={{ marginTop: '8px' }}>
                    <div><label>Purchase Limit / Participant</label><input type="number" min={1} value={item.purchaseLimitPerParticipant} onChange={e => updateMerchItem(index, { purchaseLimitPerParticipant: e.target.value })} /></div>
                  </div>
                  <div className="field-actions"><button type="button" className="btn-secondary" onClick={() => removeMerchItem(index)}>Remove</button></div>
                </div>
              ))}
              <button type="button" className="btn-primary add-field-btn" onClick={addMerchItem}>+ Add Merchandise Item</button>
            </div>
          )}

          {form.eventType === 'NORMAL' && (
            <div className="form-row">
              <h2 className="form-builder-title">Custom Registration Form</h2>
              <p className="form-builder-subtitle">Define additional fields for participants. Forms lock after first registration.</p>
              {customFields.length === 0 && <p className="form-builder-empty">No custom fields yet.</p>}
              {customFields.map((field, index) => (
                <div key={field.fieldId} className="custom-field-row">
                  <div className="field-main">
                    <div><label>Field Label</label><input type="text" value={field.fieldName} onChange={e => updateField(index, { fieldName: e.target.value })} placeholder="e.g. Team Name" /></div>
                    <div>
                      <label>Type</label>
                      <select value={field.fieldType} onChange={e => updateField(index, { fieldType: e.target.value })}>
                        <option value="text">Text</option><option value="email">Email</option><option value="phone">Phone</option>
                        <option value="dropdown">Dropdown</option><option value="checkbox">Checkbox</option><option value="file">File upload</option>
                      </select>
                    </div>
                    <div className="required-toggle"><label><input type="checkbox" checked={field.required} onChange={e => updateField(index, { required: e.target.checked })} /> Required</label></div>
                  </div>
                  {(field.fieldType === 'dropdown' || field.fieldType === 'checkbox') && (
                    <div className="field-options"><label>Options (comma separated)</label><input type="text" value={field.optionsText} onChange={e => updateField(index, { optionsText: e.target.value })} placeholder="Beginner, Intermediate, Advanced" /></div>
                  )}
                  <div className="field-actions">
                    <button type="button" className="btn-secondary" onClick={() => moveField(index, -1)} disabled={index === 0}>Up</button>
                    <button type="button" className="btn-secondary" onClick={() => moveField(index, 1)} disabled={index === customFields.length - 1}>Down</button>
                    <button type="button" className="btn-secondary" onClick={() => removeField(index)}>Remove</button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn-primary add-field-btn" onClick={addField}>+ Add Field</button>
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={() => navigate('/organizer')}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Creating...' : 'Create Event'}</button>
          </div>
        </form>
      </Card>
    </Container>
  );
};

export default CreateEvent;
