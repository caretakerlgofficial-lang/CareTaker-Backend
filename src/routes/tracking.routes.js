const express = require('express');
const router = express.Router();
const { db } = require('../config/firebase');
const auth = require('../middleware/auth');
const supabase = require('../config/supabase');
const mapsService = require('../services/maps.service');

// Get live tracking data for a shuttle booking
router.get('/:bookingId', auth, async (req, res) => {
  try {
    // 1. Fetch live tracking data from Firebase Realtime DB
    const ref = db.ref(`tracking/${req.params.bookingId}`);
    const snapshot = await ref.once('value');
    const liveData = snapshot.val();

    // 2. Fetch static booking details from Supabase to resolve route & locations
    const { data: booking, error: dbError } = await supabase
      .from('shuttle_bookings')
      .select('*, users!shuttle_bookings_user_id_fkey(full_name, phone), driver:users!shuttle_bookings_driver_id_fkey(full_name, phone)')
      .eq('booking_id', req.params.bookingId)
      .maybeSingle();

    if (dbError) {
      console.error('Supabase fetch error:', dbError);
    }

    let pickupCoords = null;
    let destinationCoords = null;
    let routeCoordinates = [];
    let distance = 0;
    let duration = 0;

    if (booking) {
      // Resolve pickup and destination coordinates
      try {
        pickupCoords = await mapsService.geocodeAddress(booking.pickup_location);
        destinationCoords = await mapsService.geocodeAddress(booking.destination);

        if (pickupCoords && destinationCoords) {
          // Calculate route polyline
          const route = await mapsService.calculateRoute(
            [pickupCoords.lng, pickupCoords.lat],
            [destinationCoords.lng, destinationCoords.lat]
          );
          routeCoordinates = route.coordinates;
          distance = route.distance;
          duration = route.duration;
        }
      } catch (mapErr) {
        console.error('Map coordinate resolution failed:', mapErr);
      }
    }

    // Enrich live tracking data with DB values if driver is assigned but hasn't streamed GPS yet
    const trackingObj = liveData || (booking ? { status: booking.ride_status || 'pending', updatedAt: Date.now() } : null);
    if (trackingObj && booking && booking.driver) {
      if (!trackingObj.driver_name) {
        trackingObj.driver_name = booking.driver.full_name;
      }
      if (!trackingObj.driver_phone) {
        trackingObj.driver_phone = booking.driver.phone;
      }
    }

    res.json({
      tracking: trackingObj,
      booking: booking || null,
      pickupCoords,
      destinationCoords,
      routeCoordinates,
      distance,
      duration
    });
  } catch (error) {
    console.error('Tracking error:', error);
    res.status(500).json({ error: 'Failed to fetch tracking data.' });
  }
});

// Get nearby available drivers
router.get('/drivers/nearby', auth, async (req, res) => {
  try {
    const ref = db.ref('driver_locations');
    const snapshot = await ref.once('value');
    const locations = snapshot.val() || {};

    const availableDrivers = Object.entries(locations)
      .filter(([_, data]) => data.available)
      .map(([driverId, data]) => ({
        driverId,
        lat: data.lat,
        lng: data.lng,
        name: data.name,
        updatedAt: data.updatedAt
      }));

    res.json({ drivers: availableDrivers });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch nearby drivers.' });
  }
});

module.exports = router;
