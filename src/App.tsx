import { useEffect } from 'react';
import { TabBar, type TabId } from './components/TabBar';
import { Toaster } from './components/Toaster';
import { navigate, useRoute } from './lib/router';
import { useOnline } from './lib/useOnline';
import { Discover } from './screens/Discover/Discover';
import { Home } from './screens/Home/Home';
import { Profile } from './screens/Profile/Profile';
import { Upcoming } from './screens/Upcoming/Upcoming';
import { ListDetail } from './screens/Lists/ListDetail';
import { Lists } from './screens/Lists/Lists';
import { Search } from './screens/Search/Search';
import { ShowPage } from './screens/Show/ShowPage';
import { CatalogProvider } from './state/catalog';
import { AccountProvider } from './state/account';
import { LibraryProvider } from './state/library';
import { useBadgeUnlocks } from './state/useBadgeUnlocks';

function BadgeWatcher() {
  useBadgeUnlocks();
  return null;
}

const placeholders: Record<'friends', { title: string; body: string }> = {
  friends: { title: 'Friends', body: 'Chats, activity and friend requests arrive with accounts.' },
};

export function App() {
  const route = useRoute();
  const online = useOnline();
  const routeKey = route.name === 'show' || route.name === 'list' ? `${route.name}:${route.id}` : route.name;

  // Each new screen starts at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [routeKey]);

  const activeTab: TabId =
    route.name === 'list' ? 'lists' : route.name === 'discover' || route.name === 'lists' || route.name === 'friends' ? route.name : 'home';

  return (
    <LibraryProvider>
      <AccountProvider>
      <CatalogProvider>
        <div className="app">
          {!online && (
            <p className="offline-pill" role="status">
              Offline · showing what’s saved
            </p>
          )}
          {route.name === 'home' && <Home />}
          {route.name === 'search' && <Search />}
          {route.name === 'show' && <ShowPage key={route.id} id={route.id} />}
          {route.name === 'lists' && <Lists />}
          {route.name === 'list' && <ListDetail key={route.id} id={route.id} />}
          {route.name === 'discover' && <Discover />}
          {route.name === 'profile' && <Profile />}
          {route.name === 'upcoming' && <Upcoming />}
          {route.name === 'friends' && (
            <main className="screen placeholder">
              <h1 className="t-page-title">{placeholders[route.name].title}</h1>
              <p>{placeholders[route.name].body}</p>
            </main>
          )}
          <BadgeWatcher />
          <Toaster />
          <TabBar active={activeTab} onSelect={(id) => navigate({ name: id })} unreadChats />
        </div>
      </CatalogProvider>
      </AccountProvider>
    </LibraryProvider>
  );
}
