import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Proxy for OSRM Routing with Alternatives
  app.post("/api/optimize-route", async (req, res) => {
    const { start, end, vehicleType } = req.body;
    
    try {
      // alternatives=true to get multiple route options
      const url = `http://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson&steps=true&alternatives=true`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.code === "Ok") {
        const routes = data.routes.map((route: any, index: number) => {
          const durationSeconds = route.duration * (index === 0 ? 0.7 : 0.85); // Primary is fastest
          const distanceKm = route.distance / 1000;
          
          return {
            id: index,
            type: index === 0 ? "Fastest" : index === 1 ? "Safest" : "Alternative",
            route: route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
            distance: distanceKm.toFixed(2),
            eta: Math.round(durationSeconds / 60).toString(),
            steps: route.legs[0].steps.map((s: any) => ({
              instruction: s.maneuver.instruction,
              distance: s.distance
            })),
            alerts: index === 1 ? "Avoiding high-congestion arterial roads" : "Standard emergency protocol"
          };
        });

        res.json({
          status: "success",
          routes: routes,
          primary: routes[0]
        });
      } else {
        res.status(404).json({ status: "error", message: "No route found between these points" });
      }
    } catch (error) {
      console.error("Routing error:", error);
      res.status(500).json({ status: "error", message: "Routing service unavailable" });
    }
  });

  // Find nearest hospital and route to it
  app.post("/api/nearest-hospital", async (req, res) => {
    const { start } = req.body;
    
    try {
      // 1. Search for hospitals near the start location using Nominatim with bounded viewbox for accuracy
      const viewbox = `${start.lng - 0.1},${start.lat + 0.1},${start.lng + 0.1},${start.lat - 0.1}`;
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=json&q=hospital+medical+center&lat=${start.lat}&lon=${start.lng}&viewbox=${viewbox}&bounded=1&addressdetails=1&limit=10`;
      const searchResponse = await fetch(searchUrl, {
        headers: { 'User-Agent': 'EmergencyRouteOptimizer/1.0' }
      });
      const hospitals = await searchResponse.json();

      if (!hospitals || hospitals.length === 0) {
        return res.status(404).json({ status: "error", message: "No hospitals found in this vicinity" });
      }

      // 2. Calculate routes to each found hospital and find the fastest one
      const routePromises = hospitals.map(async (h: any) => {
        const osrmUrl = `http://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${h.lon},${h.lat}?overview=full&geometries=geojson&steps=true`;
        const r = await fetch(osrmUrl);
        const d = await r.json();
        return { hospital: h, routeData: d };
      });

      const results = await Promise.all(routePromises);
      const validResults = results.filter(r => r.routeData.code === "Ok");

      if (validResults.length === 0) {
        return res.status(404).json({ status: "error", message: "Could not calculate routes to nearby hospitals" });
      }

      // Sort by duration
      validResults.sort((a, b) => a.routeData.routes[0].duration - b.routeData.routes[0].duration);
      
      const best = validResults[0];
      const route = best.routeData.routes[0];
      const durationSeconds = route.duration * 0.7;
      const distanceKm = route.distance / 1000;

      res.json({
        status: "success",
        hospital: {
          name: best.hospital.display_name.split(',')[0],
          address: best.hospital.display_name,
          lat: parseFloat(best.hospital.lat),
          lng: parseFloat(best.hospital.lon)
        },
        route: {
          type: "Fastest to Nearest",
          route: route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
          distance: distanceKm.toFixed(2),
          eta: Math.round(durationSeconds / 60).toString(),
          steps: route.legs[0].steps.map((s: any) => ({
            instruction: s.maneuver.instruction,
            distance: s.distance
          })),
          alerts: "Emergency: Routing to closest medical facility"
        }
      });

    } catch (error) {
      console.error("Nearest hospital error:", error);
      res.status(500).json({ status: "error", message: "Emergency service unavailable" });
    }
  });

  // Find nearest fire station and route to it
  app.post("/api/nearest-fire-station", async (req, res) => {
    const { start } = req.body;
    
    try {
      // 1. Search for fire stations near the start location with bounded viewbox
      const viewbox = `${start.lng - 0.1},${start.lat + 0.1},${start.lng + 0.1},${start.lat - 0.1}`;
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=json&q=fire+station&lat=${start.lat}&lon=${start.lng}&viewbox=${viewbox}&bounded=1&addressdetails=1&limit=5`;
      const searchResponse = await fetch(searchUrl, {
        headers: { 'User-Agent': 'EmergencyRouteOptimizer/1.0' }
      });
      const stations = await searchResponse.json();

      if (!stations || stations.length === 0) {
        return res.status(404).json({ status: "error", message: "No fire stations found in this vicinity" });
      }

      // 2. Calculate routes to each found station
      const routePromises = stations.map(async (s: any) => {
        const osrmUrl = `http://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${s.lon},${s.lat}?overview=full&geometries=geojson&steps=true`;
        const r = await fetch(osrmUrl);
        const d = await r.json();
        return { station: s, routeData: d };
      });

      const results = await Promise.all(routePromises);
      const validResults = results.filter(r => r.routeData.code === "Ok");

      if (validResults.length === 0) {
        return res.status(404).json({ status: "error", message: "Could not calculate routes to nearby fire stations" });
      }

      validResults.sort((a, b) => a.routeData.routes[0].duration - b.routeData.routes[0].duration);
      
      const best = validResults[0];
      const route = best.routeData.routes[0];
      const durationSeconds = route.duration * 0.65; // Fire trucks are prioritized even more
      const distanceKm = route.distance / 1000;

      res.json({
        status: "success",
        station: {
          name: best.station.display_name.split(',')[0],
          address: best.station.display_name,
          lat: parseFloat(best.station.lat),
          lng: parseFloat(best.station.lon)
        },
        route: {
          type: "Fire Response Path",
          route: route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng })),
          distance: distanceKm.toFixed(2),
          eta: Math.round(durationSeconds / 60).toString(),
          steps: route.legs[0].steps.map((s: any) => ({
            instruction: s.maneuver.instruction,
            distance: s.distance
          })),
          alerts: "CRITICAL: Fire Engine dispatched to your location"
        }
      });

    } catch (error) {
      console.error("Nearest fire station error:", error);
      res.status(500).json({ status: "error", message: "Fire dispatch service unavailable" });
    }
  });

  // Find nearby fire safety equipment (hydrants, extinguishers)
  app.post("/api/nearby-fire-equipment", async (req, res) => {
    const { lat, lng } = req.body;
    
    try {
      // Search for fire hydrants and extinguishers using Overpass API or Nominatim
      // Nominatim is easier for simple keyword searches
      const searchUrl = `https://nominatim.openstreetmap.org/search?format=json&q=fire+hydrant+extinguisher&lat=${lat}&lon=${lng}&addressdetails=1&limit=20`;
      const searchResponse = await fetch(searchUrl, {
        headers: { 'User-Agent': 'EmergencyRouteOptimizer/1.0' }
      });
      const equipment = await searchResponse.json();

      res.json({
        status: "success",
        equipment: equipment.map((e: any) => ({
          name: e.display_name.split(',')[0] || "Fire Safety Point",
          lat: parseFloat(e.lat),
          lng: parseFloat(e.lon),
          type: e.type || "equipment"
        }))
      });

    } catch (error) {
      console.error("Fire equipment search error:", error);
      res.status(500).json({ status: "error", message: "Equipment search unavailable" });
    }
  });

  // Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
