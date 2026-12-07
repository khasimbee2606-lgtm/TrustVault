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
  Settings,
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
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/drive', label: 'My Drive', icon: FolderOpen },
  { to: '/shared', label: 'Shared With Me', icon: Users },
  { to: '/recent', label: 'Recent Files', icon: Clock },
  { to: '/starred', label: 'Starred', icon: Star },
  { to: '/trash', label: 'Trash', icon: Trash2 },
  { to: '/audit-logs', label: 'Security & Audit Logs', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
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
    <div className="flex h-full flex-col bg-[#064E3B] text-white">
      <div
        className={`flex items-center ${
          isCollapsed ? 'justify-center px-3' : 'justify-between px-5'
        } py-5 border-b border-white/10 transition-all duration-200`}
      >
        <Logo light compact={isCollapsed} />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-[#D1FAE5] hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[#D1FAE5]/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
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
            className="rounded-lg p-2 text-[#D1FAE5]/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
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
            title="Upload Document"
            className={`w-full flex items-center justify-center gap-2 rounded-xl bg-white ${
              isCollapsed ? 'p-2.5' : 'px-4 py-2.5'
            } text-sm font-semibold text-[#064E3B] shadow-sm hover:bg-[#D1FAE5] active:scale-[0.98] transition-all cursor-pointer`}
          >
            <UploadCloud className="h-4 w-4 text-[#047857] shrink-0" />
            {!isCollapsed && <span>Upload Document</span>}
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
              title={isCollapsed ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center ${
                  isCollapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
                } rounded-xl py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-[#047857] text-white shadow-sm ring-1 ring-white/20'
                    : 'text-[#D1FAE5]/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !isCollapsed && (
                    <span className="absolute left-1 top-2 bottom-2 w-1 rounded-full bg-[#D1FAE5] transition-all" />
                  )}
                  <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3.5">
        {!isCollapsed ? (
          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5 mb-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#047857] text-sm font-bold text-white border border-white/20">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
              <p className="truncate text-xs text-[#D1FAE5]/80">{user?.email}</p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center mb-3" title={`${user?.name} (${user?.email})`}>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#047857] text-sm font-bold text-white border border-white/20">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-[#D1FAE5] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8F0] flex">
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
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white border-b border-[#E5E7EB] px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-[#1F2937] hover:bg-[#F8F8F0]"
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
