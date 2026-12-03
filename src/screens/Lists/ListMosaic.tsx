import { Artwork } from '../../components/Artwork';
import { useCatalog } from '../../state/catalog';

/** Up to four posters in a 2×2 square: a list's cover. */
export function ListMosaic({ showIds }: { showIds: string[] }) {
  const catalog = useCatalog();
  const cells = [0, 1, 2, 3].map((i) => (showIds[i] ? catalog.get(showIds[i]) : undefined));
  return (
    <span className="mosaic" aria-hidden="true">
      {cells.map((show, i) =>
        show ? <Artwork key={i} art={show.artwork} kind="poster" size="w92" className="mosaic__cell" /> : <span key={i} className="mosaic__cell mosaic__cell--empty" />,
      )}
    </span>
  );
}
