import React from 'react';
import { PortalProvider } from '@/context/PortalContext';
import { AppRouter } from '@/routes/AppRouter';

export const App: React.FC = () => {
  return (
    <PortalProvider>
      <AppRouter />
    </PortalProvider>
  );
};

export default App;
