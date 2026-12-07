import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/** Press-and-hold menu for a show on Home: pin it to the top (or unpin), or open it. */
export function PinSheet({ showId, onClose }: { showId: string; onClose: () => void }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const title = get(showId)?.title ?? 'This show';
  const pinned = lib.pinned === showId;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="me-menu share-menu">
        <button
          type="button"
          className="me-row"
          onClick={() => {
            lib.setPinned(pinned ? undefined : showId);
            showToast(pinned ? 'Unpinned' : `${title} pinned to the top`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            onClose();
          }}
        >
          <span className="share-menu__icon" aria-hidden="true">
            <Icon name="pin" size={18} />
          </span>
          <span className="share-menu__text">
            <span className="me-row__label">{pinned ? 'Unpin' : 'Pin to Top'}</span>
            <span className="t-caption">{pinned ? 'Back to the show you watched most recently' : 'Keeps it in the big banner on Home'}</span>
          </span>
        </button>
        <button
          type="button"
          className="me-row"
          onClick={() => {
            onClose();
            navigate({ name: 'show', id: showId });
          }}
        >
          <span className="share-menu__icon" aria-hidden="true">
            <Icon name="play" size={16} />
          </span>
          <span className="share-menu__text">
            <span className="me-row__label">Go to Show</span>
          </span>
        </button>
      </div>
    </Sheet>
  );
}
