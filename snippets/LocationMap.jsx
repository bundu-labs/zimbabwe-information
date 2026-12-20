/**
 * LocationMap - a Nyuchi Maps map of one place (or a few), for destination
 * and place pages.
 *
 * The map is Nyuchi Maps' embed page (https://maps.nyuchi.com/embed/) in a
 * lazy iframe: the map library and tiles load only when the reader scrolls
 * near the map, so a page costs nothing extra until then. maps.nyuchi.com
 * only lets the sites in its ALLOWED_ORIGINS frame the embed; travel-info.co.zw
 * must be on that list.
 *
 * Every coordinate must come from a cited source (normally the OpenStreetMap
 * object, linked in the page's "## Sources" section). Never estimate one.
 *
 * @param {number} lat - Latitude of the place (the pin)
 * @param {number} lng - Longitude of the place (the pin)
 * @param {number} zoom - Zoom level 1-18 (default 12)
 * @param {string} title - Place name, used for the map's accessible label
 * @param {boolean} showMarker - Whether to pin lat/lng (default true)
 * @param {Array<{lat:number,lng:number}>} points - Extra pins (optional)
 * @param {string} height - Map height (default "400px")
 *
 * Usage in MDX:
 * import { LocationMap } from '/snippets/LocationMap.jsx';
 * <LocationMap lat={-17.9243} lng={25.8572} zoom={14} title="Victoria Falls" />
 */
export const LocationMap = ({
  lat,
  lng,
  zoom = 12,
  title = "Location",
  showMarker = true,
  points = [],
  height = "400px",
}) => {
  const ok = (n, limit) =>
    typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= limit;
  if (!ok(lat, 85) || !ok(lng, 180)) {
    return (
      <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg text-center text-gray-600 dark:text-gray-400">
        Map coordinates not available
      </div>
    );
  }
  const base = "https://maps.nyuchi.com";
  // The embed takes "lng,lat" pairs; markers are separated by "|" (max 50).
  const pins = [
    ...(showMarker ? [{ lat, lng }] : []),
    ...points.filter((p) => p && ok(p.lat, 85) && ok(p.lng, 180)),
  ]
    .slice(0, 50)
    .map((p) => `${p.lng},${p.lat}`)
    .join("|");
  const query = new URLSearchParams({
    center: `${lng},${lat}`,
    zoom: String(zoom),
    label: `Map of ${title}`,
  });
  if (pins) query.set("markers", pins);
  const mapUrl = `${base}/embed/?${query.toString()}`;
  // The Explorer keeps its view in the hash: #zoom/lat/lng.
  const fullMapUrl = `${base}/explorer/#${zoom}/${lat}/${lng}`;
  return (
    <div className="my-6">
      {/* GPS Coordinates Display */}
      <div className="flex flex-wrap items-center gap-4 mb-3 text-sm">
        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
          <span className="font-mono">
            {Math.abs(lat).toFixed(4)}°{lat >= 0 ? "N" : "S"},{" "}
            {Math.abs(lng).toFixed(4)}°{lng >= 0 ? "E" : "W"}
          </span>
        </div>
        <a
          href={fullMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-600 hover:text-primary-700 dark:text-primary-400 hover:underline"
        >
          View larger map →
        </a>
      </div>
      {/* Map Container */}
      <div
        className="relative rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700"
        style={{ height }}
      >
        <iframe
          src={mapUrl}
          style={{
            width: "100%",
            height: "100%",
            border: 0,
          }}
          title={`Map of ${title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          allowFullScreen
        />
      </div>
      {/* Attribution */}
      <div className="mt-2 text-xs text-gray-500 dark:text-gray-500">
        Map by{" "}
        <a
          href={base}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          Nyuchi Maps
        </a>
        . Map data ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          OpenStreetMap contributors
        </a>
      </div>
    </div>
  );
};
