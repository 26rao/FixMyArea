import React, { useState, useMemo, useEffect } from "react";
import { Issue } from "../types";
import { 
  MapPin, 
  AlertTriangle, 
  CloudRain, 
  Wind, 
  Layers, 
  Map as MapIcon, 
  SlidersHorizontal, 
  CheckCircle, 
  Flame, 
  ShieldAlert,
  HelpCircle,
  Compass
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface MapComponentProps {
  issues: Issue[];
  selectedIssueId: string | null;
  onSelectIssue: (id: string) => void;
  onSetCoordinates: (lat: number, lng: number, address: string) => void;
  pinCoordinates: { lat: number; lng: number } | null;
}

const GOOGLE_MAPS_API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  "";

const hasValidKey = Boolean(GOOGLE_MAPS_API_KEY) && GOOGLE_MAPS_API_KEY !== "YOUR_API_KEY" && GOOGLE_MAPS_API_KEY.length > 10;

/** Small banner shown at the bottom of the SVG fallback map when no Maps API key is configured. */
function NoApiKeyBanner() {
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[90%] max-w-md bg-slate-900/90 backdrop-blur-sm border border-slate-700 rounded-xl p-3 shadow-xl text-[9px] font-mono text-slate-300">
      <div className="flex items-start gap-2">
        <span className="text-yellow-400 text-base leading-none flex-shrink-0">⚡</span>
        <div>
          <div className="font-bold text-white text-[10px] mb-0.5">SVG Vector Engine Active — Real Maps Unavailable</div>
          <p className="text-slate-400 leading-relaxed">
            Add <code className="bg-slate-800 text-emerald-400 px-1 rounded">GOOGLE_MAPS_PLATFORM_KEY</code> to your <code className="bg-slate-800 text-amber-400 px-1 rounded">.env.local</code> to enable live satellite maps, geocoding & street view.
          </p>
          <a
            href="https://console.cloud.google.com/apis/credentials"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline"
          >
            Get a free API key → Google Cloud Console
          </a>
        </div>
      </div>
    </div>
  );
}

