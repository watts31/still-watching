import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';

/** One button for "with friends" on a show or movie: recommend it, or start a chat about it. */
export function ShareSheet({ title, onRecommend, onTalk, onClose }: { title: string; onRecommend: () => void; onTalk: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="me-menu share-menu">
        <button type="button" className="me-row" onClick={onRecommend}>
          <span className="share-menu__icon" aria-hidden="true">
            <Icon name="send" size={18} />
          </span>
          <span className="share-menu__text">
            <span className="me-row__label">Recommend to a friend</span>
            <span className="t-caption">Goes on your Swap List with them</span>
          </span>
        </button>
        <button type="button" className="me-row" onClick={onTalk}>
          <span className="share-menu__icon" aria-hidden="true">
            <Icon name="chat" size={18} />
          </span>
          <span className="share-menu__text">
            <span className="me-row__label">Talk about it</span>
            <span className="t-caption">A spoiler-safe chat just for this</span>
          </span>
        </button>
      </div>
    </Sheet>
  );
}
