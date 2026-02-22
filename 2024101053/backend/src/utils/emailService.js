/**
 * Email Service - Section 9.5: Event Registration Workflows
 * Sends ticket confirmations via email for normal and merchandise events
 */
const nodemailer = require('nodemailer');

// Create a test email transporter (uses Ethereal Email for development)
let transporter = null;

const initializeTransporter = async () => {
  if (transporter) return transporter;
  
  try {
    // For production, use actual email service credentials from env variables
    if (process.env.EMAIL_SERVICE === 'gmail') {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });
    } else if (process.env.EMAIL_HOST) {
      transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT || 587,
        secure: process.env.EMAIL_SECURE === 'true',
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });
    } else {
      // Development: use Ethereal Email (test service)
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
    }
  } catch (err) {
    console.error('Error initializing email transporter:', err.message);
  }
  
  return transporter;
};

/**
 * Send ticket confirmation email for normal event registration
 * @param {Object} ticket - Ticket object with ticketId, qrCode, eventName
 * @param {string} participantEmail - Recipient email
 * @param {Object} event - Event details
 */
const sendNormalEventTicket = async (ticket, participantEmail, event) => {
  try {
    const mail = await initializeTransporter();
    if (!mail) {
      console.warn('Email service not configured, logging ticket details instead');
      console.log(`[EMAIL] Normal Event Ticket for ${participantEmail}:`, {
        ticketId: ticket.ticketId,
        event: event.name,
        date: event.startDate
      });
      return;
    }

    const htmlContent = `
      <h2>Event Registration Confirmation</h2>
      <p>Dear Participant,</p>
      <p>Your registration for <strong>${event.name}</strong> has been confirmed!</p>
      
      <h3>Event Details:</h3>
      <ul>
        <li><strong>Event:</strong> ${event.name}</li>
        <li><strong>Organizer:</strong> ${event.organizer?.organizerName || 'TBD'}</li>
        <li><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</li>
        <li><strong>Time:</strong> ${new Date(event.startDate).toLocaleTimeString()}</li>
      </ul>
      
      <h3>Your Ticket ID:</h3>
      <p><strong>${ticket.ticketId}</strong></p>
      
      <p>Please keep this ticket ID for reference. You can scan the QR code at the event venue.</p>
      <p>Best regards,<br/>Event Management System</p>
    `;

    await mail.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@eventms.in',
      to: participantEmail,
      subject: `Registration Confirmation: ${event.name}`,
      html: htmlContent
    });

    console.log(`✓ Ticket email sent to ${participantEmail}`);
  } catch (err) {
    console.error('Error sending normal event ticket email:', err.message);
    // Don't throw - email failure shouldn't block registration
  }
};

/**
 * Send purchase confirmation email for merchandise event
 * @param {Object} purchase - Merchandise purchase details
 * @param {string} participantEmail - Recipient email
 * @param {Object} event - Event details
 * @param {Object} ticket - Generated ticket with QR
 */
const sendMerchandisePurchaseConfirmation = async (purchase, participantEmail, event, ticket) => {
  try {
    const mail = await initializeTransporter();
    if (!mail) {
      console.warn('Email service not configured, logging purchase details instead');
      console.log(`[EMAIL] Merchandise Purchase for ${participantEmail}:`, {
        receiptId: purchase.receiptId,
        event: event.name,
        item: purchase.merchandiseItem.name,
        totalPrice: purchase.merchandiseItem.totalPrice
      });
      return;
    }

    const htmlContent = `
      <h2>Purchase Confirmation</h2>
      <p>Dear Participant,</p>
      <p>Your purchase for <strong>${event.name}</strong> has been confirmed!</p>
      
      <h3>Purchase Details:</h3>
      <ul>
        <li><strong>Event:</strong> ${event.name}</li>
        <li><strong>Item:</strong> ${purchase.merchandiseItem.name}</li>
        <li><strong>Size:</strong> ${purchase.merchandiseItem.size || 'N/A'}</li>
        <li><strong>Color:</strong> ${purchase.merchandiseItem.color || 'N/A'}</li>
        <li><strong>Quantity:</strong> ${purchase.merchandiseItem.quantity}</li>
        <li><strong>Unit Price:</strong> ₹${purchase.merchandiseItem.unitPrice}</li>
        <li><strong>Total Price:</strong> ₹${purchase.merchandiseItem.totalPrice}</li>
      </ul>
      
      <h3>Receipt ID:</h3>
      <p><strong>${purchase.receiptId}</strong></p>
      
      <h3>Ticket ID:</h3>
      <p><strong>${ticket.ticketId}</strong></p>
      
      <p>Please keep these IDs for pickup at the event. You can scan the QR code at the merchandise counter.</p>
      <p>Best regards,<br/>Event Management System</p>
    `;

    await mail.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@eventms.in',
      to: participantEmail,
      subject: `Purchase Confirmation: ${event.name}`,
      html: htmlContent
    });

    console.log(`✓ Purchase confirmation email sent to ${participantEmail}`);
  } catch (err) {
    console.error('Error sending merchandise purchase email:', err.message);
    // Don't throw - email failure shouldn't block purchase
  }
};

module.exports = {
  sendNormalEventTicket,
  sendMerchandisePurchaseConfirmation,
  initializeTransporter
};
