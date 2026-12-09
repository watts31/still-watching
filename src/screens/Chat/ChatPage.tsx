import { titleHold } from '../../components/TitleActions';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import type { Show } from '../../data/types';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useChat, type Message, type SpoilerTag } from '../../state/chat';
import { useLibrary } from '../../state/library';
import { clock, dayLabel, furthest, hasSeen, tagFor, tagPoint } from './chatUtils';
import { useProgressLine } from './groups';
import { TitlePickSheet } from './ChatGroupPage';
import { useLongPress } from '../../lib/useLongPress';
import { useFriends, type Person } from '../../state/friends';
import { BlockSheet, ReportSheet } from '../Friends/SafetySheets';

/** A conversation: live messages, spoiler tags that blur for friends who aren't there yet. */
export function ChatPage({ id }: { id: string }) {
  const chat = useChat();
  const me = useAccount().userId;
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  const conv = chat.get(id);
  const messages = chat.messages(id);
  const [text, setText] = useState('');
  const [tag, setTag] = useState<SpoilerTag | undefined>();
  const [picking, setPicking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [msgMenu, setMsgMenu] = useState<{ person: Person; body: string } | null>(null);
  const [safety, setSafety] = useState<'report' | 'block' | null>(null);
  const fr = useFriends();
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const progress = useProgressLine();

  // Open: load history and mark read. Leave: new messages count as unread again.
  useEffect(() => {
    chat.load(id).then(() => chat.markRead(id));
    return () => chat.close(id);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep read while it's open.
  const count = messages?.length ?? 0;
  useEffect(() => {
    if (conv?.unread) chat.markRead(id);
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  // Titles mentioned in the chat (and the one it's about): load their names and posters.
  useEffect(() => {
    const about = conv?.titleId && parseTitleId(conv.titleId);
    if (about) ensure(about);
    for (const m of messages ?? []) {
      const p = m.tag && parseTitleId(m.tag.titleId);
      if (p) ensure(p);
    }
  }, [count, ensure, conv?.titleId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stick to the newest message (unless you've scrolled up to read).
  useLayoutEffect(() => {
    const el = list.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [count]);

  // Grow the box with what you type (up to ~5 lines).
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);

  const groups = useMemo(() => {
    const out: { day: string; items: Message[] }[] = [];
    for (const m of messages ?? []) {
      const day = dayLabel(m.at);
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
      out[out.length - 1].items.push(m);
    }
    return out;
  }, [messages]);

  if (!conv) {
    return (
      <main className="chat-page">
        <header className="chat-head">
          <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
            <Icon name="chevronLeft" size={24} strokeWidth={2} />
          </button>
        </header>
        <p className="friends__empty">{chat.ready ? 'This chat isn’t available.' : ' '}</p>
      </main>
    );
  }

  const others = conv.members.filter((m) => m.id !== me);
  const about = conv.titleId ? get(conv.titleId) : undefined;
  const group = !conv.isDirect && !conv.titleId;
  const many = conv.members.length > 2;
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    atBottom.current = true;
    // In a chat about one title, every message carries how far you are, so it blurs for anyone behind.
    const t = conv.titleId ? tagFor(conv.titleId, about, lib) : tag;
    setText('');
    setTag(undefined);
    input.current?.focus();
    await chat.send(id, text, t);
  };
  const tagged = tag && get(tag.titleId);

  return (
    <main className="chat-page">
      <header className="chat-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        {conv.titleId ? (
          <>
            <button type="button" className="chat-head__who" {...titleHold(conv.titleId!)} onClick={() => navigate({ name: 'show', id: conv.titleId! })}>
              <Artwork art={about?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="chat-head__poster" />
              <span className="chat-head__text">
                <span className="chat-head__name">{about?.title ?? ' '}</span>
                <span className="t-caption chat-head__progress">{progress(about, conv.titleId, others)}</span>
              </span>
            </button>
            <button type="button" className="icon-btn" aria-label="Chat options" onClick={() => setMenu(true)}>
              <Icon name="lists" size={20} />
            </button>
          </>
        ) : (
        <>
        <button
          type="button"
          className="chat-head__who"
          onClick={() => (conv.isDirect && others[0] ? navigate({ name: 'friend', id: others[0].id }) : setMenu(true))}
        >
          {group ? (
            <span className="chat-row__group" aria-hidden="true">
              {others.slice(0, 2).map((p) => (
                <Avatar key={p.id} person={p} size={26} />
              ))}
            </span>
          ) : (
            others[0] && <Avatar person={others[0]} size={34} />
          )}
          <span className="chat-head__text">
            <span className="chat-head__name">{chat.titleOf(conv)}</span>
            {group && <span className="t-caption">{conv.members.length} people</span>}
          </span>
        </button>
        <button type="button" className="icon-btn" aria-label="Chat options" onClick={() => setMenu(true)}>
          <Icon name="lists" size={20} />
        </button>
        </>
        )}
      </header>

      <div
        ref={list}
        className="chat-messages"
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {messages && messages.length === 0 && (
          <div className="chat-empty">
            <p>
              {conv.titleId
                ? `Everything here is about ${about?.title ?? 'this'}. Each message notes how far you are, and anything past where a friend is stays blurred for them.`
                : 'Say hi! Tag a show with the tag button and friends who aren’t caught up won’t see spoilers.'}
            </p>
          </div>
        )}
        {groups.map((g) => (
          <section key={g.day} className="chat-day">
            <p className="chat-day__label">{g.day}</p>
            {g.items.map((m, i) => {
              const mine = m.sender === me;
              const prev = g.items[i - 1];
              const next = g.items[i + 1];
              const firstOfRun = !prev || prev.sender !== m.sender;
              const lastOfRun = !next || next.sender !== m.sender || Date.parse(next.at) - Date.parse(m.at) > 5 * 6e4;
              const sender = conv.members.find((p) => p.id === m.sender);
              const title = m.tag ? get(m.tag.titleId) : undefined;
              const hidden = !mine && m.tag && !hasSeen(m.tag, lib) && !revealed.has(m.id);
              return (
                <div key={m.id} className={`msg${mine ? ' is-mine' : ''}${firstOfRun ? ' is-first' : ''}${lastOfRun ? ' is-last' : ''}`}>
                  {!mine && many && <span className="msg__avatar">{lastOfRun && sender && <Avatar person={sender} size={26} />}</span>}
                  <div className="msg__col">
                    {!mine && many && firstOfRun && <span className="msg__name">{sender?.name.split(' ')[0]}</span>}
                    {!mine && fr.isBlocked(m.sender) ? (
                      <div className="msg__bubble is-blocked">
                        <p className="msg__body">Hidden · you blocked this person</p>
                      </div>
                    ) : (
                    <HoldBubble
                      enabled={!mine && Boolean(sender)}
                      onHold={() => sender && setMsgMenu({ person: sender, body: m.body })}
                      className={`msg__bubble${hidden ? ' is-hidden' : ''}${m.failed ? ' is-failed' : ''}`}
                    >
                      {m.tag && m.tag.titleId === conv.titleId ? (
                        !hidden && tagPoint(m.tag) && <span className="msg__stamp">{tagPoint(m.tag)}</span>
                      ) : (
                        m.tag && <TagLine tag={m.tag} title={title} />
                      )}
                      <p className="msg__body">{m.body}</p>
                      {hidden && (
                        <button type="button" className="msg__reveal" onClick={() => setRevealed((r) => new Set(r).add(m.id))}>
                          <span className="msg__reveal-title">Spoiler</span>
                          <span>
                            {title?.title ?? 'A show'} {tagPoint(m.tag!)} · you’re not there yet
                          </span>
                          <span className="msg__reveal-tap">Tap to reveal</span>
                        </button>
                      )}
                    </HoldBubble>
                    )}
                    {lastOfRun && (
                      <span className="msg__time">
                        {m.failed ? 'Not sent' : m.id < 0 ? 'Sending…' : clock(m.at)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <form className="composer" onSubmit={send}>
        {tag && (
          <div className="composer__tag">
            {tagged && <Artwork art={tagged.artwork} kind="poster" size="w92" alt="" className="composer__tag-poster" />}
            <span className="composer__tag-text">
              <b>{tagged?.title ?? 'Show'}</b>
              {tagPoint(tag) && <> · up to {tagPoint(tag)}</>}
            </span>
            <button
              type="button"
              className={`spoiler-toggle${tag.spoiler ? ' is-on' : ''}`}
              aria-pressed={tag.spoiler}
              onClick={() => setTag({ ...tag, spoiler: !tag.spoiler })}
              title="Blur for friends who haven’t seen this far"
            >
              {tag.spoiler ? 'Spoiler' : 'No spoiler'}
            </button>
            <button type="button" className="icon-btn composer__tag-x" aria-label="Remove tag" onClick={() => setTag(undefined)}>
              <Icon name="close" size={14} strokeWidth={2.4} />
            </button>
          </div>
        )}
        <div className="composer__row">
          {!conv.titleId && (
            <button type="button" className={`icon-btn composer__btn${tag ? ' is-on' : ''}`} aria-label="Tag a show or movie" onClick={() => setPicking(true)}>
              <Icon name="tag" size={22} />
            </button>
          )}
          <label className="visually-hidden" htmlFor="chat-input">
            Message
          </label>
          <textarea
            id="chat-input"
            ref={input}
            className="composer__input"
            rows={1}
            placeholder="Message"
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Desktop: Enter sends, Shift+Enter is a new line.
              if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button type="submit" className="composer__send" aria-label="Send" disabled={!text.trim()}>
            <Icon name="send" size={20} strokeWidth={2} />
          </button>
        </div>
      </form>

      {picking && (
        <TagPicker
          onPick={(t) => {
            setTag(t);
            setPicking(false);
            input.current?.focus();
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {menu && group && <GroupMenu id={id} onClose={() => setMenu(false)} />}
      {menu && conv.isDirect && <DirectMenu id={id} onClose={() => setMenu(false)} />}
      {msgMenu && !safety && (
        <Sheet title={`Message from ${msgMenu.person.name.split(' ')[0]}`} onClose={() => setMsgMenu(null)}>
          <div className="me-menu">
            <button type="button" className="me-row" onClick={() => setSafety('report')}>
              <span className="me-row__label">Report Message</span>
            </button>
            <button type="button" className="me-row" onClick={() => setSafety('block')}>
              <span className="me-row__label is-danger">Block {msgMenu.person.name.split(' ')[0]}</span>
            </button>
          </div>
        </Sheet>
      )}
      {msgMenu && safety === 'report' && <ReportSheet person={msgMenu.person} message={msgMenu.body} onClose={() => { setSafety(null); setMsgMenu(null); }} />}
      {msgMenu && safety === 'block' && <BlockSheet person={msgMenu.person} onClose={() => { setSafety(null); setMsgMenu(null); }} />}
      {menu && conv.titleId && <TitleChatMenu id={id} onClose={() => setMenu(false)} />}
    </main>
  );
}

function TagLine({ tag, title }: { tag: SpoilerTag; title?: Show }) {
  return (
    <button type="button" className="msg__tag" {...titleHold(tag.titleId)} onClick={() => navigate({ name: 'show', id: tag.titleId })}>
      {title && <Artwork art={title.artwork} kind="poster" size="w92" alt="" className="msg__tag-poster" />}
      <span>
        <b>{title?.title ?? '…'}</b>
        {tagPoint(tag) && <> · {tagPoint(tag)}</>}
      </span>
      {tag.spoiler && <span className="msg__tag-badge">Spoiler</span>}
    </button>
  );
}

/** Choose what the message is about. Your progress fills in automatically. */
function TagPicker({ onPick, onClose }: { onPick: (t: SpoilerTag) => void; onClose: () => void }) {
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  const ids = useMemo(() => [...new Set([...lib.recent, ...lib.shows])].slice(0, 40), [lib.recent, lib.shows]);
  useEffect(() => {
    for (const t of ids) {
      const p = parseTitleId(t);
      if (p) ensure(p);
    }
  }, [ids, ensure]);
  return (
    <Sheet title="What’s it about?" subtitle="Friends who haven’t seen as far as you won’t see spoilers." onClose={onClose}>
      {ids.length === 0 ? (
        <p className="friends__empty" style={{ padding: 0 }}>
          Add some shows or movies first.
        </p>
      ) : (
        <ul className="pick-titles">
          {ids.map((tid) => {
            const t = get(tid);
            if (!t) return null;
            const f = t.kind === 'tv' ? furthest(t, lib.watchedSet(tid)) : undefined;
            const caption = t.kind === 'movie' ? (lib.watchedSet(tid).has('movie') ? 'Movie · watched' : 'Movie') : f ? `You’re at S${f.season} E${f.episode}` : 'Not started';
            return (
              <li key={tid}>
                <button type="button" className="pick-title" onClick={() => onPick(tagFor(tid, t, lib))}>
                  <Artwork art={t.artwork} kind="poster" size="w92" alt="" className="rank-row__poster" />
                  <span className="rank-row__text">
                    <span className="t-row-title">{t.title || ' '}</span>
                    <span className="t-caption">{caption}</span>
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

function GroupMenu({ id, onClose }: { id: string; onClose: () => void }) {
  const chat = useChat();
  const conv = chat.get(id)!;
  const [name, setName] = useState(conv.name ?? '');
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title={chat.titleOf(conv)} subtitle={`${conv.members.length} people`} onClose={onClose}>
      <form
        className="new-list"
        onSubmit={(e) => {
          e.preventDefault();
          chat.rename(id, name);
          onClose();
        }}
      >
        <label className="visually-hidden" htmlFor="rename-chat">
          Group name
        </label>
        <input id="rename-chat" className="text-input" placeholder="Group name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="pill-btn">
          Save
        </button>
      </form>
      <ChatShortcuts id={id} onClose={onClose} />
      <ul className="person-list" style={{ marginTop: 12 }}>
        {conv.members.map((m) => (
          <li key={m.id} className="person-row">
            <span className="person-row__main">
              <Avatar person={m} size={36} />
              <span className="person-row__text">
                <span className="t-row-title">{m.name}</span>
              </span>
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="sheet__text-btn is-danger"
        onClick={async () => {
          if (!confirm) return setConfirm(true);
          const err = await chat.leave(id);
          if (err) return showToast(err);
          onClose();
          navigate({ name: 'friends' }, { replace: true });
        }}
      >
        {confirm ? 'Tap again to leave' : 'Leave Chat'}
      </button>
    </Sheet>
  );
}

function TitleChatMenu({ id, onClose }: { id: string; onClose: () => void }) {
  const chat = useChat();
  const { get } = useCatalog();
  const conv = chat.get(id)!;
  const t = get(conv.titleId!);
  const [confirm, setConfirm] = useState(false);
  const names = conv.members.map((m) => m.name.split(' ')[0]).join(', ');
  return (
    <Sheet title={t?.title ?? 'Chat'} subtitle={names} onClose={onClose}>
      <div className="me-menu">
        <button type="button" className="me-row" {...titleHold(conv.titleId!)} onClick={() => navigate({ name: 'show', id: conv.titleId! })}>
          <span className="me-row__label">Go to {t?.kind === 'movie' ? 'movie' : 'show'}</span>
          <Icon name="chevronRight" size={18} />
        </button>
        <button
          type="button"
          className="me-row"
          onClick={() => {
            chat.setArchived(id, !conv.archived);
            showToast(conv.archived ? 'Moved back to your chats' : 'Moved to Finished');
            onClose();
            if (!conv.archived) goBack();
          }}
        >
          <span className="me-row__label">{conv.archived ? 'Move back to chats' : 'Move to Finished'}</span>
        </button>
        <button
          type="button"
          className="me-row"
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            const err = await chat.leave(id);
            if (err) return showToast(err);
            onClose();
            navigate({ name: 'friends' }, { replace: true });
          }}
        >
          <span className="me-row__label is-danger">{confirm ? 'Tap again to leave' : 'Leave chat'}</span>
        </button>
      </div>
    </Sheet>
  );
}

/** "Chat about a show or movie" and "All chats with …": shared by one-on-one and group menus. */
function ChatShortcuts({ id, onClose }: { id: string; onClose: () => void }) {
  const chat = useChat();
  const conv = chat.get(id)!;
  const key = chat.keyOf(conv);
  const ids = key.split(',').filter(Boolean);
  const name = chat.titleOf(conv);
  const [picking, setPicking] = useState(false);
  return (
    <>
      <div className="me-menu" style={{ marginTop: 12 }}>
        <button type="button" className="me-row" onClick={() => setPicking(true)}>
          <span className="me-row__label">Chat about a show or movie</span>
          <Icon name="plus" size={18} />
        </button>
        <button
          type="button"
          className="me-row"
          onClick={() => {
            onClose();
            navigate({ name: 'chats', id: key });
          }}
        >
          <span className="me-row__label">All chats with {name.split(' ')[0]}</span>
          <Icon name="chevronRight" size={18} />
        </button>
      </div>
      {picking && (
        <TitlePickSheet
          subtitle={`A chat just about this, with ${name}.`}
          onClose={() => setPicking(false)}
          onPick={async (titleId) => {
            setPicking(false);
            const res = await chat.openTitle(titleId, ids);
            if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t start the chat');
            onClose();
            navigate({ name: 'chat', id: res.id });
          }}
        />
      )}
    </>
  );
}

function DirectMenu({ id, onClose }: { id: string; onClose: () => void }) {
  const [safety, setSafety] = useState<'report' | 'block' | null>(null);
  const chat = useChat();
  const me = useAccount().userId;
  const conv = chat.get(id)!;
  const friend = conv.members.find((m) => m.id !== me);
  return (
    <Sheet title={chat.titleOf(conv)} onClose={onClose}>
      <ChatShortcuts id={id} onClose={onClose} />
      {friend && (
        <div className="me-menu" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="me-row"
            onClick={() => {
              onClose();
              navigate({ name: 'friend', id: friend.id });
            }}
          >
            <span className="me-row__label">View profile</span>
            <Icon name="chevronRight" size={18} />
          </button>
          <button type="button" className="me-row" onClick={() => setSafety('report')}>
            <span className="me-row__label">Report {friend.name.split(' ')[0]}</span>
          </button>
          <button type="button" className="me-row" onClick={() => setSafety('block')}>
            <span className="me-row__label is-danger">Block {friend.name.split(' ')[0]}</span>
          </button>
        </div>
      )}
      {friend && safety === 'report' && <ReportSheet person={friend} onClose={onClose} />}
      {friend && safety === 'block' && <BlockSheet person={friend} onClose={onClose} />}
    </Sheet>
  );
}

/** A message bubble you can press and hold (someone else's) for Report and Block. */
function HoldBubble({ enabled, onHold, className, children }: { enabled: boolean; onHold: () => void; className: string; children: ReactNode }) {
  const { handlers } = useLongPress(onHold);
  return (
    <div className={className} {...(enabled ? handlers : {})}>
      {children}
    </div>
  );
}
