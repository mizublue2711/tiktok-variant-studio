import React from 'react';
import { createRoot } from 'react-dom/client';
import { KingfoodmartDemoApp } from './KingfoodmartDemoApp';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <KingfoodmartDemoApp />
    </React.StrictMode>
  );
}
