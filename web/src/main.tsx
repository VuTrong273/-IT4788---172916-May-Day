import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { App } from './app/App';
import { AuthProvider } from './features/auth/auth-context';
import './styles/tokens.css';
import './styles/global.css';
import './styles/operations.css';
import './styles/workspace.css';
import './styles/portal-pages.css';

// Data router supports blocking back/forward navigation while a form is dirty.
const router = createBrowserRouter([{
  path: '*',
  element: <AuthProvider><App /></AuthProvider>,
}]);

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
