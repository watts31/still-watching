import { RateMoreHost } from './components/RateMore';
import { AccessGate } from './components/AccessGate';
import { ChronoPage } from './screens/Lists/ChronoPage';
import { PremiumWelcome } from './components/PremiumWelcome';
import { PremiumHost } from './components/Premium';
import { ThemeSync } from './state/ThemeSync';
import { YearInReviewHost } from './components/YearInReview';
import { PersonPage } from './screens/Person/PersonPage';
import { AdminPage } from './screens/Admin/AdminPage';
import { useEffect } from 'react';
import { RewatchReveal } from './screens/Show/RewatchReveal';
import { RatePrompt } from './screens/Show/RatePrompt';
import { PushSync } from './state/PushSync';
import { TitleActions } from './components/TitleActions';
import { TabBar, type TabId } from './components/TabBar';
import { Toaster } from './components/Toaster';
import { navigate, useRoute } from './lib/router';
import { useOnline } from './lib/useOnline';
import { Discover } from './screens/Discover/Discover';
import { Home } from './screens/Home/Home';
import { MePage, Profile } from './screens/Profile/Profile';
import { Upcoming } from './screens/Upcoming/Upcoming';
import { ListDetail } from './screens/Lists/ListDetail';
import { Lists } from './screens/Lists/Lists';
import { Search } from './screens/Search/Search';
import { ShowPage } from './screens/Show/ShowPage';
import { CatalogProvider } from './state/catalog';
import { AccountProvider } from './state/account';
import { FriendsProvider, useFriends } from './state/friends';
import { SharedListsProvider } from './state/sharedLists';
import { ChatProvider } from './state/chat';
import { ChatGroupPage } from './screens/Chat/ChatGroupPage';
import { PicksProvider } from './state/picks';
import { AvatarSync } from './state/AvatarSync';
import { Tour } from './components/Tour';
import { AppHeader, HEADER_ROUTES } from './components/AppHeader';
import { BackToTop, RESTORED_EVENT } from './components/BackToTop';
import { Setup } from './screens/Setup/Setup';
import { SwapsProvider } from './state/swaps';
import { SwapPage } from './screens/Swaps/SwapPage';
import { NewPick } from './screens/Pick/NewPick';
import { PickPage } from './screens/Pick/PickPage';
import { ChatPage } from './screens/Chat/ChatPage';
import { SharedListPage } from './screens/Shared/SharedListPage';
import { FriendPage } from './screens/Friends/FriendPage';
import { Friends } from './screens/Friends/Friends';
import { InvitePage } from './screens/Friends/InvitePage';
import { LibraryProvider } from './state/library';
import { ThoughtsProvider } from './state/thoughts';
import { arrivedByBack, restoreRows, savedSpot, startScrollMemory } from './lib/scrollMemory';

startScrollMemory();
import { useBadgeUnlocks } from './state/useBadgeUnlocks';

function BadgeWatcher() {
  useBadgeUnlocks();
  return null;
}

// Where you were on each tab, for this visit only (a fresh start always begins at the top).
const TAB_ROUTES = ['home', 'discover', 'lists', 'friends'];
const tabScroll = new Map<string, number>();

/** Put a tab back where you left it. Content can still be loading, so try for a moment. */
function restoreScroll(y: number) {
  let tries = 0;
  const step = () => {
    window.scrollTo({ top: y });
    if (Math.abs(window.scrollY - y) > 2 && tries++ < 30) return requestAnimationFrame(step);
    // Partway down the page? Offer a quick way back up.
    if (window.scrollY > 500) window.dispatchEvent(new CustomEvent(RESTORED_EVENT, { detail: window.scrollY }));
  };
  requestAnimationFrame(step);
}

