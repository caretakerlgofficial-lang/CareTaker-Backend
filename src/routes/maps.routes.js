const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const mapsService = require('../services/maps.service');

// 1. Geocode endpoint (Address -> Lat/Lng)
router.get('/geocode', auth, async (req, res) => {
  try {
    const { address } = req.query;
    if (!address) {
      return res.status(400).json({ error: 'Address query parameter is required.' });
    }

    const data = await mapsService.geocodeAddress(address);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to geocode address.' });
  }
});

// 2. Reverse Geocode endpoint (Lat/Lng -> Readable Address)
router.get('/reverse-geocode', auth, async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ error: 'Valid numeric lat and lng parameters are required.' });
    }

    const address = await mapsService.reverseGeocode(lat, lng);
    res.json({ address, lat, lng });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to reverse geocode coordinates.' });
  }
});

// 3. Directions / Route endpoint
router.post('/route', auth, async (req, res) => {
  try {
    const { start, end } = req.body; // start and end are [lng, lat] coordinate arrays

    if (!start || !end || start.length !== 2 || end.length !== 2) {
      return res.status(400).json({ error: 'Both start and end must be coordinate arrays of [longitude, latitude].' });
    }

    const routeData = await mapsService.calculateRoute(start, end);
    res.json(routeData);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to calculate route.' });
  }
});

// 4. Resolve static coordinates for predefined bookings
router.get('/resolve-predefined', auth, async (req, res) => {
  try {
    const { pickup, destination } = req.query;
    let pickupCoords = null;
    let destinationCoords = null;

    if (pickup) {
      const normalizedPickup = pickup.trim().toLowerCase();
      if (mapsService.PREDEFINED_LOCATIONS[normalizedPickup]) {
        pickupCoords = mapsService.PREDEFINED_LOCATIONS[normalizedPickup];
      }
    }

    if (destination) {
      const normalizedDest = destination.trim().toLowerCase();
      if (mapsService.PREDEFINED_LOCATIONS[normalizedDest]) {
        destinationCoords = mapsService.PREDEFINED_LOCATIONS[normalizedDest];
      }
    }

    res.json({ pickupCoords, destinationCoords });
  } catch (error) {
    res.status(500).json({ error: 'Failed to resolve predefined coordinates.' });
  }
});

module.exports = router;
