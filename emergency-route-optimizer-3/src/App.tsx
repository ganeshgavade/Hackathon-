import React, { useEffect, useState, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents, LayersControl } from 'react-leaflet';
import L from 'leaflet';
import { 
  Ambulance, 
  Navigation, 
  AlertTriangle, 
  Clock, 
  MapPin, 
  Activity,
  Shield,
  Flame,
  Menu,
  X,
  ChevronRight,
  Info,
  Satellite,
  Zap,
  Search,
  LocateFixed,
  Map as MapIcon,
  Compass,
  Wind,
  CloudRain,
  Crosshair,
  ShieldAlert,
  Layers,
  HeartPulse
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster, toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';

// Leaflet icon fix
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface Location {
  lat: number;
  lng: number;
  label: string;
}

interface RouteOption {
  id: number;
  type: string;
  route: { lat: number, lng: number }[];
  distance: string;
  eta: string;
  alerts: string;
  steps: { instruction: string, distance: number }[];
}

interface RouteResult {
  routes: RouteOption[];
  primary: RouteOption;
}

function MapEvents({ onMapClick }: { onMapClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapUpdater({ center, zoom }: { center: [number, number], zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom || map.getZoom());
  }, [center, zoom, map]);
  return null;
}

const TopBar = ({ onToggleSidebar, sidebarOpen, onMedicalDispatch, onFireDispatch }: { onToggleSidebar: () => void, sidebarOpen: boolean, onMedicalDispatch: () => void, onFireDispatch: () => void }) => (
  <header className="h-[65px] bg-[#0D0D0F] border-b border-[#2D2D33] flex items-center justify-between px-6 z-[1005] shadow-2xl">
    <div className="flex items-center gap-4">
      <Button 
        variant="ghost" 
        size="icon" 
        onClick={onToggleSidebar}
        className="mr-2 bg-[#161619] border border-[#2D2D33] text-white hover:bg-[#1F1F23] w-10 h-10 rounded-lg"
      >
        {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>
      <motion.div 
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 2 }}
        className="bg-[#FF3B30] w-9 h-9 rounded-lg flex items-center justify-center font-black text-white text-xl shadow-[0_0_20px_rgba(255,59,48,0.5)]"
      >
        🚑
      </motion.div>
      <div>
        <h1 className="text-xl font-black tracking-tighter text-[#FFFFFF] leading-none">
          BHARAT <span className="text-[#FF3B30]">EMERGENCY</span> COMMAND
        </h1>
        <p className="text-[9px] font-bold text-[#8E8E93] uppercase tracking-[0.2em] mt-1">
          National Urban Mobility & Signal Sync System
        </p>
      </div>
      <div className="ml-6 hidden lg:flex items-center gap-3">
        <Badge variant="outline" className="bg-[#34C759]/10 border-[#34C759] text-[#34C759] text-[10px] font-bold px-3">
          <Activity className="h-3 w-3 mr-1.5" /> LIVE: MUMBAI METRO
        </Badge>
        <Badge variant="outline" className="bg-[#0A84FF]/10 border-[#0A84FF] text-[#0A84FF] text-[10px] font-bold px-3">
          <Zap className="h-3 w-3 mr-1.5" /> SIGNAL SYNC: ACTIVE
        </Badge>
      </div>
    </div>
    <div className="flex gap-4 text-[11px]">
      <div className="flex items-center gap-2">
        <Button 
          onClick={onMedicalDispatch}
          className="bg-[#34C759] hover:bg-[#34C759]/90 text-white font-black h-9 px-4 text-[9px] tracking-widest uppercase shadow-[0_0_15px_rgba(52,199,89,0.3)]"
        >
          <Ambulance className="h-3.5 w-3.5 mr-2" /> MEDICAL
        </Button>
        <Button 
          onClick={onFireDispatch}
          className="bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white font-black h-9 px-4 text-[9px] tracking-widest uppercase shadow-[0_0_15px_rgba(255,59,48,0.3)] animate-pulse"
        >
          <Flame className="h-3.5 w-3.5 mr-2" /> FIRE
        </Button>
      </div>
      <div className="text-right hidden sm:block border-l border-[#2D2D33] pl-4">
        <div className="text-[#8E8E93] font-bold uppercase tracking-widest text-[9px]">Network Status</div>
        <div className="font-black text-[#34C759] flex items-center gap-1.5 justify-end">
          <div className="h-1.5 w-1.5 rounded-full bg-[#34C759] animate-pulse" /> 100% OPERATIONAL
        </div>
      </div>
    </div>
  </header>
);

