import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const INDIA_CENTER = [22.5937, 78.9629];
const INDIA_DEFAULT_ZOOM = 5;
const DELHI_MUNICIPAL_CENTER = [28.625, 77.215];

const LEAFLET_DENSITY_STYLES = {
  High: {
    color: '#dc2626',
    fillColor: '#ef4444',
    textColor: '#991b1b',
    badgeBg: '#fef2f2',
    badgeBorder: '#fca5a5',
  },
  Medium: {
    color: '#d97706',
    fillColor: '#f59e0b',
    textColor: '#92400e',
    badgeBg: '#fffbeb',
    badgeBorder: '#fcd34d',
  },
  Low: {
    color: '#0d9488',
    fillColor: '#14b8a6',
    textColor: '#0f766e',
    badgeBg: '#f0fdfa',
    badgeBorder: '#5eead4',
  },
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function WardLeafletMap({
  wardData = [],
  selectedWard,
  hoveredWard,
  onSelectWard,
  onHoverWard,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const hasFittedInitialBoundsRef = useRef(false);

  const onSelectRef = useRef(onSelectWard);
  const onHoverRef = useRef(onHoverWard);
  onSelectRef.current = onSelectWard;
  onHoverRef.current = onHoverWard;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DELHI_MUNICIPAL_CENTER,
      zoom: 11,
      minZoom: 4,
      maxZoom: 16,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ pan: false });
      }
    };

    const timer = setTimeout(invalidate, 120);
    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(invalidate);
      resizeObserver.observe(el);
    }

    return () => {
      clearTimeout(timer);
      if (resizeObserver) resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      hasFittedInitialBoundsRef.current = false;
    };
  }, []);

  // Update polygons and ward labels when wardData or selection changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints = [];

    for (const ward of wardData) {
      const palette = LEAFLET_DENSITY_STYLES[ward.densityLevel] || LEAFLET_DENSITY_STYLES.Low;
      const isSelected = selectedWard === ward.id;
      const isHovered = hoveredWard === ward.id;

      const hasBoundary = Array.isArray(ward.boundary) && ward.boundary.length >= 3;
      const hasCenter = typeof ward.lat === 'number' && typeof ward.lng === 'number';
      if (!hasBoundary && !hasCenter) continue;

      const tooltipHtml = `
        <div style="font-family: Inter, system-ui, sans-serif; min-width: 150px;">
          <div style="font-weight: 700; color: #15263f; font-size: 12px;">
            ${escapeHtml(ward.name)} · ${escapeHtml(ward.zone)} Zone
          </div>
          <div style="font-size: 11px; color: #4b5563; margin-top: 3px;">
            Total: <strong>${escapeHtml(ward.total)}</strong> · Resolved: <strong>${escapeHtml(ward.resolved)}</strong>
          </div>
          <div style="font-size: 11px; color: #4b5563;">
            Pending: <strong>${escapeHtml(ward.pending)}</strong> · Repeat: <strong style="color:#dc2626;">${escapeHtml(ward.repeats)}</strong>
          </div>
          <div style="font-size: 10px; color: ${palette.textColor}; font-weight: 600; margin-top: 3px;">
            ${escapeHtml(ward.densityLevel)} Density (${escapeHtml(ward.densityPer10k)} per 10k)
          </div>
        </div>
      `;

      if (hasBoundary) {
        ward.boundary.forEach((pt) => boundsPoints.push(pt));

        const polygon = L.polygon(ward.boundary, {
          color: isSelected ? '#1e3459' : palette.color,
          weight: isSelected ? 3 : isHovered ? 2.5 : 1.75,
          opacity: 0.95,
          fillColor: palette.fillColor,
          fillOpacity: isSelected ? 0.5 : isHovered ? 0.46 : 0.32,
        });

        polygon.bindTooltip(tooltipHtml, {
          sticky: true,
          direction: 'top',
          opacity: 0.96,
        });

        polygon.on('click', () => onSelectRef.current?.(ward.id));
        polygon.on('mouseover', () => onHoverRef.current?.(ward.id));
        polygon.on('mouseout', () => onHoverRef.current?.(null));
        polygon.addTo(group);
      }

      if (hasCenter) {
        boundsPoints.push([ward.lat, ward.lng]);

        const labelIcon = L.divIcon({
          className: 'ward-leaflet-label',
          iconSize: [112, 44],
          iconAnchor: [56, 22],
          html: `
            <div style="
              background: ${isSelected ? '#1e3459' : 'rgba(255,255,255,0.94)'};
              color: ${isSelected ? '#ffffff' : '#15263f'};
              border: 1.5px solid ${isSelected ? '#1e3459' : palette.badgeBorder};
              border-radius: 8px;
              padding: 4px 8px;
              text-align: center;
              box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14);
              font-family: Inter, system-ui, sans-serif;
              cursor: pointer;
              line-height: 1.2;
            ">
              <div style="font-size: 11px; font-weight: 700; white-space: nowrap;">
                ${escapeHtml(ward.name)} · ${escapeHtml(ward.zone)}
              </div>
              <div style="font-size: 10px; font-weight: 600; color: ${isSelected ? '#99eed3' : palette.textColor}; margin-top: 2px; white-space: nowrap;">
                ${escapeHtml(ward.total)} complaints · ${escapeHtml(ward.densityLevel)}
              </div>
            </div>
          `,
        });

        const marker = L.marker([ward.lat, ward.lng], {
          icon: labelIcon,
          keyboard: true,
          title: `${ward.name} (${ward.zone} Zone) — ${ward.total} complaints`,
        });

        marker.bindTooltip(tooltipHtml, {
          direction: 'top',
          offset: [0, -18],
          opacity: 0.96,
        });

        marker.on('click', () => onSelectRef.current?.(ward.id));
        marker.on('mouseover', () => onHoverRef.current?.(ward.id));
        marker.on('mouseout', () => onHoverRef.current?.(null));
        marker.addTo(group);
      }
    }

    if (!hasFittedInitialBoundsRef.current && boundsPoints.length > 0) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [28, 28], maxZoom: 12 });
      hasFittedInitialBoundsRef.current = true;
    }
  }, [wardData, selectedWard, hoveredWard]);

  const handleFitWards = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = [];
    for (const w of wardData) {
      if (Array.isArray(w.boundary)) {
        w.boundary.forEach((pt) => pts.push(pt));
      } else if (typeof w.lat === 'number' && typeof w.lng === 'number') {
        pts.push([w.lat, w.lng]);
      }
    }
    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts), { padding: [28, 28], maxZoom: 12 });
    } else {
      map.setView(DELHI_MUNICIPAL_CENTER, 11);
    }
  };

  const handleIndiaView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(INDIA_CENTER, INDIA_DEFAULT_ZOOM);
  };

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className="w-full h-[360px] sm:h-[400px] rounded-xl border border-gray-200 overflow-hidden bg-gray-100 z-0"
      />
      <div className="absolute top-3 right-3 z-[450] flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleFitWards}
          className="px-2.5 py-1.5 rounded-md bg-white/95 hover:bg-white text-navy-800 border border-gray-200 shadow-sm text-xs font-medium transition-colors"
        >
          Fit Wards
        </button>
        <button
          type="button"
          onClick={handleIndiaView}
          className="px-2.5 py-1.5 rounded-md bg-white/95 hover:bg-white text-navy-800 border border-gray-200 shadow-sm text-xs font-medium transition-colors"
        >
          India View
        </button>
      </div>
    </div>
  );
}
