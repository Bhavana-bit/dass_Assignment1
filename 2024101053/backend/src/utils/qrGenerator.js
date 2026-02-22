const crypto = require("crypto");

// Generate unique QR code data (in real app, use qrcode library)
function generateQRCode(ticketId, participantEmail, eventName) {
  const data = `TICKET:${ticketId}|EVENT:${eventName}|USER:${participantEmail}|TIME:${Date.now()}`;
  const hash = crypto.createHash("sha256").update(data).digest("hex");
  return hash.substring(0, 20).toUpperCase();
}

// Generate unique ticket ID
function generateTicketId(eventId, participantId) {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `TKT-${eventId.toString().slice(-6)}-${participantId.toString().slice(-6)}-${timestamp}${random}`.toUpperCase();
}

module.exports = {
  generateQRCode,
  generateTicketId
};
