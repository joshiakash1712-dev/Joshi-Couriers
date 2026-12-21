import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  X,
  ArrowRight,
  Phone,
  MessageCircle,
  User,
  Package,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Bell,
  BellOff,
  Truck,
} from 'lucide-react';
import { useAuthParcel } from '../context/AuthParcelContext';
import { useParcelNotifications } from '../context/NotificationContext';
import { ThemeToggle } from './ThemeToggle';
import { CORRIDOR_FACTS, getWhatsAppBookingUrl } from '../data/schedule';

interface HeaderProps {
  onOpenBooking: () => void;
  onOpenAuth: () => void;
  onOpenCustomerParcels: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Routes', href: '#delivery-routes' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQs', href: '#faq' },
  { label: 'Contact', href: '#contact' },
];

export const Header: React.FC<HeaderProps> = ({
  onOpenBooking,
  onOpenAuth,
  onOpenCustomerParcels,
  onOpenAdmin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { currentUser, userParcels, logout } = useAuthParcel();
  const { isSupported, permission, alertsEnabled, toggleAlerts } = useParcelNotifications();
  const isAlertsActive = isSupported && permission === 'granted' && alertsEnabled;
  const isStaffMember = currentUser?.role === 'admin' || currentUser?.role === 'team';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F6F8FB]/92 dark:bg-[#060B16]/92 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 transition-colors duration-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-16 sm:h-[68px] gap-2 sm:gap-6 lg:gap-8">
          {/* Zone 1: Clean single-line brand wordmark */}
          <a
            href="#home"
            id="brand-logo"
            aria-label="Joshi Couriers Home"
            className="font-display text-base sm:text-[19px] font-extrabold tracking-tight text-[#0B1324] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] rounded-md"
          >
            Joshi <span className="text-[#0B3D91] dark:text-[#FBBF24]">Couriers</span>
          </a>

          {/* Zone 2: Clean typographic navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={handleNavClick}
                className="group relative py-1 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0B1324] dark:hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91] rounded-sm"
              >
                <span>{link.label}</span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#FBBF24] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-150"
                />
              </a>
            ))}
          </nav>

          {/* Zone 3: Theme, Account, Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <ThemeToggle variant="header" className="hidden sm:flex" />

            {currentUser ? (
              <div className="relative shrink-0" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  id="header-user-menu-btn"
                  aria-label={`Account menu for ${currentUser.name}`}
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-2 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91]"
                >
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                      isStaffMember
                        ? 'bg-[#EF8E01] text-[#060B16]'
                        : 'bg-[#0B3D91] text-white'
                    }`}
                  >
                    {isStaffMember ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      (currentUser.name[0] || 'U').toUpperCase()
                    )}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate text-sm">
                    {currentUser.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div
                    role="menu"
                    aria-label="Account options"
                    className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] bg-white dark:bg-[#0C1426] rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {currentUser.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {currentUser.businessName || currentUser.email || currentUser.phone}
                      </p>
                      <p className="text-xs font-medium text-[#0B3D91] dark:text-amber-400 mt-1">
                        {currentUser.role === 'admin'
                          ? 'Fleet Admin'
                          : currentUser.role === 'team'
                          ? 'Dispatch Team'
                          : 'Merchant Account'}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onOpenCustomerParcels();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Package className="w-4 h-4 text-[#0B3D91] dark:text-blue-400" />
                        <span>My Parcels</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {userParcels.length}
                      </span>
                    </button>

                    {isStaffMember && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Truck className="w-4 h-4 text-[#FBBF24]" />
                        <span>Fleet Console</span>
                      </button>
                    )}

                    {isSupported && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => toggleAlerts()}
                        className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          {isAlertsActive ? (
                            <Bell className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <BellOff className="w-4 h-4 text-slate-400" />
                          )}
                          <span>Delivery Alerts</span>
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {isAlertsActive ? 'On' : permission === 'denied' ? 'Blocked' : 'Off'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onOpenAuth();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Account Settings</span>
                    </button>

                    <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                id="header-sign-in-btn"
                aria-label="Sign in to your account"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-[#0B1324] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91]"
              >
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenBooking}
              id="header-book-pickup-btn"
              className="hover-gleam inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2 min-h-[44px] sm:min-h-[42px] rounded-lg text-xs sm:text-sm font-bold text-[#060B16] bg-[#EF8E01] hover:bg-[#D88001] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF8E01]"
            >
              <span className="hidden min-[380px]:inline">Book a Pickup</span>
              <span className="min-[380px]:hidden">Book</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              id="header-menu-toggle"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              className="lg:hidden w-11 h-11 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D91]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile Navigation"
          className="lg:hidden bg-white dark:bg-[#0C1426] border-b border-slate-200 dark:border-slate-800 px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[calc(100dvh-64px)] overflow-y-auto overscroll-contain shadow-xl"
        >
          <div className="max-w-[1280px] mx-auto space-y-4">
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={handleNavClick}
                  className="min-h-[48px] flex items-center justify-between text-base font-medium text-slate-900 dark:text-slate-100 hover:text-[#0B3D91] dark:hover:text-[#FBBF24] transition-colors"
                >
                  <span>{link.label}</span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </a>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              {currentUser ? (
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {currentUser.businessName || currentUser.phone}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Merchant &amp; sender account
                </p>
              )}

              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="min-h-[44px] px-3 text-sm font-semibold text-red-700 dark:text-red-400 cursor-pointer shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="min-h-[44px] px-4 rounded-lg bg-[#0B3D91] text-white text-sm font-semibold cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>

            <ThemeToggle variant="drawer" />

            {currentUser && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCustomerParcels();
                  }}
                  className="w-full min-h-[44px] px-4 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#0B3D91] dark:text-blue-400" />
                    <span>My Parcels</span>
                  </span>
                  <span className="font-mono tabular-nums text-xs">{userParcels.length}</span>
                </button>

                {isStaffMember && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAdmin();
                    }}
                    className="w-full min-h-[44px] px-4 rounded-lg bg-amber-500/15 text-sm font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2 cursor-pointer"
                  >
                    <Truck className="w-4 h-4 text-[#FBBF24]" />
                    <span>Fleet Console</span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <a
                href={getWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
              <a
                href={CORRIDOR_FACTS.phoneHref}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800"
              >
                <Phone className="w-4 h-4" />
                <span className="font-mono text-xs tabular-nums">Call Desk</span>
              </a>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
};
