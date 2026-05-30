const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const auth = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validator');
const { generateBookingId, SHUTTLE_DESTINATIONS } = require('../utils/helpers');

// Get shuttle pricing
router.get('/pricing', async (req, res) => {
  try {
    const pricing = {};
    for (const [dest, envKey] of Object.entries(SHUTTLE_DESTINATIONS)) {
      pricing[dest] = Number(process.env[envKey]) || 499;
    }
    res.json({ pricing, destinations: Object.keys(SHUTTLE_DESTINATIONS) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch shuttle pricing.' });
  }
});

// Create shuttle booking
router.post('/book', auth, validate(schemas.shuttleBooking), async (req, res) => {
  try {
    const { pickup_location, destination, travel_date, travel_time, passengers, utr_number } = req.body;

    // Check duplicate UTR first
    const { data: existingUtr } = await supabase
      .from('unverified_payments')
      .select('id')
      .eq('utr_number', utr_number)
      .single();

    if (existingUtr) {
      return res.status(409).json({ error: 'This UTR/Transaction number has already been submitted.' });
    }

    const envKey = SHUTTLE_DESTINATIONS[destination];
    if (!envKey) {
      return res.status(400).json({ error: 'Invalid destination.' });
    }

    const pricePerPerson = Number(process.env[envKey]) || 499;
    const totalPrice = pricePerPerson * (passengers || 1);
    const bookingId = generateBookingId();

    const { data: booking, error } = await supabase
      .from('shuttle_bookings')
      .insert({
        user_id: req.user.id,
        booking_id: bookingId,
        pickup_location,
        destination,
        travel_date,
        travel_time,
        passengers: passengers || 1,
        price: totalPrice,
        payment_status: 'pending',
        ride_status: 'pending'
      })
      .select()
      .single();

    if (error) throw error;

    // Insert into unverified_payments
    const { error: paymentError } = await supabase
      .from('unverified_payments')
      .insert({
        user_id: req.user.id,
        booking_type: 'shuttle',
        booking_id: booking.id,
        utr_number,
        amount: totalPrice,
        status: 'pending'
      });

    if (paymentError) {
      // safe cleanup rollback
      await supabase.from('shuttle_bookings').delete().eq('id', booking.id);
      throw paymentError;
    }

    res.status(201).json({
      message: 'Shuttle booking created successfully',
      booking
    });
  } catch (error) {
    console.error('Shuttle booking error:', error);
    res.status(500).json({ error: 'Failed to create shuttle booking.' });
  }
});

// Get user shuttle bookings
router.get('/bookings', auth, async (req, res) => {
  try {
    const { data: bookings, error } = await supabase
      .from('shuttle_bookings')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ bookings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch shuttle bookings.' });
  }
});

module.exports = router;
