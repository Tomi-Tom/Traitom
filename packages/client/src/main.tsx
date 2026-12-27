import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@tombp/arcade/arcade.css';
import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/shantell-sans/wght.css';

import { App } from './App.js';
import './styles.css';
import './table.css';

const racine = document.getElementById('root');
if (racine === null) throw new Error('Point de montage introuvable : #root');
createRoot(racine).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
