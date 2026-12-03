import { useState } from 'react';
import { TabBar, type TabId } from './components/TabBar';
import { Toaster } from './components/Toaster';
import { Home } from './screens/Home/Home';
import { CatalogProvider } from './state/catalog';
import { LibraryProvider } from './state/library';

const placeholders: Record<Exclude<TabId, 'home'>, { title: string; body: string }> = {
  discover: { title: 'Discover', body: 'Top rated, trending and Flick Pick land here next.' },
  lists: { title: 'Lists', body: 'Your lists and the ones you share with friends are coming next.' },
  friends: { title: 'Friends', body: 'Chats, activity and friend requests are coming next.' },
};

export function App({ initialTab = 'home' }: { initialTab?: TabId }) {
  const [tab, setTab] = useState<TabId>(initialTab);

  const select = (id: TabId) => {
    setTab(id);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };

  return (
    <LibraryProvider>
      <CatalogProvider>
      <div className="app">
        {tab === 'home' ? (
          <Home />
        ) : (
          <main className="screen placeholder">
            <h1 className="t-page-title">{placeholders[tab].title}</h1>
            <p>{placeholders[tab].body}</p>
          </main>
        )}
        <Toaster />
        <TabBar active={tab} onSelect={select} unreadChats />
      </div>
      </CatalogProvider>
    </LibraryProvider>
  );
}
