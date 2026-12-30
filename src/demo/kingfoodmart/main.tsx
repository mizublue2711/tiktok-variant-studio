import React from 'react';
import { createRoot } from 'react-dom/client';
import { KingfoodmartDemoApp } from './KingfoodmartDemoApp';
import { LocaleProvider } from './i18n/context';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <LocaleProvider>
        <KingfoodmartDemoApp />
      </LocaleProvider>
    </React.StrictMode>
  );
}
