const PREDEFINED_LOCATIONS = {
  // Predefined pickup hostel locations at LPU (latitude, longitude)
  'boys hostel 1': { lat: 31.2520, lng: 75.7015 },
  'boys hostel 2': { lat: 31.2525, lng: 75.7020 },
  'boys hostel 3': { lat: 31.2530, lng: 75.7025 },
  'boys hostel 4': { lat: 31.2535, lng: 75.7030 },
  'boys hostel 5': { lat: 31.2540, lng: 75.7035 },
  'boys hostel 6': { lat: 31.2545, lng: 75.7040 },
  'boys studio 8': { lat: 31.2510, lng: 75.7050 },
  'boys studio 9': { lat: 31.2515, lng: 75.7055 },
  'boys studio 10': { lat: 31.2520, lng: 75.7060 },
  'girls hostel 1': { lat: 31.2550, lng: 75.7045 },
  'girls hostel 2': { lat: 31.2555, lng: 75.7050 },
  'girls hostel 3': { lat: 31.2560, lng: 75.7055 },
  'girls hostel 4': { lat: 31.2565, lng: 75.7060 },
  'girls hostel 5': { lat: 31.2570, lng: 75.7065 },
  'girls hostel 6': { lat: 31.2575, lng: 75.7070 },
  'girls hostel 7': { lat: 31.2580, lng: 75.7075 },
  'girls hostel 8': { lat: 31.2585, lng: 75.7080 },
  'girls hostel 9': { lat: 31.2590, lng: 75.7085 },
  'apartments': { lat: 31.2505, lng: 75.6995 },

  // Predefined transport destinations
  'jalandhar junction': { lat: 31.3256, lng: 75.5792 },
  'jalandhar cantt': { lat: 31.2889, lng: 75.6420 },
  'amritsar railway station': { lat: 31.6340, lng: 74.8723 },
  'chandigarh railway station': { lat: 30.7061, lng: 76.8223 },
  'amritsar airport': { lat: 31.7096, lng: 74.7973 },
  'chandigarh airport': { lat: 30.6733, lng: 76.7885 },
  'new delhi railway station': { lat: 28.6418, lng: 77.2198 },
  'new delhi airport': { lat: 28.5562, lng: 77.1000 }
};

/**
 * Geocodes an address query using predefined dictionary or Nominatim fallback.
 * @param {string} address 
 * @returns {Promise<{lat: number, lng: number, name: string}>}
 */
const geocodeAddress = async (address) => {
  if (!address) throw new Error('Address is required');
  const normalizedQuery = address.trim().toLowerCase();

  // Try matching predefined locations first for accurate LPU results
  if (PREDEFINED_LOCATIONS[normalizedQuery]) {
    return {
      lat: PREDEFINED_LOCATIONS[normalizedQuery].lat,
      lng: PREDEFINED_LOCATIONS[normalizedQuery].lng,
      name: address
    };
  }

  // Fallback to OpenStreetMap Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'CareTaker-App/1.0 (contact@caretaker.in)'
      }
    });

    if (!response.ok) {
      throw new Error(`Nominatim error: ${response.statusText}`);
    }

    const results = await response.json();
    if (!results || results.length === 0) {
      throw new Error(`Could not geocode location: ${address}`);
    }

    return {
      lat: parseFloat(results[0].lat),
      lng: parseFloat(results[0].lon),
      name: results[0].display_name
    };
  } catch (error) {
    console.error('Nominatim Geocoding Error:', error);
    // Safe fallback center at LPU Punjab if geocoder fails
    return { lat: 31.2536, lng: 75.7037, name: `${address} (LPU Punjab Center)` };
  }
};

/**
 * Reverse geocodes coordinates to a readable address using Nominatim.
 * @param {number} lat 
 * @param {number} lng 
 * @returns {Promise<string>}
 */
const reverseGeocode = async (lat, lng) => {
  if (!lat || !lng) throw new Error('Latitude and longitude are required');

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'CareTaker-App/1.0 (contact@caretaker.in)'
      }
    });

    if (!response.ok) {
      throw new Error(`Nominatim error: ${response.statusText}`);
    }

    const result = await response.json();
    return result.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch (error) {
    console.error('Nominatim Reverse Geocoding Error:', error);
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
};

/**
 * Calculates a route and ETA between start and end coordinates using OpenRouteService.
 * @param {[number, number]} startCoords [lng, lat]
 * @param {[number, number]} endCoords [lng, lat]
 * @returns {Promise<{coordinates: Array<[number, number]>, distance: number, duration: number}>}
 */
const calculateRoute = async (startCoords, endCoords) => {
  const apiKey = process.env.OPENROUTE_SERVICE_API_KEY;

  // If no API Key is provided, use a straight-line mock route to prevent app crashes in local dev
  if (!apiKey || apiKey === 'your_openroute_service_api_key') {
    console.warn('OPENROUTE_SERVICE_API_KEY is not configured. Falling back to simulated route.');
    
    // Mock driving distance in meters (using standard formula)
    const R = 6371e3; // meters
    const phi1 = (startCoords[1] * Math.PI) / 180;
    const phi2 = (endCoords[1] * Math.PI) / 180;
    const deltaPhi = ((endCoords[1] - startCoords[1]) * Math.PI) / 180;
    const deltaLambda = ((endCoords[0] - startCoords[0]) * Math.PI) / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c * 1.3; // Straight-line distance scaled by 30% to approximate road distance

    // Average driving speed 40km/h (11.1 m/s)
    const duration = distance / 11.1; 

    // Generate interpolations for a straight route line
    const steps = 15;
    const coordinates = [];
    for (let i = 0; i <= steps; i++) {
      const fraction = i / steps;
      const lat = startCoords[1] + (endCoords[1] - startCoords[1]) * fraction;
      const lng = startCoords[0] + (endCoords[0] - startCoords[0]) * fraction;
      coordinates.push([lng, lat]);
    }

    return {
      coordinates,
      distance: Math.round(distance), // in meters
      duration: Math.round(duration)  // in seconds
    };
  }

  try {
    const url = 'https://api.openrouteservice.org/v2/directions/driving-car';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        coordinates: [startCoords, endCoords]
      })
    });

    if (!response.ok) {
      throw new Error(`OpenRouteService error: ${response.statusText}`);
    }

    const result = await response.json();
    const route = result.routes[0];
    const geometry = route.geometry;
    
    // ORS returns encoded polyline or raw coordinates based on settings. Let's parse or extract.
    // By default, the v2 POST directions endpoint returns raw line coordinates in geojson format:
    const coordinates = route.segments[0].steps ? route.geometry.coordinates : [startCoords, endCoords];

    return {
      coordinates: route.geometry ? route.geometry.coordinates : coordinates,
      distance: route.summary.distance, // in meters
      duration: route.summary.duration  // in seconds
    };
  } catch (error) {
    console.error('OpenRouteService Routing Error:', error);
    // Simple fallback line
    return {
      coordinates: [startCoords, endCoords],
      distance: 5000,
      duration: 600
    };
  }
};

module.exports = {
  geocodeAddress,
  reverseGeocode,
  calculateRoute,
  PREDEFINED_LOCATIONS
};
