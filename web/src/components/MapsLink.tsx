import LocationIcon from '@atlaskit/icon/core/location';
import { labels } from '../labels';
import { directionsUrl } from '../lib/visits';

/** Opens an address in Google Maps, beside every address in the app. Nothing shows until there is an address. */
export function MapsLink({ address, mapsUrl = null }: { address: string | null | undefined; mapsUrl?: string | null }) {
  const href = directionsUrl({ mapsUrl, address: address?.replace(/\s*\n\s*/g, ', ').trim() || null });
  if (!href) return null;
  return (
    <a className="maps-link" href={href} target="_blank" rel="noreferrer">
      <LocationIcon label="" size="small" color="currentColor" />
      {labels.visits.maps}
    </a>
  );
}
