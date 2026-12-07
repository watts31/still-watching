import { useEffect, useState, type ReactNode } from 'react';
import { Sheet } from '../../components/Sheet';
import { useLongPress } from '../../lib/useLongPress';
import { showToast } from '../../lib/toast';
import { PersonMenu } from '../Friends/SafetySheets';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useChat, type Conversation } from '../../state/chat';
import { useLibrary } from '../../state/library';
import { hasSeen, since } from './chatUtils';
import { useChatGroups, type ChatGroup } from './groups';

export function Preview({ c }: { c: Conversation }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const me = useAccount().userId;
  const m = c.last;
  if (!m) return <>No messages yet</>;
  const who = m.sender === me ? 'You: ' : c.members.length <= 2 ? '' : `${c.members.find((p) => p.id === m.sender)?.name.split(' ')[0] ?? 'Someone'}: `;
  if (m.tag && m.sender !== me && !hasSeen(m.tag, lib)) return <>{who}Spoiler{c.titleId ? '' : ` for ${get(m.tag.titleId)?.title ?? 'a show'}`}</>;
  return (
    <>
      {who}
      {m.body}
    </>
  );
}

export function GroupAvatar({ g, size = 44 }: { g: ChatGroup; size?: number }) {
  return g.people.length > 1 ? (
    <span className="chat-row__group" aria-hidden="true">
      <Avatar person={g.people[0]} size={Math.round(size * 0.68)} />
      <Avatar person={g.people[1]} size={Math.round(size * 0.68)} />
    </span>
  ) : g.people[0] ? (
    <Avatar person={g.people[0]} size={size} />
  ) : null;
}

/** A poster for a chat about one title, with a dot when there's something new. */
function PosterChat({ c }: { c: Conversation }) {
  const { get } = useCatalog();
  const t = get(c.titleId!);
  return (
    <button type="button" className={`hub-poster${c.unread ? ' is-unread' : ''}`} onClick={() => navigate({ name: 'chat', id: c.id })}>
      <span className="hub-poster__art">
        <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" />
        {c.unread > 0 && <span className="hub-poster__dot" aria-label={`${c.unread} new`} />}
      </span>
      <span className="hub-poster__name">{t?.title ?? ' '}</span>
    </button>
  );
}

/** Chats on the Friends tab: one card per friend (or group), with a poster for each show you're talking about. */
export function ChatList() {
  const [held, setHeld] = useState<ChatGroup | null>(null);
  const chat = useChat();
  const groups = useChatGroups();
  const { ensure } = useCatalog();

  const titleIds = chat.conversations.map((c) => c.titleId).filter(Boolean).join(',');
  useEffect(() => {
    for (const t of titleIds.split(',')) {
      const p = t && parseTitleId(t);
      if (p) ensure(p);
    }
  }, [titleIds, ensure]);

  const MAX = 4;
  return (
    <section className="friends__section" aria-labelledby="chats">
      <div className="friends__head friends__head--row">
        <h2 id="chats" className="t-section-title">
          Chats {chat.unreadTotal > 0 && <span className="count-badge">{chat.unreadTotal}</span>}
        </h2>
      </div>
      {groups.length === 0 ? (
        <p className="friends__empty">{chat.ready ? 'No chats yet. Tap the pencil up top to start one, or use Share → Talk about it on any show or movie.' : 'Loading…'}</p>
      ) : (
        <ul className="hub">
          {groups.map((g) => {
            const simple = g.titles.length === 0 && g.finished.length === 0 && g.general;
            const n = g.titles.length + g.finished.length + (g.general ? 1 : 0);
            return (
              <li key={g.key} className={`hub-card${g.unread ? ' is-unread' : ''}`}>
                <HoldButton
                  className="hub-card__head"
                  onHold={() => setHeld(g)}
                  onClick={() => navigate(simple ? { name: 'chat', id: g.general!.id } : { name: 'chats', id: g.key })}
                >
                  <GroupAvatar g={g} size={40} />
                  <span className="hub-card__text">
                    <span className="t-row-title">{g.name}</span>
                    <span className="t-caption hub-card__sub">
                      {simple ? <Preview c={g.general!} /> : `${n} chats${g.unread ? ` · ${g.unread} new` : ''}`}
                    </span>
                  </span>
                  {simple ? (
                    <span className="chat-row__meta">
                      <span className="t-caption">{g.general!.last ? since(g.general!.last.at) : ''}</span>
                      {g.unread > 0 && <span className="count-badge">{g.unread}</span>}
                    </span>
                  ) : (
                    <Icon name="chevronRight" size={18} />
                  )}
                </HoldButton>
                {g.titles.length > 0 && (
                  <div className="hub-rail">
                    {g.titles.slice(0, MAX).map((c) => (
                      <PosterChat key={c.id} c={c} />
                    ))}
                    {g.titles.length > MAX && (
                      <button type="button" className="hub-poster hub-poster--more" onClick={() => navigate({ name: 'chats', id: g.key })}>
                        <span className="hub-poster__art">+{g.titles.length - MAX}</span>
                        <span className="hub-poster__name">More</span>
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {held && <ChatHoldMenu g={held} onClose={() => setHeld(null)} />}
    </section>
  );
}

function HoldButton({ className, onHold, onClick, children }: { className: string; onHold: () => void; onClick: () => void; children: ReactNode }) {
  const { handlers, fired } = useLongPress(onHold);
  return (
    <button type="button" className={className} {...handlers} onClick={() => !fired.current && onClick()}>
      {children}
    </button>
  );
}

/** Press and hold a chat: one-on-one gets the person's quick actions; groups get mark read and leave. */
function ChatHoldMenu({ g, onClose }: { g: ChatGroup; onClose: () => void }) {
  const chat = useChat();
  const [confirm, setConfirm] = useState(false);
  const all = [...(g.general ? [g.general] : []), ...g.titles, ...g.finished];
  const markRead = g.unread > 0 && (
    <button
      type="button"
      className="me-row"
      onClick={() => {
        for (const c of all) if (c.unread) chat.markRead(c.id);
        onClose();
      }}
    >
      <span className="me-row__label">Mark as Read</span>
    </button>
  );
  if (g.people.length === 1) return <PersonMenu person={g.people[0]} inChat extra={markRead} onClose={onClose} />;
  return (
    <Sheet title={g.name} subtitle={`${g.people.length + 1} people`} onClose={onClose}>
      <div className="me-menu">
        {markRead}
        {g.general && (
          <button
            type="button"
            className="me-row"
            onClick={async () => {
              if (!confirm) return setConfirm(true);
              const err = await chat.leave(g.general!.id);
              if (err) return showToast(err);
              showToast('Left the chat');
              onClose();
            }}
          >
            <span className="me-row__label is-danger">{confirm ? 'Tap again to leave' : 'Leave Group Chat'}</span>
          </button>
        )}
      </div>
      <p className="t-caption" style={{ marginTop: 12 }}>To report or block someone in a group, press and hold one of their messages.</p>
    </Sheet>
  );
}
