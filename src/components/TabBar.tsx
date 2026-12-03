import { Icon, type IconName } from './Icon';

export type TabId = 'home' | 'discover' | 'lists' | 'friends';

const tabs: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'discover', label: 'Discover', icon: 'discover' },
  { id: 'lists', label: 'Lists', icon: 'lists' },
  { id: 'friends', label: 'Friends', icon: 'friends' },
];

interface TabBarProps {
  active: TabId;
  onSelect: (id: TabId) => void;
  unreadChats?: boolean;
}

/** Frosted bottom navigation that content scrolls under. */
export function TabBar({ active, onSelect, unreadChats }: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="Main">
      {tabs.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            className={`tab-bar__tab${on ? ' is-active' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={() => onSelect(t.id)}
          >
            <Icon name={t.icon} strokeWidth={on ? 2.1 : 1.6} />
            {t.id === 'friends' && unreadChats && <span className="tab-bar__dot" aria-label="New messages or requests" />}
            <span className="tab-bar__label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
