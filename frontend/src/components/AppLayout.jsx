import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  Users,
  Clock,
  Star,
  Trash2,
  ShieldCheck,
  UserCircle2,
  LogOut,
  Menu,
  X,
  UploadCloud,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, tour: 'nav-dashboard' },
  { to: '/drive', label: 'My Drive', icon: FolderOpen, tour: 'nav-drive' },
  { to: '/shared', label: 'Shared With Me', icon: Users, tour: 'nav-shared' },
  { to: '/recent', label: 'Recent Files', icon: Clock, tour: 'nav-recent' },
  { to: '/starred', label: 'Starred', icon: Star, tour: 'nav-starred' },
  { to: '/trash', label: 'Trash', icon: Trash2, tour: 'nav-trash' },
  { to: '/audit-logs', label: 'Security & Audit Logs', icon: ShieldCheck, tour: 'nav-audit-logs' },
  { to: '/settings', label: 'Profile & Settings', icon: UserCircle2, tour: 'nav-settings' },
];

export function AppLayout({ children, onQuickUpload }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebarContent = (isCollapsed = false) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#FACC15] to-[#EAB308] text-[#292524] border-r border-[#A16207]/25 shadow-sm">
      <div
        className={`flex items-center ${
          isCollapsed ? 'justify-center px-3' : 'justify-between px-5'
        } py-5 border-b border-[#A16207]/20 transition-all duration-200`}
      >
        <Logo compact={isCollapsed} />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-[#292524] hover:bg-[#FEF08A]"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[#292524]/80 hover:bg-[#FEF08A] hover:text-[#292524] transition-colors cursor-pointer"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {isCollapsed && (
        <div className="hidden lg:flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-2 text-[#292524]/80 hover:bg-[#FEF08A] hover:text-[#292524] transition-colors cursor-pointer"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {onQuickUpload && (
        <div className={`${isCollapsed ? 'px-3' : 'px-4'} pt-4 pb-2`}>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onQuickUpload();
            }}
            title="Upload File"
            className={`w-full flex items-center justify-center gap-2 rounded-xl bg-[#FFFDF2] border border-[#A16207]/25 ${
              isCollapsed ? 'p-2.5' : 'px-4 py-2.5'
            } text-sm font-bold text-[#292524] shadow-sm hover:bg-[#FEF08A] active:scale-[0.98] transition-all cursor-pointer`}
          >
            <UploadCloud className="h-4 w-4 text-[#A16207] shrink-0" />
            {!isCollapsed && <span>Upload File</span>}
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              data-tour={item.tour}
              title={isCollapsed ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center ${
                  isCollapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
                } rounded-xl py-2.5 text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-[#FFFDF2] text-[#292524] shadow-sm border border-[#A16207]/25'
                    : 'text-[#292524]/85 hover:bg-[#FEF08A]/80 hover:text-[#292524]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !isCollapsed && (
                    <span className="absolute left-1 top-2 bottom-2 w-1 rounded-full bg-[#A16207] transition-all" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-[#A16207]' : 'text-[#292524]/80'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#A16207]/20 p-3.5">
        {!isCollapsed ? (
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 rounded-xl bg-[#FFFDF2]/80 hover:bg-[#FFFDF2] border border-[#A16207]/20 px-3 py-2.5 mb-3 transition-colors"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAB308] text-sm font-bold text-[#292524] border border-[#A16207]/30">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#292524]">{user?.name}</p>
              <p className="truncate text-xs text-[#A16207]">{user?.email}</p>
            </div>
          </NavLink>
        ) : (
          <div className="flex justify-center mb-3" title={`${user?.name} (${user?.email})`}>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF2] text-sm font-bold text-[#292524] border border-[#A16207]/30">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#A16207]/30 bg-[#FFFDF2]/60 px-3 py-2 text-xs font-bold text-[#292524] hover:bg-[#FEF08A] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#A16207]" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFF4B8] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-300 ease-out ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl animate-modal-enter">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#FFF8D6]">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-[#FACC15] border-b border-[#A16207]/25 px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-[#292524] hover:bg-[#FEF08A]"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Logo />
          <div className="w-9" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-page-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
