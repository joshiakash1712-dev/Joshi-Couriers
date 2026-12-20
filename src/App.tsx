import React, { useState, useCallback } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthParcelProvider, useAuthParcel } from './context/AuthParcelContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { RouteTimelineCard } from './components/RouteTimelineCard';
import { ServicesSection } from './components/ServicesSection';
import { CoverageSection } from './components/CoverageSection';
import { PricingSection } from './components/PricingSection';
import { PortalAccessBanner } from './components/PortalAccessBanner';
import { FAQSection } from './components/FAQSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { BookingModal } from './components/BookingModal';
import { AuthModal } from './components/AuthModal';
import { CustomerParcelsModal } from './components/CustomerParcelsModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useBodyScrollLock } from './hooks/useBodyScrollLock';

function MainApp() {
  const { currentUser } = useAuthParcel();
  const isStaffMember = currentUser?.role === 'admin' || currentUser?.role === 'team';

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingPreset, setBookingPreset] = useState<{ fromId: string; toId: string }>({
    fromId: 'jalna',
    toId: 'partur',
  });
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCustomerParcelsOpen, setIsCustomerParcelsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const safeAdminOpen = isAdminOpen && isStaffMember;
  const safeCustomerOpen = isCustomerParcelsOpen && Boolean(currentUser);
  const isAnyModalOpen = isBookingOpen || isAuthOpen || safeCustomerOpen || safeAdminOpen;
  useBodyScrollLock(isAnyModalOpen);

  const handleOpenBooking = useCallback((fromId = 'jalna', toId = 'partur') => {
    setBookingPreset({ fromId, toId });
    setIsBookingOpen(true);
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#F6F8FB] dark:bg-[#060B16] text-[#0B1324] dark:text-[#F1F5F9] flex flex-col antialiased w-full max-w-full transition-colors duration-200">
      <div
        id="app-page-shell"
        inert={isAnyModalOpen || undefined}
        aria-hidden={isAnyModalOpen || undefined}
        className={`flex-1 flex flex-col w-full max-w-full ${isAnyModalOpen ? 'pointer-events-none select-none' : ''}`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0B3D91] focus:text-white focus:rounded-lg focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#EF8E01]"
        >
          Skip to main content
        </a>

        <Header
          onOpenBooking={() => handleOpenBooking()}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenCustomerParcels={() => setIsCustomerParcelsOpen(true)}
          onOpenAdmin={() => {
            if (isStaffMember) setIsAdminOpen(true);
            else setIsAuthOpen(true);
          }}
        />

        {/* Seamless Full-Bleed Alternating Bands */}
        <main id="main-content" className="flex-1 w-full min-w-0">
          <Hero onOpenBooking={() => handleOpenBooking()} />
          <RouteTimelineCard />
          <ServicesSection onOpenBooking={() => handleOpenBooking()} />
          <CoverageSection onOpenBooking={handleOpenBooking} />
          <PricingSection onOpenBooking={() => handleOpenBooking()} />
          <PortalAccessBanner
            onOpenCustomerParcels={() => setIsCustomerParcelsOpen(true)}
            onOpenAuth={() => setIsAuthOpen(true)}
            onOpenBooking={() => handleOpenBooking()}
          />
          <FAQSection onOpenBooking={() => handleOpenBooking()} />
          <ContactSection onOpenBooking={() => handleOpenBooking()} />
        </main>

        <Footer onOpenBooking={() => handleOpenBooking()} />
      </div>

      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        initialFromId={bookingPreset.fromId}
        initialToId={bookingPreset.toId}
        onViewMyParcels={() => setIsCustomerParcelsOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onOpenCustomerParcels={() => {
          setIsAuthOpen(false);
          if (!isBookingOpen) {
            setIsCustomerParcelsOpen(true);
          }
        }}
        onOpenAdmin={() => {
          setIsAuthOpen(false);
          if (!isBookingOpen && isStaffMember) {
            setIsAdminOpen(true);
          }
        }}
      />

      <CustomerParcelsModal
        isOpen={safeCustomerOpen}
        onClose={() => setIsCustomerParcelsOpen(false)}
        onOpenBooking={() => handleOpenBooking()}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      <AdminDashboardModal
        isOpen={safeAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        onOpenBooking={() => handleOpenBooking()}
        onOpenAuth={() => setIsAuthOpen(true)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthParcelProvider>
          <ToastProvider>
            <NotificationProvider>
              <MainApp />
            </NotificationProvider>
          </ToastProvider>
        </AuthParcelProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
