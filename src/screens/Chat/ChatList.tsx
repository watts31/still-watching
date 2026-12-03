import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { navigate } from '../../lib/router';
import { useCatalog } from '../../state/catalog';
import { useChat, type Conversation } from '../../state/chat';
import { useLibrary } from '../../state/library';
import { hasSeen } from './chatUtils';
import { since } from './chatUtils';
import { NewChatSheet } from './NewChatSheet';
import { useAccount } from '../../state/account';

function Preview({ c }: { c: Conversation }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const me = useAccount().userId;
  const m = c.last;
  if (!m) return <>No messages yet</>;
  const who = m.sender === me ? 'You: ' : c.isDirect ? '' : `${c.members.find((p) => p.id === m.sender)?.name.split(' ')[0] ?? 'Someone'}: `;
  if (m.tag && m.sender !== me && !hasSeen(m.tag, lib)) return <>{who}🔒 Spoiler for {get(m.tag.titleId)?.title ?? 'a show'}</>;
  return (
    <>
      {who}
      {m.body}
    </>
  );
}

/** Chats on the Friends tab: newest first, unread in bold with a count. */
export function ChatList() {
  const chat = useChat();
  const me = useAccount().userId;
  const [starting, setStarting] = useState(false);

  return (
    <section className="friends__section" aria-labelledby="chats">
      <div className="friends__head friends__head--row">
        <h2 id="chats" className="t-section-title">
          Chats {chat.unreadTotal > 0 && <span className="count-badge">{chat.unreadTotal}</span>}
        </h2>
        <button type="button" className="section__link" onClick={() => setStarting(true)}>
          New Chat
        </button>
      </div>
      {chat.conversations.length === 0 ? (
        <p className="friends__empty">{chat.ready ? 'No chats yet. Start one with a friend, or a group for your watch party.' : 'Loading…'}</p>
      ) : (
        <ul className="person-list">
          {chat.conversations.map((c) => {
            const others = c.members.filter((m) => m.id !== me);
            return (
              <li key={c.id} className={`person-row chat-row${c.unread ? ' is-unread' : ''}`}>
                <button type="button" className="person-row__main" onClick={() => navigate({ name: 'chat', id: c.id })}>
                  {others.length > 1 ? (
                    <span className="chat-row__group" aria-hidden="true">
                      <Avatar person={others[0]} size={30} />
                      <Avatar person={others[1]} size={30} />
                    </span>
                  ) : (
                    <Avatar person={others[0] ?? c.members[0]} size={44} />
                  )}
                  <span className="person-row__text">
                    <span className="t-row-title">{chat.titleOf(c)}</span>
                    <span className="t-caption chat-row__preview">
                      <Preview c={c} />
                    </span>
                  </span>
                </button>
                <span className="chat-row__meta">
                  <span className="t-caption">{c.last ? since(c.last.at) : ''}</span>
                  {c.unread > 0 && <span className="count-badge">{c.unread}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {starting && <NewChatSheet onClose={() => setStarting(false)} />}
    </section>
  );
}
