/**
 * Email Service - Section 9.5: Event Registration Workflows
 * Sends ticket confirmations via email for normal and merchandise events
 */
const nodemailer = require("nodemailer");

let transporter = null;
let transporterInitAttempted = false;

const hasSmtpConfig = () =>
  Boolean(
    (process.env.EMAIL_SERVICE === "gmail" && process.env.EMAIL_USER && process.env.EMAIL_PASS) ||
      (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS)
  );

const buildTransportConfig = () => {
  if (process.env.EMAIL_SERVICE === "gmail") {
    return {
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      },
      connectionTimeout: Number(process.env.EMAIL_CONNECTION_TIMEOUT_MS || 8000),
      greetingTimeout: Number(process.env.EMAIL_GREETING_TIMEOUT_MS || 8000),
      socketTimeout: Number(process.env.EMAIL_SOCKET_TIMEOUT_MS || 12000)
    };
  }

  return {
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT || 587),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    connectionTimeout: Number(process.env.EMAIL_CONNECTION_TIMEOUT_MS || 8000),
    greetingTimeout: Number(process.env.EMAIL_GREETING_TIMEOUT_MS || 8000),
    socketTimeout: Number(process.env.EMAIL_SOCKET_TIMEOUT_MS || 12000)
  };
};

const initializeTransporter = async () => {
  if (transporter) return transporter;
  if (transporterInitAttempted) return null;
  transporterInitAttempted = true;

  if (process.env.EMAIL_DISABLED === "true" || !hasSmtpConfig()) {
    console.warn(
      "[email] Email transporter not configured. Set EMAIL_SERVICE/EMAIL_HOST + EMAIL_USER + EMAIL_PASS to enable email delivery."
    );
    return null;
  }

  try {
    transporter = nodemailer.createTransport(buildTransportConfig());
    await transporter.verify();
    console.log("[email] SMTP transporter verified successfully.");
    return transporter;
  } catch (err) {
    console.error("[email] Failed to initialize transporter:", err.message);
    transporter = null;
    return null;
  }
};

const sendMailSafely = async (mailOptions, fallbackLogPayload) => {
  console.log(
    `[email] attempt type=${fallbackLogPayload?.type || "unknown"} to=${mailOptions?.to || "unknown"}`
  );
  const mail = await initializeTransporter();
  if (!mail) {
    console.log("[EMAIL_FALLBACK]", fallbackLogPayload);
    return { delivered: false, error: "email_not_configured" };
  }

  try {
    await mail.sendMail(mailOptions);
    console.log(
      `[email] delivered type=${fallbackLogPayload?.type || "unknown"} to=${mailOptions?.to || "unknown"}`
    );
    return { delivered: true };
  } catch (err) {
    console.error(
      `[email] failed type=${fallbackLogPayload?.type || "unknown"} to=${mailOptions?.to || "unknown"}:`,
      err.message
    );
    return { delivered: false, error: err.message };
  }
};

/**
 * Send ticket confirmation email for normal event registration
 * @param {Object} ticket - Ticket object with ticketId, qrCode, eventName
 * @param {string} participantEmail - Recipient email
 * @param {Object} event - Event details
 */
const sendNormalEventTicket = async (ticket, participantEmail, event) => {
  const htmlContent = `
    <h2>Event Registration Confirmation</h2>
    <p>Dear Participant,</p>
    <p>Your registration for <strong>${event.name}</strong> has been confirmed!</p>
    
    <h3>Event Details:</h3>
    <ul>
      <li><strong>Event:</strong> ${event.name}</li>
      <li><strong>Organizer:</strong> ${event.organizer?.organizerName || "TBD"}</li>
      <li><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</li>
      <li><strong>Time:</strong> ${new Date(event.startDate).toLocaleTimeString()}</li>
    </ul>
    
    <h3>Your Ticket ID:</h3>
    <p><strong>${ticket.ticketId}</strong></p>
    
    <p>Please keep this ticket ID for reference. You can scan the QR code at the event venue.</p>
    <p>Best regards,<br/>Event Management System</p>
  `;

  const result = await sendMailSafely(
    {
      from: process.env.EMAIL_FROM || "noreply@eventms.in",
      to: participantEmail,
      subject: `Registration Confirmation: ${event.name}`,
      html: htmlContent
    },
    {
      type: "normal_event_ticket",
      participantEmail,
      ticketId: ticket.ticketId,
      event: event.name,
      date: event.startDate
    }
  );

  if (result.delivered) {
    console.log(`✓ Ticket email sent to ${participantEmail}`);
  }
  return result;
};

/**
 * Send purchase confirmation email for merchandise event
 * @param {Object} purchase - Merchandise purchase details
 * @param {string} participantEmail - Recipient email
 * @param {Object} event - Event details
 * @param {Object} ticket - Generated ticket with QR
 */
const sendMerchandisePurchaseConfirmation = async (purchase, participantEmail, event, ticket) => {
  const htmlContent = `
    <h2>Purchase Confirmation</h2>
    <p>Dear Participant,</p>
    <p>Your purchase for <strong>${event.name}</strong> has been confirmed!</p>
    
    <h3>Purchase Details:</h3>
    <ul>
      <li><strong>Event:</strong> ${event.name}</li>
      <li><strong>Item:</strong> ${purchase.merchandiseItem.name}</li>
      <li><strong>Size:</strong> ${purchase.merchandiseItem.size || "N/A"}</li>
      <li><strong>Color:</strong> ${purchase.merchandiseItem.color || "N/A"}</li>
      <li><strong>Quantity:</strong> ${purchase.merchandiseItem.quantity}</li>
      <li><strong>Unit Price:</strong> Rs.${purchase.merchandiseItem.unitPrice}</li>
      <li><strong>Total Price:</strong> Rs.${purchase.merchandiseItem.totalPrice}</li>
    </ul>
    
    <h3>Receipt ID:</h3>
    <p><strong>${purchase.receiptId}</strong></p>
    
    <h3>Ticket ID:</h3>
    <p><strong>${ticket.ticketId}</strong></p>
    
    <p>Please keep these IDs for pickup at the event. You can scan the QR code at the merchandise counter.</p>
    <p>Best regards,<br/>Event Management System</p>
  `;

  const result = await sendMailSafely(
    {
      from: process.env.EMAIL_FROM || "noreply@eventms.in",
      to: participantEmail,
      subject: `Purchase Confirmation: ${event.name}`,
      html: htmlContent
    },
    {
      type: "merchandise_purchase_confirmation",
      participantEmail,
      receiptId: purchase.receiptId,
      ticketId: ticket.ticketId,
      event: event.name,
      item: purchase.merchandiseItem.name,
      totalPrice: purchase.merchandiseItem.totalPrice
    }
  );

  if (result.delivered) {
    console.log(`✓ Purchase confirmation email sent to ${participantEmail}`);
  }
  return result;
};

module.exports = {
  sendNormalEventTicket,
  sendMerchandisePurchaseConfirmation,
  initializeTransporter
};
