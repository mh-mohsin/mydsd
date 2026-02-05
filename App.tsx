
import React, { useState } from 'react';
import { AppProvider, useApp } from './store.tsx';
import { T } from './translations.ts';
import { UserRole } from './types.ts';
import Sidebar from './components/Sidebar.tsx';
import Header from './components/Header.tsx';
import Dashboard from './pages/Dashboard.tsx';
import CalendarPage from './pages/Calendar.tsx';
import Analysis from './pages/Analysis.tsx';
import Profile from './pages/Profile.tsx';
import AdminDashboard from './pages/AdminDashboard.tsx';
import Reports from './pages/Reports.tsx';
import Auth from './pages/Auth.tsx';

const MainLayout: React.FC = () => {
  const { currentUser } = useApp();
  const [currentPage, setCurrentPage] = useState('dashboard');

  // If there is no user or no user ID, always show the Auth page
  if (!currentUser || !currentUser.id) {
    return <Auth />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'calendar': return <CalendarPage />;
      case 'analysis': return <Analysis />;
      case 'reports': return <Reports />;
      case 'profile': return <Profile />;
      case 'admin': return currentUser.role === UserRole.ADMIN ? <AdminDashboard /> : <Dashboard />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen bg-white dark:bg-[#020617] transition-colors duration-200 overflow-hidden">
      <Sidebar activePage={currentPage} setPage={setCurrentPage} />
      
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Header currentPage={currentPage} />
        <main className="flex-1 p-4 md:p-6 overflow-y-auto custom-scrollbar">
          {renderPage()}
        </main>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
};

export default App;