export default function MapComponent({
  issues,
  selectedIssueId,
  onSelectIssue,
  onSetCoordinates,
  pinCoordinates,
}: MapComponentProps) {
  // Toggle between live Google Maps and the high-density custom SVG vector engine
  const [mapEngine, setMapEngine] = useState<"google" | "vector">(hasValidKey ? "google" : "vector");
  const [viewMode, setViewMode] = useState<"standard" | "heatmap" | "cluster">("standard");
  const [weatherOverlay, setWeatherOverlay] = useState(false);

  // Filters state
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterRadius, setFilterRadius] = useState<number>(0); // 0 means unlimited
  const [showMyReportsOnly, setShowMyReportsOnly] = useState(false);

  // Default SF Center
  const sfCenter = { lat: 37.7749, lng: -122.4194 };

  // SVG dimensions for Vector engine
  const width = 800;
  const height = 500;

  // Lat/Lng translation bounds (San Francisco roughly)
  const bounds = {
    minLat: 37.73,
    maxLat: 37.79,
    minLng: -122.50,
    maxLng: -122.40,
  };

  // Convert GPS Coordinates to SVG X, Y
  const getCoordinates = (lat: number, lng: number) => {
    const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * width;
    const y = (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * height;
    return { x, y };
  };

  // Category Color Map
  const getCategoryColor = (category: string) => {
    switch (category) {
      case "pothole": return "#ef4444"; // Red
      case "water leak": return "#3b82f6"; // Blue
      case "garbage": return "#f59e0b"; // Amber
      case "streetlight": return "#eab308"; // Yellow
      case "flooding": return "#06b6d4"; // Cyan
      default: return "#10b981"; // Emerald
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "pothole": return "🔴";
      case "water leak": return "💧";
      case "garbage": return "🗑️";
      case "streetlight": return "💡";
      case "flooding": return "🌊";
      default: return "⚠️";
    }
  };

  // Apply filtering rules to issues
  const filteredIssues = useMemo(() => {
    return issues.filter(issue => {
      // Category Filter
      if (filterCategory !== "all" && issue.category !== filterCategory) return false;
      
      // Status Filter
      if (filterStatus !== "all" && issue.status !== filterStatus) return false;

      // Radius filter (compared against SF center as a simple reference)
      if (filterRadius > 0) {
        const R = 6371; // earth radius in km
        const dLat = (issue.lat - sfCenter.lat) * Math.PI / 180;
        const dLng = (issue.lng - sfCenter.lng) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(sfCenter.lat * Math.PI / 180) * Math.cos(issue.lat * Math.PI / 180) *
                  Math.sin(dLng/2) * Math.sin(dLng/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c; // in km
        if (distance > filterRadius) return false;
      }

      return true;
    });
  }, [issues, filterCategory, filterStatus, filterRadius]);

  // Compute Heatmap Gradients for Vector Engine
  const heatmapGradients = useMemo(() => {
    return filteredIssues.map(issue => {
      const { x, y } = getCoordinates(issue.lat, issue.lng);
      return { x, y, color: getCategoryColor(issue.category), intensity: (issue.urgencyScore || 5) / 10 };
    });
  }, [filteredIssues]);

  // Vector Engine features (park, water, roads)
  const mapFeatures = useMemo(() => {
    return {
      park: { x: 50, y: 180, w: 250, h: 120 },
      bay: { d: `M 650 0 L 800 0 L 800 500 L 720 500 Q 690 350 630 250 T 650 0 Z` },
      roads: [
        { d: "M 0 100 L 800 100", name: "Geary Blvd" },
        { d: "M 0 250 L 800 250", name: "Fulton St / Market St" },
        { d: "M 0 400 L 800 400", name: "Cesar Chavez St" },
        { d: "M 150 0 L 150 500", name: "19th Avenue" },
        { d: "M 400 0 L 400 500", name: "Van Ness Avenue" },
        { d: "M 600 0 L 600 500", name: "Third Street" },
        { d: "M 100 500 Q 350 380 650 150 T 800 50", name: "US-101 Highway" }
      ]
    };
  }, []);

  // Vector map click coordinator
  const handleVectorMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const pctX = clickX / rect.width;
    const pctY = clickY / rect.height;

    const clickLng = bounds.minLng + pctX * (bounds.maxLng - bounds.minLng);
    const clickLat = bounds.minLat + (1 - pctY) * (bounds.maxLat - bounds.minLat);

    let mockStreet = "Golden Gate Av";
    if (pctX < 0.3) mockStreet = "Great Highway";
    else if (pctX > 0.7) mockStreet = "Embarcadero";
    else if (pctY > 0.7) mockStreet = "Mission St";
    else if (pctY < 0.3) mockStreet = "Geneva Av";

    const mockNum = Math.floor(100 + Math.random() * 2000);
    const mockAddress = `${mockNum} ${mockStreet}, San Francisco, CA`;

    onSetCoordinates(clickLat, clickLng, mockAddress);
  };

  return (
    <div id="map-container-main" className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm relative text-[#1E2937] flex flex-col" style={{ minHeight: "480px" }}>
      
      {/* MAP CONTROLS & ENGINES HEADER */}
      <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-col gap-3 z-10">
        
        {/* Top bar: Engine Selector + View Modes */}
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] animate-pulse" />
            <span className="font-display text-xs text-[#0F172A] font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Compass size={14} className="text-[#14B8A6]" />
              Complaint Map
            </span>

            {/* Engine Toggle */}
            <div className="flex bg-slate-200/50 p-0.5 rounded-lg border border-slate-350/30">
              <button
                onClick={() => setMapEngine("google")}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold rounded-md transition-all cursor-pointer ${
                  mapEngine === "google"
                    ? "bg-[#14B8A6] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                title="Use live street map powered by Leaflet"
              >
                🛰️ Real Map Live
              </button>
              <button
                onClick={() => setMapEngine("vector")}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold rounded-md transition-all cursor-pointer ${
                  mapEngine === "vector"
                    ? "bg-[#0F172A] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                title="Use offline vector map engine"
              >
                🎮 High-Density Vector
              </button>
            </div>
          </div>

          {/* Map Layer View Mode (Standard vs Heatmap) */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setViewMode("standard")}
              className={`px-2 py-1 text-[11px] font-mono rounded border transition-all flex items-center gap-1 ${
                viewMode === "standard"
                  ? "bg-slate-900 text-white border-slate-900 font-bold"
                  : "bg-white text-slate-500 border-slate-200 hover:text-slate-800"
              }`}
            >
              <MapIcon size={12} />
              Layers
            </button>
            <button
              onClick={() => setViewMode("heatmap")}
              className={`px-2 py-1 text-[11px] font-mono rounded border transition-all flex items-center gap-1 ${
                viewMode === "heatmap"
                  ? "bg-red-500 text-white border-red-500 font-bold"
                  : "bg-white text-slate-500 border-slate-200 hover:text-slate-800"
              }`}
            >
              <Flame size={12} />
              Heatmap
            </button>
            <button
              onClick={() => setWeatherOverlay(!weatherOverlay)}
              className={`p-1.5 rounded border transition-all ${
                weatherOverlay ? "bg-cyan-500 text-white border-cyan-500" : "bg-white text-slate-400 border-slate-200 hover:text-slate-700"
              }`}
              title="Toggle Live Climate Risk overlay"
            >
              <CloudRain size={13} />
            </button>
          </div>
        </div>

        {/* BOTTOM BAR: FILTERS CONTROL */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/50">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 font-bold uppercase font-mono mr-1">
            <SlidersHorizontal size={11} className="text-slate-400" />
            Filters:
          </div>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="bg-white border border-slate-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-amber-500 text-slate-700 font-mono"
          >
            <option value="all">📁 All Categories</option>
            <option value="pothole">🔴 Potholes</option>
            <option value="water leak">💧 Water Leaks</option>
            <option value="garbage">🗑️ Garbage Dump</option>
            <option value="streetlight">💡 Streetlights</option>
            <option value="flooding">🌊 Flooding</option>
          </select>

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-white border border-slate-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-amber-500 text-slate-700 font-mono"
          >
            <option value="all">⚙️ All Statuses</option>
            <option value="reported">Reported</option>
            <option value="verified">Verified</option>
            <option value="prioritized">Prioritized</option>
            <option value="coordinated">Coordinated</option>
            <option value="resolving">Resolving</option>
            <option value="resolved">Resolved</option>
          </select>

          {/* Radius Filter */}
          <select
            value={filterRadius}
            onChange={(e) => setFilterRadius(Number(e.target.value))}
            className="bg-white border border-slate-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-amber-500 text-slate-700 font-mono"
          >
            <option value="0">🌐 Global (SF Wide)</option>
            <option value="0.5">📍 Within 500m</option>
            <option value="1">📍 Within 1km</option>
            <option value="5">📍 Within 5km</option>
          </select>

          {/* Active Counters display */}
          <div className="ml-auto text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded">
            Filtered: <strong className="text-[#0f172a]">{filteredIssues.length}</strong> / {issues.length}
          </div>
        </div>

      </div>

      {/* CORE RENDERER BOX */}
      <div className="relative flex-1 bg-slate-950 w-full" style={{ minHeight: "380px" }}>

        {/* 1. REAL MAP ENGINE (Leaflet.js) */}
        {mapEngine === "google" && (
          <div className="w-full h-full absolute inset-0 bg-slate-900" style={{ zIndex: 1 }}>
            <LeafletMapRenderer
              issues={filteredIssues}
              viewMode={viewMode}
              weatherOverlay={weatherOverlay}
              selectedIssueId={selectedIssueId}
              onSelectIssue={onSelectIssue}
              onSetCoordinates={onSetCoordinates}
              pinCoordinates={pinCoordinates}
              sfCenter={sfCenter}
              getCategoryColor={getCategoryColor}
            />
          </div>
        )}

        {/* 2. VECTOR ENGINE FALLBACK */}
        {mapEngine === "vector" && (
          <div className="w-full h-full relative" style={{ minHeight: "380px", height: "100%" }}>
            {!hasValidKey && <NoApiKeyBanner />}
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-full cursor-crosshair select-none bg-[#f8fafc]"
              style={{
                backgroundImage: "linear-gradient(#cbd5e1 1px, transparent 1px), linear-gradient(90deg, #cbd5e1 1px, transparent 1px)",
                backgroundSize: "20px 20px"
              }}
              onClick={handleVectorMapClick}
            >
              {/* Water Area */}
              <path d={mapFeatures.bay.d} fill="#bfdbfe" opacity="0.65" />

              {/* Golden Gate Park Representation */}
              <rect
                x={mapFeatures.park.x}
                y={mapFeatures.park.y}
                width={mapFeatures.park.w}
                height={mapFeatures.park.h}
                fill="#d1fae5"
                rx="8"
                opacity="0.8"
              />
              <text
                x={mapFeatures.park.x + mapFeatures.park.w / 2}
                y={mapFeatures.park.y + mapFeatures.park.h / 2 + 4}
                fill="#065f46"
                fontFamily="monospace"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
                opacity="0.85"
              >
                Golden Gate Park (Green Cover Offset)
              </text>

              {/* Road networks */}
              {mapFeatures.roads.map((road, i) => (
                <path
                  key={i}
                  d={road.d}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              ))}

              {/* Street Labels */}
              <text x="350" y="90" fill="#64748b" fontSize="8" fontFamily="monospace" fontWeight="semibold">Geary Blvd</text>
              <text x="50" y="240" fill="#64748b" fontSize="8" fontFamily="monospace" fontWeight="semibold">Fulton St</text>
              <text x="410" y="450" fill="#64748b" fontSize="8" fontFamily="monospace" fontWeight="semibold">Van Ness Av</text>

              {/* Weather Alert / Fog Area Overlay */}
              {weatherOverlay && (
                <g opacity="0.12">
                  <circle cx="150" cy="100" r="140" fill="#94a3b8" filter="url(#fog-blur)" />
                  <circle cx="500" cy="380" r="160" fill="#06b6d4" filter="url(#fog-blur)" />
                </g>
              )}

              {/* HEATMAP LAYER */}
              {viewMode === "heatmap" && (
                <g>
                  {heatmapGradients.map((grad, i) => (
                    <circle
                      key={i}
                      cx={grad.x}
                      cy={grad.y}
                      r={45 * grad.intensity}
                      fill={grad.color}
                      opacity="0.35"
                      filter="url(#blur-filter)"
                    />
                  ))}
                </g>
              )}

              {/* STANDARD VIEW: ISSUE MARKERS */}
              {viewMode === "standard" && (
                <g>
                  {filteredIssues.map(issue => {
                    if (issue.duplicateOf) return null; // hide duplicate markers on map

                    const { x, y } = getCoordinates(issue.lat, issue.lng);
                    const color = getCategoryColor(issue.category);
                    const isSelected = selectedIssueId === issue.id;

                    return (
                      <g key={issue.id} className="cursor-pointer group" onClick={(e) => {
                        e.stopPropagation();
                        onSelectIssue(issue.id);
                      }}>
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 16 : 8}
                          fill={color}
                          opacity={isSelected ? "0.4" : "0.2"}
                          className={isSelected ? "animate-ping" : "group-hover:opacity-30 transition-opacity"}
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 6 : 4}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />

                        {/* Quick details bubble on hover */}
                        <g className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none duration-150">
                          <rect
                            x={x - 70}
                            y={y - 34}
                            width="140"
                            height="22"
                            rx="4"
                            fill="#0f172a"
                            stroke="#e2e8f0"
                            strokeWidth="1"
                          />
                          <text
                            x={x}
                            y={y - 20}
                            fill="#ffffff"
                            fontSize="8"
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            {getCategoryIcon(issue.category)} {issue.title.slice(0, 15)}...
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* COORDINATES INTERACTIVE PIN */}
              <AnimatePresence>
                {pinCoordinates && (
                  <g>
                    {(() => {
                      const { x, y } = getCoordinates(pinCoordinates.lat, pinCoordinates.lng);
                      return (
                        <g>
                          <circle
                            cx={x}
                            cy={y}
                            r={24}
                            fill="#10b981"
                            opacity="0.2"
                            className="animate-pulse"
                          />
                          <path
                            d={`M ${x} ${y} C ${x-6} ${y-15} ${x-10} ${y-22} ${x-10} ${y-28} A 10 10 0 1 1 ${x+10} ${y-28} C ${x+10} ${y-22} ${x+6} ${y-15} ${x} ${y} Z`}
                            fill="#10b981"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                          <circle cx={x} cy={y-28} r="4" fill="#ffffff" />
                          
                          <rect
                            x={x - 60}
                            y={y + 12}
                            width="120"
                            height="24"
                            rx="4"
                            fill="#d1fae5"
                            stroke="#10b981"
                            strokeWidth="1"
                          />
                          <text
                            x={x}
                            y={y + 27}
                            fill="#065f46"
                            fontSize="8"
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            📍 PIN PLACED
                          </text>
                        </g>
                      );
                    })()}
                  </g>
                )}
              </AnimatePresence>

              {/* Filters Definition */}
              <defs>
                <filter id="blur-filter" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="12" />
                </filter>
                <filter id="fog-blur" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="20" />
                </filter>
              </defs>
            </svg>

            {/* Instruction Banner overlay */}
            <div className="absolute bottom-3 left-3 bg-white/95 border border-[#e2e8f0] px-3 py-2 rounded font-mono text-[9px] text-slate-600 pointer-events-none shadow-sm max-w-[360px] leading-normal">
              💡 <strong className="text-amber-500 font-bold">Vector Mode:</strong> Click any blank space on map to drop a custom GPS pin. Toggle <strong className="text-blue-500 font-bold">Google Maps Live</strong> above to use live maps.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * LEAFLET MAP INTEGRATION COMPONENT wrapper
 */
interface LeafletMapRendererProps {
  issues: Issue[];
  viewMode: "standard" | "heatmap" | "cluster";
  weatherOverlay: boolean;
  selectedIssueId: string | null;
  onSelectIssue: (id: string) => void;
  onSetCoordinates: (lat: number, lng: number, address: string) => void;
  pinCoordinates: { lat: number; lng: number } | null;
  sfCenter: { lat: number; lng: number };
  getCategoryColor: (category: string) => string;
}

function LeafletMapRenderer({
  issues,
  viewMode,
  weatherOverlay,
  selectedIssueId,
  onSelectIssue,
  onSetCoordinates,
  pinCoordinates,
  sfCenter,
  getCategoryColor
}: LeafletMapRendererProps) {
  // Fix Leaflet default marker icons issue in Vite
  useEffect(() => {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
      iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
    });
  }, []);

  // Custom marker generator with matching category colors
  const createColoredIcon = (color: string, isSelected: boolean) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${isSelected ? 36 : 26}" height="${isSelected ? 36 : 26}">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
    </svg>`;
    return L.icon({
      iconUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
      iconSize: isSelected ? [36, 36] : [26, 26],
      iconAnchor: isSelected ? [18, 36] : [13, 26],
      popupAnchor: [0, -32],
    });
  };

  const handleMapClick = (lat: number, lng: number) => {
    // Drop pin and estimate address locally
    const mockNum = Math.floor(100 + Math.random() * 2000);
    const mockStreet = "Civic Road";
    const mockAddress = `${mockNum} ${mockStreet}, San Francisco, CA`;
    onSetCoordinates(lat, lng, mockAddress);
  };

  const openInGoogleMaps = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, "_blank");
  };

  return (
    <div className="w-full h-full relative" style={{ minHeight: "380px", height: "100%" }}>
      <MapContainer
        center={[sfCenter.lat, sfCenter.lng]}
        zoom={13}
        style={{ width: "100%", height: "100%", zIndex: 1 }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        <MapEventsHandler onMapClick={handleMapClick} />

        {/* Render standard markers */}
        {viewMode !== "heatmap" && issues.map((issue) => {
          if (issue.duplicateOf) return null;
          const isSelected = selectedIssueId === issue.id;
          const color = getCategoryColor(issue.category);

          return (
            <Marker
              key={issue.id}
              position={[issue.lat, issue.lng]}
              icon={createColoredIcon(color, isSelected)}
              eventHandlers={{
                click: () => onSelectIssue(issue.id)
              }}
            >
              <Popup>
                <div className="text-xs font-sans max-w-[180px] text-slate-800">
                  <div className="font-bold text-slate-900 text-sm mb-1">{issue.title}</div>
                  <div className="text-slate-500 mb-1.5">{issue.address}</div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                    <span className="uppercase">{issue.category}</span>
                    <span className="font-bold text-teal-600 uppercase">{issue.status}</span>
                  </div>
                  <button
                    onClick={() => openInGoogleMaps(issue.lat, issue.lng)}
                    className="w-full mt-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-700 font-semibold rounded text-center block border border-teal-200 transition-colors cursor-pointer text-[10px]"
                  >
                    Open in Google Maps →
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Heatmap density layers */}
        {viewMode === "heatmap" && issues.map((issue) => {
          if (issue.duplicateOf) return null;
          const color = getCategoryColor(issue.category);
          return (
            <Circle
              key={`heatmap-${issue.id}`}
              center={[issue.lat, issue.lng]}
              radius={50 + (issue.urgencyScore || 5) * 12}
              pathOptions={{
                fillColor: color,
                fillOpacity: 0.35,
                color: color,
                stroke: false
              }}
            />
          );
        })}

        {/* Active Dropped Coordinate Pin */}
        {pinCoordinates && (
          <Marker
            position={[pinCoordinates.lat, pinCoordinates.lng]}
            icon={createColoredIcon("#10b981", true)}
          />
        )}
      </MapContainer>

      {/* Floating Interactive Legends */}
      <div className="absolute top-3 left-3 bg-white/95 border border-[#e2e8f0] p-2.5 rounded shadow-md pointer-events-none font-mono text-[9px] max-w-[180px] z-20">
        <div className="font-bold uppercase tracking-wider text-slate-800 mb-1">Interactive Legend</div>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-500" /> Potholes</div>
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500" /> Water Leaks</div>
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-amber-500" /> Garbage</div>
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-yellow-500" /> Streetlights</div>
          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-cyan-500" /> Flooding</div>
        </div>
      </div>

      {weatherOverlay && (
        <div className="absolute bottom-3 right-3 bg-[#0f172a]/95 border border-slate-700/60 p-2 rounded shadow-lg pointer-events-none font-mono text-[9px] text-cyan-300 z-20 max-w-[190px]">
          <div className="font-bold uppercase tracking-wider text-cyan-400 mb-1 flex items-center gap-1">
            <CloudRain size={11} />
            Meteorological Threat Layer
          </div>
          <div className="leading-normal">
            Microclimatic data overlays indicate low visibility in coastal bands. Increased traffic risk in swerve pockets.
          </div>
        </div>
      )}
    </div>
  );
}

function MapEventsHandler({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}