export function App() {
  const route = useRoute();
  const online = useOnline();
  const routeKey = 'id' in route ? `${route.name}:${route.id}` : route.name;

  // Back puts you exactly where you were (down the page and along each row). Tabs come back
  // where you left them; any other new screen starts at the top.
  useEffect(() => {
    const tab = TAB_ROUTES.includes(route.name);
    const back = arrivedByBack() ? savedSpot() : undefined;
    const saved = back ? back.y : tab ? tabScroll.get(route.name) : undefined;
    if (saved) restoreScroll(saved);
    else window.scrollTo({ top: 0 });
    if (back) restoreRows(back.x);
    if (!tab) return;
    const onScroll = () => tabScroll.set(route.name, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeTab: TabId =
    route.name === 'list' || route.name === 'chrono' || route.name === 'shared' || route.name === 'swap' ? 'lists' : route.name === 'friend' || route.name === 'invite' || route.name === 'chat' || route.name === 'chats' ? 'friends' : route.name === 'discover' || route.name === 'lists' || route.name === 'friends' ? route.name : 'home';

  return (
    <LibraryProvider>
      <AccountProvider>
      <CatalogProvider>
      <FriendsProvider>
      <SharedListsProvider>
      <ChatProvider>
      <PicksProvider>
      <SwapsProvider>
      <ThoughtsProvider>
        <AccessGate>
        <div className="app">
          {!online && (
            <p className="offline-pill" role="status">
              Offline · showing what’s saved
            </p>
          )}
          {route.name === 'home' && <Home />}
          {route.name === 'search' && <Search />}
          {route.name === 'show' && <ShowPage key={route.id} id={route.id} />}
          {route.name === 'person' && <PersonPage key={route.id} id={route.id} />}
          {route.name === 'admin' && <AdminPage />}
          {route.name === 'lists' && <Lists />}
          {route.name === 'list' && <ListDetail key={route.id} id={route.id} />}
          {route.name === 'chrono' && <ChronoPage key={route.id} id={route.id} />}
          {route.name === 'discover' && <Discover />}
          {route.name === 'profile' && <Profile />}
          {route.name === 'upcoming' && <Upcoming />}
          {route.name === 'settings' && <MePage id="settings" />}
          {route.name === 'me' && <MePage key={route.id} id={route.id} />}
          {route.name === 'friends' && <Friends />}
          {route.name === 'friend' && <FriendPage key={route.id} id={route.id} />}
          {route.name === 'invite' && <InvitePage code={route.id} />}
          {route.name === 'shared' && <SharedListPage key={route.id} id={route.id} />}
          {route.name === 'chat' && <ChatPage key={route.id} id={route.id} />}
          {HEADER_ROUTES.includes(route.name) && <AppHeader route={route} />}
          {HEADER_ROUTES.includes(route.name) && <BackToTop />}
          {route.name === 'setup' && <Setup key={route.id} id={route.id} />}
          {route.name === 'swap' && <SwapPage key={route.id} friendId={route.id} />}
          {route.name === 'chats' && <ChatGroupPage key={route.id} groupKey={route.id} />}
          {route.name === 'pickNew' && <NewPick />}
          {route.name === 'pick' && <PickPage key={route.id} id={route.id} />}
          <BadgeWatcher />
          <RewatchReveal />
          <RatePrompt />
          <PushSync />
          <TitleActions />
          <RateMoreHost />
          <PremiumHost />
          <ThemeSync />
          <YearInReviewHost />
          <AvatarSync />
          <Toaster />
          <Tour />
          <PremiumWelcome />
          {route.name !== 'chat' && route.name !== 'pick' && route.name !== 'setup' && <FriendsTabBar active={activeTab} />}
        </div>
        </AccessGate>
      </ThoughtsProvider>
      </SwapsProvider>
      </PicksProvider>
      </ChatProvider>
      </SharedListsProvider>
      </FriendsProvider>
      </CatalogProvider>
      </AccountProvider>
    </LibraryProvider>
  );
}

/** Tab bar with a dot on Friends for friend requests and unread chats. */
function FriendsTabBar({ active }: { active: TabId }) {
  const fr = useFriends();
  const route = useRoute();
  return (
    <TabBar
      active={active}
      onSelect={(id) => {
        // Tapping the tab you're already on jumps to the top.
        if (route.name === id) {
          tabScroll.delete(id);
          return window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        navigate({ name: id });
      }}
      unreadChats={fr.incoming.length > 0}
    />
  );
}
