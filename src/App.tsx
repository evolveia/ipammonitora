import React, { Suspense, useCallback, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmLogoutModal } from './components/ConfirmLogoutModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Preloader } from './components/Preloader';
import { ModuleSkeleton } from './components/Skeletons';
import { ToastContainer } from './components/ToastContainer';
import { useApp } from './contexts/AppContext';

const OverviewModule = React.lazy(() => import('./modules/OverviewModule'));
const RealtimeMapModule = React.lazy(() => import('./modules/RealtimeMapModule'));
const FireMonitorModule = React.lazy(() => import('./modules/FireMonitorModule'));
const PublicForestsModule = React.lazy(() => import('./modules/PublicForestsModule'));
const CopilotBulletinsModule = React.lazy(() => import('./modules/CopilotBulletinsModule'));
const MessagesModule = React.lazy(() => import('./modules/MessagesModule'));
const SettingsModule = React.lazy(() => import('./modules/SettingsModule'));
const ProfileModule = React.lazy(() => import('./modules/ProfileModule'));

export const App: React.FC = () => {
  const { user, activeModule } = useApp();
  const [preloaderDone, setPreloaderDone] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('ipam_preloader_seen') === '1';
    } catch {
      return false;
    }
  });

  const handlePreloaderComplete = useCallback(() => {
    setPreloaderDone(true);
    try {
      sessionStorage.setItem('ipam_preloader_seen', '1');
    } catch {
      // ignore
    }
  }, []);

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'overview':
        return <OverviewModule />;
      case 'map':
        return <RealtimeMapModule />;
      case 'fire':
        return <FireMonitorModule />;
      case 'forests':
        return <PublicForestsModule />;
      case 'copilot':
        return <CopilotBulletinsModule />;
      case 'messages':
        return <MessagesModule />;
      case 'settings':
        return <SettingsModule />;
      case 'profile':
        return <ProfileModule />;
      default:
        return <OverviewModule />;
    }
  };

  return (
    <>
      {!preloaderDone && <Preloader onComplete={handlePreloaderComplete} />}
      {!user ? (
        <AuthScreen />
      ) : (
        <AppShell>
          <Suspense fallback={<ModuleSkeleton />}>
            {renderActiveModule()}
          </Suspense>
        </AppShell>
      )}
      <ConfirmLogoutModal />
      <OfflineIndicator />
      <ToastContainer />
    </>
  );
};

export default App;
