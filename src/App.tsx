import { useEffect } from 'react';
import { TabBar, type TabId } from './components/TabBar';
import { Toaster } from './components/Toaster';
import { navigate, useRoute } from './lib/router';
import { Home } from './screens/Home/Home';
import { Search } from './screens/Search/Search';
import { ShowPage } from './screens/Show/ShowPage';
import { CatalogProvider } from './state/catalog';
import { LibraryProvider } from './state/library';

const placeholders: Record<Exclude<TabId, 'home'>, { title: string; body: string }> = {
  discover: { title: 'Discover', body: 'Top rated, trending and Flick Pick land here next.' },
  lists: { title: 'Lists', body: 'Your lists and the ones you share with friends are coming next.' },
  friends: { title: 'Friends', body: 'Chats, activity and friend requests are coming next.' },
};

export function App() {
  const route = useRoute();
  const routeKey = route.name === 'show' ? `show:${route.id}` : route.name;

  // Each new screen starts at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [routeKey]);

  const activeTab: TabId = route.name === 'discover' || route.name === 'lists' || route.name === 'friends' ? route.name : 'home';

  return (
    <LibraryProvider>
      <CatalogProvider>
        <div className="app">
          {route.name === 'home' && <Home />}
          {route.name === 'search' && <Search />}
          {route.name === 'show' && <ShowPage key={route.id} id={route.id} />}
          {(route.name === 'discover' || route.name === 'lists' || route.name === 'friends') && (
            <main className="screen placeholder">
              <h1 className="t-page-title">{placeholders[route.name].title}</h1>
              <p>{placeholders[route.name].body}</p>
            </main>
          )}
          <Toaster />
          <TabBar active={activeTab} onSelect={(id) => navigate({ name: id })} unreadChats />
        </div>
      </CatalogProvider>
    </LibraryProvider>
  );
}