export default function App() {
  const [startLoc, setStartLoc] = useState<Location>({ lat: 19.0760, lng: 72.8777, label: 'Mumbai Central, Maharashtra' });
  const [endLoc, setEndLoc] = useState<Location>({ lat: 19.1136, lng: 72.8697, label: 'Andheri East, Mumbai' });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [activeInput, setActiveInput] = useState<'start' | 'end'>('start');
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [greenCorridor, setGreenCorridor] = useState(true);
  const [fireEquipment, setFireEquipment] = useState<any[]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>([19.0760, 72.8777]);
  const [mapZoom, setMapZoom] = useState(12);

  useEffect(() => {
    getCurrentLocation();
  }, []);

  const searchLocation = async (query: string) => {
    if (query.length < 3) return;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=in&limit=5`);
      const data = await res.json();
      setSearchResults(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelectLocation = (item: any) => {
    const loc = { lat: parseFloat(item.lat), lng: parseFloat(item.lon), label: item.display_name };
    if (activeInput === 'start') setStartLoc(loc);
    else setEndLoc(loc);
    setSearchResults([]);
    setSearchQuery('');
    setMapCenter([loc.lat, loc.lng]);
    setMapZoom(14);
  };

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const loc = { 
          lat: pos.coords.latitude, 
          lng: pos.coords.longitude, 
          label: 'High-Precision GPS Location' 
        };
        setStartLoc(loc);
        setMapCenter([loc.lat, loc.lng]);
        setMapZoom(15);
        toast.success('GPS Location Acquired');
      }, () => {
        toast.error('Unable to retrieve location');
      }, { enableHighAccuracy: true, timeout: 10000 });
    }
  };

  const optimizeRoute = async () => {
    // If no end location is set, automatically find the nearest hospital
    if (!endLoc.lat || !endLoc.lng || endLoc.label === 'Target Destination') {
      toast.info('No destination set. Searching for nearest medical facility...');
      await findNearestHospital();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/optimize-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start: startLoc, end: endLoc }),
      });
      const data = await response.json();
      if (data.status === 'success') {
        setRouteResult(data);
        setSelectedRouteIdx(0);
        toast.success('Optimal emergency corridor established');
      } else {
        toast.error(data.message || 'Failed to find route');
      }
    } catch (error) {
      toast.error('Connection error');
    } finally {
      setLoading(false);
    }
  };

  const findNearestHospital = async () => {
    setLoading(true);
    let currentStart = startLoc;

    // Try to get high-accuracy current location first
    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { 
            timeout: 10000, 
            enableHighAccuracy: true,
            maximumAge: 0 
          });
        });
        currentStart = { 
          lat: pos.coords.latitude, 
          lng: pos.coords.longitude, 
          label: 'High-Precision GPS Location' 
        };
        setStartLoc(currentStart);
        setMapCenter([currentStart.lat, currentStart.lng]);
      } catch (e) {
        toast.warning('GPS precision limited. Using manual location.');
      }
    }

    try {
      const response = await fetch('/api/nearest-hospital', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start: currentStart }),
      });
      const data = await response.json();
      if (data.status === 'success') {
        setEndLoc({
          lat: data.hospital.lat,
          lng: data.hospital.lng,
          label: data.hospital.name
        });
        setRouteResult({
          routes: [data.route],
          primary: data.route
        });
        setSelectedRouteIdx(0);
        setMapCenter([data.hospital.lat, data.hospital.lng]);
        toast.success(`ACCURATE DISPATCH: Routing to ${data.hospital.name}`, {
          icon: <Activity className="h-5 w-5 text-[#34C759]" />,
          duration: 6000
        });
      } else {
        toast.error(data.message || 'No hospitals found');
      }
    } catch (error) {
      toast.error('Emergency service error');
    } finally {
      setLoading(false);
    }
  };

  const findNearestFireStation = async () => {
    setLoading(true);
    let currentStart = startLoc;

    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { 
            timeout: 10000, 
            enableHighAccuracy: true,
            maximumAge: 0 
          });
        });
        currentStart = { 
          lat: pos.coords.latitude, 
          lng: pos.coords.longitude, 
          label: 'High-Precision Fire Incident GPS' 
        };
        setStartLoc(currentStart);
        setMapCenter([currentStart.lat, currentStart.lng]);
      } catch (e) {
        toast.warning('GPS precision limited. Using manual location.');
      }
    }

    try {
      const response = await fetch('/api/nearest-fire-station', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start: currentStart }),
      });
      const data = await response.json();
      if (data.status === 'success') {
        setEndLoc({
          lat: data.station.lat,
          lng: data.station.lng,
          label: data.station.name
        });
        setRouteResult({
          routes: [data.route],
          primary: data.route
        });
        setSelectedRouteIdx(0);
        setMapCenter([data.station.lat, data.station.lng]);
        toast.error(`FIRE EMERGENCY: Engine dispatched from ${data.station.name}`, {
          duration: 10000,
          icon: <Flame className="h-5 w-5 text-[#FF3B30]" />
        });
        // Auto-scan for nearby equipment at the incident site
        scanNearbyEquipment(currentStart.lat, currentStart.lng);
      } else {
        toast.error(data.message || 'No fire stations found');
      }
    } catch (error) {
      toast.error('Fire service error');
    } finally {
      setLoading(false);
    }
  };

  const scanNearbyEquipment = async (lat?: number, lng?: number) => {
    setLoading(true);
    const targetLat = lat || startLoc.lat;
    const targetLng = lng || startLoc.lng;
    try {
      const response = await fetch('/api/nearby-fire-equipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: targetLat, lng: targetLng }),
      });
      const data = await response.json();
      if (data.status === 'success') {
        setFireEquipment(data.equipment);
        if (data.equipment.length > 0) {
          toast.success(`Found ${data.equipment.length} Fire Safety Points nearby`);
        }
      }
    } catch (error) {
      toast.error('Equipment scan failed');
    } finally {
      setLoading(false);
    }
  };

  const activeRoute = routeResult?.routes[selectedRouteIdx];
  const polylinePositions = activeRoute?.route.map(n => [n.lat, n.lng] as [number, number]) || [];

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-[#0A0A0B] font-sans selection:bg-[#FF3B30]/30">
      <Toaster theme="dark" position="top-right" />
      
      <TopBar 
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} 
        sidebarOpen={sidebarOpen} 
        onMedicalDispatch={findNearestHospital}
        onFireDispatch={findNearestFireStation}
      />

      <div className="flex-1 flex overflow-hidden relative">
        {/* Sidebar */}
        <AnimatePresence mode="wait">
          {sidebarOpen && (
            <motion.aside
              initial={{ x: -380 }}
              animate={{ x: 0 }}
              exit={{ x: -380 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="z-[1002] w-[380px] bg-[#0D0D0F] border-r border-[#2D2D33] flex flex-col absolute inset-y-0 left-0 md:relative shadow-[10px_0_30px_rgba(0,0,0,0.5)]"
            >
              <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[11px] font-black text-[#8E8E93] uppercase tracking-[0.2em]">Dispatch Command</h2>
                    <Button variant="ghost" size="sm" onClick={getCurrentLocation} className="h-7 text-[10px] font-bold text-[#0A84FF] hover:bg-[#0A84FF]/10">
                      <Crosshair className="h-3 w-3 mr-1.5" /> USE CURRENT GPS
                    </Button>
                  </div>

                  {/* System Overview Section */}
                  <Card className="bg-[#FF3B30]/5 border-[#FF3B30]/20 rounded-lg overflow-hidden">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-[#FF3B30] animate-pulse" />
                        <h3 className="text-[10px] font-black text-[#E5E5E7] uppercase tracking-widest">System Overview</h3>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        Smart AI-driven navigator designed for <span className="text-white font-bold">Ambulances, Fire Trucks, and Police</span> to bypass urban congestion using A* pathfinding and real-time OSRM telemetry.
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-500 font-bold">
                          <Navigation className="h-3 w-3 text-[#0A84FF]" /> FASTEST PATH
                        </div>
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-500 font-bold">
                          <Zap className="h-3 w-3 text-[#FFD60A]" /> SIGNAL SYNC
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-4">
                    <div className="p-4 bg-[#161619] border border-[#2D2D33] rounded-xl space-y-4">
                      <h3 className="text-[10px] font-black text-[#FFFFFF] uppercase tracking-widest flex items-center gap-2">
                        <Zap className="h-3 w-3 text-[#FFD60A]" /> Instant Dispatch
                      </h3>
                      <div className="grid grid-cols-1 gap-3">
                        <Button 
                          className="w-full bg-[#34C759] hover:bg-[#34C759]/90 text-white font-black h-14 text-xs tracking-[0.1em] uppercase shadow-[0_10px_20px_rgba(52,199,89,0.2)]"
                          onClick={findNearestHospital}
                          disabled={loading}
                        >
                          <div className="flex items-center gap-3">
                            <Ambulance className="h-5 w-5" />
                            <span>Nearest Hospital</span>
                          </div>
                        </Button>

                        <Button 
                          className="w-full bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white font-black h-14 text-xs tracking-[0.1em] uppercase shadow-[0_10px_20px_rgba(255,59,48,0.2)]"
                          onClick={findNearestFireStation}
                          disabled={loading}
                        >
                          <div className="flex items-center gap-3">
                            <Flame className="h-5 w-5" />
                            <span>Nearest Fire Station</span>
                          </div>
                        </Button>
                      </div>
                    </div>

                    <div className="p-4 bg-[#161619]/50 border border-[#2D2D33] rounded-xl space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[10px] font-black text-[#8E8E93] uppercase tracking-widest">Manual Override</h3>
                        <Badge variant="outline" className="text-[8px] border-slate-700 text-slate-500">OPTIONAL</Badge>
                      </div>
                      
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-[#8E8E93] uppercase tracking-wider flex items-center gap-2">
                            <div className="h-1 w-1 rounded-full bg-[#34C759]" /> Start
                          </label>
                          <div className="relative group">
                            <Input 
                              value={activeInput === 'start' ? searchQuery : startLoc.label}
                              onChange={(e) => {
                                if (activeInput !== 'start') setActiveInput('start');
                                setSearchQuery(e.target.value);
                                searchLocation(e.target.value);
                              }}
                              onFocus={() => setActiveInput('start')}
                              placeholder="Current Location..."
                              className="bg-black border-[#2D2D33] text-[11px] h-9 text-white placeholder:text-slate-600 focus:border-[#0A84FF] transition-all"
                            />
                            <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-[9px] font-black text-[#8E8E93] uppercase tracking-wider flex items-center gap-2">
                            <div className="h-1 w-1 rounded-full bg-[#FF3B30]" /> Target
                          </label>
                          <div className="relative group">
                            <Input 
                              value={activeInput === 'end' ? searchQuery : endLoc.label}
                              onChange={(e) => {
                                if (activeInput !== 'end') setActiveInput('end');
                                setSearchQuery(e.target.value);
                                searchLocation(e.target.value);
                              }}
                              onFocus={() => setActiveInput('end')}
                              placeholder="Specific Destination..."
                              className="bg-black border-[#2D2D33] text-[11px] h-9 text-white placeholder:text-slate-600 focus:border-[#FF3B30] transition-all"
                            />
                            <MapPin className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                          </div>
                        </div>

                        {searchResults.length > 0 && (
                          <div className="bg-[#161619] border border-[#2D2D33] rounded-lg overflow-hidden shadow-2xl">
                            {searchResults.map((item, idx) => (
                              <button
                                key={idx}
                                onClick={() => handleSelectLocation(item)}
                                className="w-full text-left p-3 text-[10px] text-slate-300 hover:bg-[#1F1F23] border-b border-[#2D2D33] last:border-0 transition-colors flex items-start gap-2"
                              >
                                <MapPin className="h-3 w-3 mt-0.5 text-[#0A84FF] shrink-0" />
                                <span>{item.display_name}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        <Button 
                          className="w-full bg-[#0A84FF] hover:bg-[#0A84FF]/90 text-white font-black h-10 text-[10px] tracking-widest uppercase"
                          onClick={optimizeRoute}
                          disabled={loading}
                        >
                          Calculate Custom Route
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <Button 
                        variant="ghost"
                        className="w-full border border-[#FFD60A]/30 text-[#FFD60A] hover:bg-[#FFD60A]/10 font-black h-10 text-[9px] tracking-[0.15em] uppercase transition-all"
                        onClick={scanNearbyEquipment}
                        disabled={loading}
                      >
                        <ShieldAlert className="h-3.5 w-3.5 mr-2" />
                        SCAN FOR FIRE EXTINGUISHERS / HYDRANTS
                      </Button>
                    </div>
                  </div>

                  {routeResult && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-4"
                    >
                      <div className="text-[11px] font-black text-[#8E8E93] uppercase tracking-[0.2em]">Route Options</div>
                      <Tabs defaultValue="0" onValueChange={(v) => setSelectedRouteIdx(parseInt(v))}>
                        <TabsList className="grid w-full grid-cols-3 bg-black border border-[#2D2D33] h-10">
                          {routeResult.routes.map((r, i) => (
                            <TabsTrigger key={i} value={i.toString()} className="text-[9px] font-black uppercase tracking-tighter data-[state=active]:bg-[#2D2D33]">
                              {r.type}
                            </TabsTrigger>
                          ))}
                        </TabsList>
                      </Tabs>

                      <Card className="bg-white/[0.03] border-[#2D2D33] rounded-xl overflow-hidden shadow-inner">
                        <CardContent className="p-5 space-y-5">
                          <div className="flex items-center justify-between">
                            <div className="space-y-1">
                              <div className="text-[9px] text-[#8E8E93] font-black uppercase tracking-widest">Est. Arrival</div>
                              <div className="text-3xl font-black text-[#FF3B30] tracking-tighter">{activeRoute?.eta} <span className="text-sm">MINS</span></div>
                            </div>
                            <div className="text-right space-y-1">
                              <div className="text-[9px] text-[#8E8E93] font-black uppercase tracking-widest">Distance</div>
                              <div className="text-2xl font-black text-white tracking-tighter">{activeRoute?.distance} <span className="text-sm">KM</span></div>
                            </div>
                          </div>

                          <div className="p-3 bg-black/40 rounded-lg border border-[#2D2D33] flex items-center gap-3">
                            <Shield className="h-5 w-5 text-[#0A84FF]" />
                            <div>
                              <p className="text-[10px] font-black text-[#FFFFFF] uppercase tracking-wider">Security Protocol</p>
                              <p className="text-[9px] text-[#8E8E93] font-medium leading-tight">{activeRoute?.alerts}</p>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div className="text-[10px] font-black text-[#8E8E93] uppercase tracking-widest flex items-center gap-2">
                              <Navigation className="h-3 w-3" /> Navigation Intel
                            </div>
                            <div className="space-y-3 pl-1">
                              {activeRoute?.steps.slice(0, 4).map((step, i) => (
                                <div key={i} className="flex gap-4 group">
                                  <div className="flex flex-col items-center">
                                    <div className="h-4 w-4 rounded-full bg-[#2D2D33] border border-[#3D3D43] flex items-center justify-center text-[8px] font-black text-white">{i+1}</div>
                                    {i < 3 && <div className="w-px h-full bg-[#2D2D33] my-1" />}
                                  </div>
                                  <div className="flex-1 pb-2">
                                    <span className="text-[10px] font-bold text-slate-300 leading-tight block group-hover:text-white transition-colors">{step.instruction}</span>
                                    <span className="text-[9px] text-slate-500 font-mono">{(step.distance / 1000).toFixed(1)} km</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}

                  {/* Main Goal Section */}
                  <div className="pt-4 border-t border-[#2D2D33]">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-4 w-4 rounded bg-[#FF3B30] flex items-center justify-center">
                        <Activity className="h-2.5 w-2.5 text-white" />
                      </div>
                      <h3 className="text-[10px] font-black text-[#E5E5E7] uppercase tracking-widest">Strategic Objective</h3>
                    </div>
                    <p className="text-[9px] text-slate-500 font-bold leading-relaxed uppercase">
                      Reduce emergency response time and save lives by guiding vehicles through the best possible route in busy city traffic.
                    </p>
                  </div>
                </div>
              </ScrollArea>
              
              <div className="p-6 border-t border-[#2D2D33] bg-black/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[10px] text-[#8E8E93] uppercase font-black tracking-widest">
                    <HeartPulse className="h-4 w-4 text-[#FF3B30] animate-pulse" />
                    <span>System: Ready</span>
                  </div>
                  <div className="text-[9px] font-mono text-slate-600">v4.2.0-IN</div>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <main className="relative flex-1 bg-[#0F0F12] map-grid-bg">
          {/* Map Overlays */}
          <div className="absolute right-6 top-6 z-[1000] flex flex-col gap-4 pointer-events-none">
            <motion.div 
              initial={{ x: 100 }}
              animate={{ x: 0 }}
              className="glass-panel p-5 rounded-2xl min-w-[180px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border-l-4 border-l-[#FF3B30]"
            >
              <span className="text-[10px] text-[#8E8E93] font-black uppercase tracking-[0.2em] mb-2 block">Mission ETA</span>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black text-[#FFFFFF] tracking-tighter">{activeRoute ? activeRoute.eta : '--'}</span>
                <span className="text-sm font-black text-[#FF3B30] uppercase">Mins</span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-[#34C759] animate-pulse" />
                <span className="text-[9px] font-black text-[#34C759] uppercase tracking-widest">Fastest Path Engaged</span>
              </div>
            </motion.div>

            <div className="flex gap-3">
              <div className="glass-panel p-3 rounded-xl flex-1 text-center shadow-xl">
                <span className="text-[9px] text-[#8E8E93] font-black uppercase tracking-widest block mb-1">Distance</span>
                <span className="text-lg font-black text-white">{activeRoute ? activeRoute.distance : '--'} <span className="text-[10px]">KM</span></span>
              </div>
              <div className="glass-panel p-3 rounded-xl flex-1 text-center shadow-xl">
                <span className="text-[9px] text-[#8E8E93] font-black uppercase tracking-widest block mb-1">Traffic</span>
                <span className="text-lg font-black text-[#FFD60A]">MOD</span>
              </div>
            </div>
          </div>

          <div className="absolute bottom-8 left-8 z-[1000] glass-panel p-5 rounded-2xl min-w-[260px] hidden md:block shadow-2xl border-t-2 border-t-[#0A84FF]">
            <div className="text-[11px] font-black text-[#8E8E93] uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0A84FF]" /> Tactical Legend
            </div>
            <div className="grid grid-cols-1 gap-3 text-[10px] font-black text-[#FFFFFF] uppercase tracking-tight">
              <div className="flex items-center gap-3">
                <div className="w-8 h-1.5 bg-[#FF3B30] rounded-full shadow-[0_0_10px_#FF3B30]" /> 
                <div className="flex flex-col">
                  <span>Emergency Route</span>
                  <span className="text-[8px] text-slate-500">AI-OPTIMIZED PATH</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-1.5 bg-[#FFFFFF]/40 border border-dashed border-white rounded-full" /> 
                <div className="flex flex-col">
                  <span>Direct Vector</span>
                  <span className="text-[8px] text-slate-500">AS-THE-CROW-FLIES</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-[#FFD60A] rounded-full shadow-[0_0_10px_#FFD60A] border-2 border-white" /> 
                <div className="flex flex-col">
                  <span>Tactical Hub</span>
                  <span className="text-[8px] text-slate-500">RESUPPLY & COMMAND</span>
                </div>
              </div>
            </div>
          </div>

          <MapContainer 
            center={mapCenter} 
            zoom={mapZoom} 
            className="h-full w-full"
            zoomControl={false}
          >
            <LayersControl position="topright">
              <LayersControl.BaseLayer checked name="Terrain View">
                <TileLayer
                  url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
              </LayersControl.BaseLayer>
              <LayersControl.BaseLayer name="Satellite Hybrid">
                <TileLayer
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  attribution='&copy; Esri'
                />
              </LayersControl.BaseLayer>
              <LayersControl.BaseLayer name="High Contrast Dark">
                <TileLayer
                  url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  attribution='&copy; CARTO'
                />
              </LayersControl.BaseLayer>
            </LayersControl>
            
            <MapEvents onMapClick={(lat, lng) => {
              const label = `Point: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
              if (activeInput === 'start') setStartLoc({ lat, lng, label });
              else setEndLoc({ lat, lng, label });
            }} />

            <MapUpdater center={mapCenter} zoom={mapZoom} />

            {/* Start Marker */}
            <Marker 
              position={[startLoc.lat, startLoc.lng]}
              icon={L.divIcon({
                className: 'custom-marker',
                html: `
                  <div class="pulse-ring" style="border-color: #34C759;"></div>
                  <div style="width: 18px; height: 18px; background: #34C759; border: 3px solid white; border-radius: 50%; box-shadow: 0 0 15px #34C759;"></div>
                `,
                iconSize: [18, 18],
                iconAnchor: [9, 9]
              })}
            >
              <Popup className="dark-popup">
                <div className="p-2 bg-[#0D0D0F] text-[#FFFFFF] rounded-lg">
                  <p className="font-black text-[10px] uppercase tracking-widest text-[#34C759]">Origin Point</p>
                  <p className="text-[10px] font-bold mt-1 leading-tight">{startLoc.label}</p>
                </div>
              </Popup>
            </Marker>

            {/* End Marker */}
            <Marker 
              position={[endLoc.lat, endLoc.lng]}
              icon={L.divIcon({
                className: 'custom-marker',
                html: `
                  <div class="pulse-ring" style="border-color: #FF3B30;"></div>
                  <div style="width: 18px; height: 18px; background: #FF3B30; border: 3px solid white; border-radius: 4px; box-shadow: 0 0 15px #FF3B30;"></div>
                `,
                iconSize: [18, 18],
                iconAnchor: [9, 9]
              })}
            >
              <Popup className="dark-popup">
                <div className="p-2 bg-[#0D0D0F] text-[#FFFFFF] rounded-lg">
                  <p className="font-black text-[10px] uppercase tracking-widest text-[#FF3B30]">Target Facility</p>
                  <p className="text-[10px] font-bold mt-1 leading-tight">{endLoc.label}</p>
                </div>
              </Popup>
            </Marker>

            {/* Draw optimized route */}
            {polylinePositions.length > 0 && (
              <Polyline
                positions={polylinePositions}
                color="#FF3B30"
                weight={8}
                opacity={1}
                className="animate-pulse"
                pathOptions={{ lineCap: 'round', lineJoin: 'round' }}
              />
            )}

            {/* Direct line between source and destination */}
            <Polyline
              positions={[[startLoc.lat, startLoc.lng], [endLoc.lat, endLoc.lng]]}
              color="#FFFFFF"
              weight={1}
              dashArray="5, 10"
              opacity={0.4}
            />

            {/* Fire Safety Equipment Markers */}
            {fireEquipment.map((eq, idx) => (
              <Marker 
                key={`fire-eq-${idx}`}
                position={[eq.lat, eq.lng]}
                icon={L.divIcon({
                  className: 'tactical-point',
                  html: `
                    <div style="width: 18px; height: 18px; background: #FFD60A; border-radius: 4px; border: 2px solid black; display: flex; items-center; justify-center; color: black; box-shadow: 0 0 10px rgba(255,214,10,0.5);">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
                    </div>
                  `,
                  iconSize: [20, 20],
                  iconAnchor: [10, 10]
                })}
              >
                <Popup className="dark-popup">
                  <div className="p-2 bg-[#0D0D0F] text-[#FFFFFF] rounded-lg">
                    <p className="font-black text-[9px] uppercase tracking-widest text-[#FFD60A]">Fire Safety Point</p>
                    <p className="text-[8px] text-slate-400 mt-1">{eq.name}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Unique Tactical Points (Simulated Landmarks/Hubs) */}
            <Marker 
              position={[19.0728, 72.8826]}
              icon={L.divIcon({
                className: 'tactical-point',
                html: `
                  <div class="pulse-ring" style="border-color: #FFD60A;"></div>
                  <div style="width: 24px; height: 24px; background: #FFD60A; border-radius: 6px; border: 2px solid black; display: flex; items-center; justify-center; color: black;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
                  </div>
                `,
                iconSize: [30, 30],
                iconAnchor: [15, 15]
              })}
            >
              <Popup className="dark-popup">
                <div className="p-2 bg-[#0D0D0F] text-[#FFFFFF] rounded-lg">
                  <p className="font-black text-[10px] uppercase tracking-widest text-[#FFD60A]">Emergency Hub Alpha</p>
                  <p className="text-[9px] text-slate-400 mt-1">Refueling & Medical Resupply Station</p>
                </div>
              </Popup>
            </Marker>

            <Marker 
              position={[19.1025, 72.8452]}
              icon={L.divIcon({
                className: 'tactical-point',
                html: `
                  <div class="pulse-ring" style="border-color: #0A84FF;"></div>
                  <div style="width: 24px; height: 24px; background: #0A84FF; border-radius: 6px; border: 2px solid black; display: flex; items-center; justify-center; color: white;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="22" y1="12" x2="18" y2="12"></line><line x1="6" y1="12" x2="2" y2="12"></line><line x1="12" y1="6" x2="12" y2="2"></line><line x1="12" y1="22" x2="12" y2="18"></line></svg>
                  </div>
                `,
                iconSize: [30, 30],
                iconAnchor: [15, 15]
              })}
            >
              <Popup className="dark-popup">
                <div className="p-2 bg-[#0D0D0F] text-[#FFFFFF] rounded-lg">
                  <p className="font-black text-[10px] uppercase tracking-widest text-[#0A84FF]">Command Node Beta</p>
                  <p className="text-[9px] text-slate-400 mt-1">Regional Traffic Control Center</p>
                </div>
              </Popup>
            </Marker>
          </MapContainer>

          {/* Bottom Weather/Status Bar */}
          <div className="absolute bottom-8 right-8 z-[1000] flex gap-3">
            <div className="glass-panel px-4 py-2 rounded-full flex items-center gap-3 shadow-xl">
              <CloudRain className="h-4 w-4 text-[#0A84FF]" />
              <span className="text-[10px] font-black text-white uppercase tracking-wider">MUMBAI: 28°C • HUMID</span>
            </div>
            <div className="glass-panel px-4 py-2 rounded-full flex items-center gap-3 shadow-xl">
              <Compass className="h-4 w-4 text-[#34C759]" />
              <span className="text-[10px] font-black text-white uppercase tracking-wider">WIND: 12 KM/H SW</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
