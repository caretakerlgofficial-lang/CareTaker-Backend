const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const { db } = require('../config/firebase');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// All driver routes require auth + driver role
router.use(auth, roleCheck('driver'));

// Get assigned rides
router.get('/rides', async (req, res) => {
  try {
    const { data: rides, error } = await supabase
      .from('shuttle_bookings')
      .select('*, users!shuttle_bookings_user_id_fkey(full_name, phone, hostel)')
      .eq('driver_id', req.user.id)
      .order('travel_date', { ascending: true });

    if (error) throw error;
    res.json({ rides });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch rides.' });
  }
});

// Update ride status
router.put('/ride/:id', async (req, res) => {
  try {
    const { ride_status } = req.body;
    const validStatuses = ['accepted', 'picking_up', 'in_transit', 'completed', 'cancelled'];
    
    if (!validStatuses.includes(ride_status)) {
      return res.status(400).json({ error: 'Invalid ride status.' });
    }

    const { data, error } = await supabase
      .from('shuttle_bookings')
      .update({ ride_status })
      .eq('id', req.params.id)
      .eq('driver_id', req.user.id)
      .select()
      .single();

    if (error) throw error;

    // Update Firebase tracking status
    await db.ref(`tracking/${data.booking_id}`).update({
      status: ride_status,
      updatedAt: Date.now()
    });

    res.json({ message: 'Ride status updated', ride: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update ride.' });
  }
});

// Update driver location
router.post('/location', async (req, res) => {
  try {
    const { lat, lng, bookingId } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({ error: 'Latitude and longitude are required.' });
    }

    // Update global driver location
    await db.ref(`driver_locations/${req.user.id}`).set({
      lat,
      lng,
      name: req.user.full_name,
      available: true,
      updatedAt: Date.now()
    });

    // If actively on a ride, update tracking
    if (bookingId) {
      await db.ref(`tracking/${bookingId}`).update({
        driver_lat: lat,
        driver_lng: lng,
        driver_name: req.user.full_name,
        updatedAt: Date.now()
      });
    }

    res.json({ message: 'Location updated' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update location.' });
  }
});

// Toggle availability
router.put('/availability', async (req, res) => {
  try {
    const { available } = req.body;
    await db.ref(`driver_locations/${req.user.id}`).update({
      available: !!available,
      updatedAt: Date.now()
    });
    res.json({ message: `Driver is now ${available ? 'available' : 'offline'}` });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update availability.' });
  }
});

module.exports = router;
