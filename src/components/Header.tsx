import React from 'react';
import {
  Compass,
  Activity,
  Globe,
  Users,
  Plug,
  Sun,
  Moon,
  Settings,
  MessageSquare,
} from 'lucide-react';
import { BrandMark } from './Icons';
import { tr } from '../lib/api';
import type { TabId, ThemeMode, UiLang } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  activeWorkCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenChat: () => void;
  uiLang: UiLang;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  activeWorkCount,
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenHelp,
  onOpenChat,
  uiLang,
}) => {
  const navItems: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'design', label: tr('Design search', uiLang), icon: <Compass size={16} /> },
    { id: 'activity', label: tr('Activity', uiLang), icon: <Activity size={16} />, badge: activeWorkCount },
    { id: 'websites', label: tr('Websites', uiLang), icon: <Globe size={16} /> },
    { id: 'clients', label: tr('Clients', uiLang), icon: <Users size={16} /> },
    { id: 'connections', label: tr('Connections', uiLang), icon: <Plug size={16} /> },
  ];

  return (
    <>
      <header className="app-header">
        <button
          type="button"
          className="brand"
          onClick={() => onSelectTab('design')}
          aria-label="Website Builder OS home"
          style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 10, textAlign: 'left' }}
        >
          <BrandMark size={30} />
          <span className="brand-wordmark" style={{ whiteSpace: 'nowrap' }}>Website Builder OS</span>
        </button>

        <nav className="main-nav" aria-label="Primary">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`main-nav-item ${activeTab === item.id ? 'active' : ''}`}
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {Boolean(item.badge && item.badge > 0) && (
                <span className="nav-badge" aria-label={`${item.badge} running`}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="account-tools">
          <button
            type="button"
            className="tool-button"
            onClick={onOpenChat}
            title="Ask Website Builder OS"
            aria-label="Ask Website Builder OS"
          >
            <MessageSquare size={17} />
          </button>
          <button
            type="button"
            className="tool-button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="tool-button"
            onClick={onOpenSettings}
            title={tr('Settings', uiLang)}
            aria-label={tr('Settings', uiLang)}
          >
            <Settings size={17} />
          </button>
          <button
            type="button"
            className="account-avatar"
            onClick={onOpenHelp}
            title="How Website Builder OS works"
            aria-label="How Website Builder OS works"
          >
            KM
          </button>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
            {Boolean(item.badge && item.badge > 0) && <span className="nav-badge">{item.badge}</span>}
          </button>
        ))}
      </nav>
    </>
  );
};
