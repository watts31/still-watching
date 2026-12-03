import { useEffect, useMemo, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useChat, type Conversation } from '../../state/chat';
import { useLibrary } from '../../state/library';
import { since } from './chatUtils';
import { GroupAvatar, Preview } from './ChatList';
import { useChatGroups, useProgressLine, type ChatGroup } from './groups';

/** Everything you're talking about with one friend (or group): their general chat and one chat per title. */
export function ChatGroupPage({ groupKey }: { groupKey: string }) {
  const chat = useChat();
  const g = useChatGroups().find((x) => x.key === groupKey);
  const [picking, setPicking] = useState(false);
  const [showFinished, setShowFinished] = useState(false);

  if (!g) {
    return (
      <main className="screen chat-group">
        <header className="chat-group__head">
          <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
            <Icon name="chevronLeft" size={24} strokeWidth={2} />
          </button>
        </header>
        <p className="friends__empty">{chat.ready ? 'No chats here yet.' : ' '}</p>
      </main>
    );
  }

  const ids = g.people.map((p) => p.id);
  const openGeneral = async () => {
    if (g.general) return navigate({ name: 'chat', id: g.general.id });
    const res = ids.length === 1 ? await chat.openDirect(ids[0]) : await chat.createGroup('', ids);
    if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t open the chat');
    navigate({ name: 'chat', id: res.id });
  };

  return (
    <main className="screen chat-group">
      <header className="chat-group__head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <span className="chat-group__who">
          <GroupAvatar g={g} size={32} />
          <span className="chat-head__name">{g.name}</span>
        </span>
        <button type="button" className="icon-btn" aria-label="New chat about a show or movie" onClick={() => setPicking(true)}>
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </header>

      <ul className="thread-list">
        <li>
          <button type="button" className={`thread-row${g.general?.unread ? ' is-unread' : ''}`} onClick={openGeneral}>
            <span className="thread-row__icon" aria-hidden="true">
              <Icon name="chat" size={20} />
            </span>
            <span className="thread-row__text">
              <span className="t-row-title">General</span>
              <span className="t-caption thread-row__sub">{g.general ? <Preview c={g.general} /> : 'Anything goes'}</span>
            </span>
            <RowMeta c={g.general} />
          </button>
        </li>
        {g.titles.map((c) => (
          <ThreadRow key={c.id} c={c} g={g} />
        ))}
      </ul>

      {g.titles.length === 0 && (
        <button type="button" className="thread-start" onClick={() => setPicking(true)}>
          <Icon name="plus" size={18} strokeWidth={2} /> Start a chat about a show or movie
        </button>
      )}

      {g.finished.length > 0 && (
        <>
          <button type="button" className="thread-finished" aria-expanded={showFinished} onClick={() => setShowFinished((v) => !v)}>
            Finished ({g.finished.length})
            <Icon name="chevronRight" size={16} className={showFinished ? 'is-open' : undefined} />
          </button>
          {showFinished && (
            <ul className="thread-list is-finished">
              {g.finished.map((c) => (
                <ThreadRow key={c.id} c={c} g={g} />
              ))}
            </ul>
          )}
        </>
      )}

      {picking && (
        <TitlePickSheet
          subtitle={`A chat just about this, with ${g.name}.`}
          onClose={() => setPicking(false)}
          onPick={async (titleId) => {
            setPicking(false);
            const res = await chat.openTitle(titleId, ids);
            if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t start the chat');
            navigate({ name: 'chat', id: res.id });
          }}
        />
      )}
    </main>
  );
}

function RowMeta({ c }: { c?: Conversation }) {
  if (!c) return null;
  return (
    <span className="chat-row__meta">
      <span className="t-caption">{c.last ? since(c.last.at) : ''}</span>
      {c.unread > 0 && <span className="unread-dot" aria-label={`${c.unread} new`} />}
    </span>
  );
}

function ThreadRow({ c, g }: { c: Conversation; g: ChatGroup }) {
  const { get } = useCatalog();
  const progress = useProgressLine();
  const t = get(c.titleId!);
  return (
    <li>
      <button type="button" className={`thread-row${c.unread ? ' is-unread' : ''}`} onClick={() => navigate({ name: 'chat', id: c.id })}>
        <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="thread-row__poster" />
        <span className="thread-row__text">
          <span className="t-row-title">{t?.title ?? ' '}</span>
          <span className="t-caption thread-row__sub">{c.unread || !c.last ? progress(t, c.titleId!, g.people) : <Preview c={c} />}</span>
        </span>
        <RowMeta c={c} />
      </button>
    </li>
  );
}

/** Pick a show or movie from your library (your most recent first). */
export function TitlePickSheet({ subtitle, onPick, onClose }: { subtitle: string; onPick: (titleId: string) => void; onClose: () => void }) {
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  const [q, setQ] = useState('');
  const ids = useMemo(() => [...new Set([...lib.recent, ...lib.shows, ...Object.keys(lib.ratings)])].slice(0, 80), [lib.recent, lib.shows, lib.ratings]);
  useEffect(() => {
    for (const t of ids) {
      const p = parseTitleId(t);
      if (p) ensure(p);
    }
  }, [ids, ensure]);
  const shown = ids.filter((id) => {
    const t = get(id);
    return t && (!q.trim() || t.title.toLowerCase().includes(q.trim().toLowerCase()));
  });
  return (
    <Sheet title="Which show or movie?" subtitle={subtitle} onClose={onClose}>
      {ids.length > 8 && (
        <input className="text-input" placeholder="Search your shows and movies" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      )}
      {shown.length === 0 ? (
        <p className="friends__empty" style={{ padding: 0 }}>
          {ids.length ? 'Nothing matches.' : 'Add some shows or movies first.'}
        </p>
      ) : (
        <ul className="pick-titles">
          {shown.map((tid) => {
            const t = get(tid)!;
            return (
              <li key={tid}>
                <button type="button" className="pick-title" onClick={() => onPick(tid)}>
                  <Artwork art={t.artwork} kind="poster" size="w92" alt="" className="rank-row__poster" />
                  <span className="rank-row__text">
                    <span className="t-row-title">{t.title}</span>
                    <span className="t-caption">{t.kind === 'movie' ? 'Movie' : 'Show'}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
