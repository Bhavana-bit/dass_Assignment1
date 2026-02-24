import React from 'react';
import './index.css';

export const Container = ({ children, className = "" }) => (
  <div className={`container ${className}`.trim()}>{children}</div>
);

export const Header = ({ children }) => (
  <div className="header">{children}</div>
);

export const Button = ({ onClick, className, children, type = 'button', disabled }) => (
  <button type={type} onClick={onClick} className={`btn ${className || ''}`} disabled={disabled}>
    {children}
  </button>
);

export const Input = ({ type = 'text', name, placeholder, value, onChange, required }) => (
  <input type={type} name={name} placeholder={placeholder} value={value} onChange={onChange} required={required} className="input" />
);

export const Select = ({ name, options, value, onChange, required }) => (
  <select name={name} value={value} onChange={onChange} required={required} className="select">
    {options.map((opt) => (
      <option key={opt.value} value={opt.value}>{opt.label}</option>
    ))}
  </select>
);

export const Card = ({ children, className }) => (
  <div className={`card ${className || ''}`}>{children}</div>
);

export const Alert = ({ type, message }) => (
  <div className={`alert alert-${type}`}>{message}</div>
);
