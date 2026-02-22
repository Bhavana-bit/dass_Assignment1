(function(){
  // Backend URL resolver
  window.__BACKEND_URL__ = window.__BACKEND_URL__ || (window.FRONTEND_URL ? window.FRONTEND_URL.replace(window.location.origin, '') : null);
  window.API_BASE = window.__BACKEND_URL__ || (window.location.hostname === 'localhost' ? 'http://localhost:5000' : '');

  const originalFetch = window.fetch.bind(window);
  window.fetch = function(input, init) {
    try {
      if (typeof input === 'string') {
        if (input.includes('http://localhost:5000')) {
          input = input.replace(/http:\/\/localhost:5000/g, window.API_BASE);
        }
      } else if (input && input.url && typeof input.url === 'string') {
        if (input.url.includes('http://localhost:5000')) {
          input = new Request(input.url.replace(/http:\/\/localhost:5000/g, window.API_BASE), input);
        }
      }
    } catch (e) {
      console.error('fetch-proxy rewrite error', e);
    }
    return originalFetch(input, init);
  };
})();
