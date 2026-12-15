import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { initializeFreshDemo } from './services/workflowMigration.js';

try {
  initializeFreshDemo(window.localStorage);
} catch (error) {
  // Keep the existing provider's recovery path available, without retrying activation.
  console.error('UNIVO demo setup stopped. Review shared storage before enabling workflows.', error);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
