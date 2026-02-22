// API Configuration for both development and production
const API_BASE_URL = window.location.hostname === 'localhost' 
  ? 'http://localhost:5000' 
  : (window.API_BASE_URL || '');

// Function to get API endpoint
function getAPIEndpoint(path) {
  return `${API_BASE_URL}${path}`;
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { API_BASE_URL, getAPIEndpoint };
}
