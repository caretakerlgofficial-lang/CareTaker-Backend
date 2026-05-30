const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const auth = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validator');
const { generateTokenNumber, BASE_PACKAGE_ITEMS } = require('../utils/helpers');
const QRCode = require('qrcode');

// Get pricing config
router.get('/pricing', async (req, res) => {
  try {
    res.json({
      base_price: Number(process.env.STORAGE_BASE_PRICE) || 1499,
      extra_item_price: Number(process.env.EXTRA_ITEM_PRICE) || 100,
      extra_day_price: Number(process.env.EXTRA_DAY_PRICE) || 50,
      default_duration: Number(process.env.DEFAULT_DURATION_DAYS) || 60,
      base_items: BASE_PACKAGE_ITEMS
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch pricing.' });
  }
});

// Create storage booking
router.post('/book', auth, validate(schemas.storageBooking), async (req, res) => {
  try {
    const { pickup_date, pickup_time, pickup_location, extra_items, extra_days, utr_number } = req.body;
    const userId = req.user.id;

    // Check duplicate UTR first
    const { data: existingUtr } = await supabase
      .from('unverified_payments')
      .select('id')
      .eq('utr_number', utr_number)
      .single();

    if (existingUtr) {
      return res.status(409).json({ error: 'This UTR/Transaction number has already been submitted.' });
    }

    const basePrice = Number(process.env.STORAGE_BASE_PRICE) || 1499;
    const extraItemPrice = Number(process.env.EXTRA_ITEM_PRICE) || 100;
    const extraDayPrice = Number(process.env.EXTRA_DAY_PRICE) || 50;
    const defaultDuration = Number(process.env.DEFAULT_DURATION_DAYS) || 60;

    // Calculate extra items cost
    const totalExtraItems = (extra_items || []).reduce((sum, item) => sum + item.quantity, 0);
    const extraItemsCost = totalExtraItems * extraItemPrice;

    // Calculate extra days cost
    const extraDaysCost = (extra_days || 0) * extraDayPrice;

    const totalPrice = basePrice + extraItemsCost + extraDaysCost;
    const tokenNumber = generateTokenNumber();

    // Generate QR code
    const qrData = JSON.stringify({
      token: tokenNumber,
      user: req.user.full_name,
      regId: req.user.registration_id,
      date: pickup_date
    });
    const qrCode = await QRCode.toDataURL(qrData);

    const { data: booking, error } = await supabase
      .from('storage_bookings')
      .insert({
        user_id: userId,
        token_number: tokenNumber,
        qr_code: qrCode,
        pickup_date,
        pickup_time,
        pickup_location,
        items: BASE_PACKAGE_ITEMS,
        extra_items: extra_items || [],
        duration_days: defaultDuration,
        extra_days: extra_days || 0,
        base_price: basePrice,
        extra_items_price: extraItemsCost,
        extra_days_price: extraDaysCost,
        total_price: totalPrice,
        payment_status: 'pending'
      })
      .select()
      .single();

    if (error) throw error;

    // Insert into unverified_payments
    const { error: paymentError } = await supabase
      .from('unverified_payments')
      .insert({
        user_id: userId,
        booking_type: 'storage',
        booking_id: booking.id,
        utr_number,
        amount: totalPrice,
        status: 'pending'
      });

    if (paymentError) {
      // safe cleanup rollback
      await supabase.from('storage_bookings').delete().eq('id', booking.id);
      throw paymentError;
    }

    res.status(201).json({
      message: 'Storage booking created successfully',
      booking,
      pricing: {
        base_price: basePrice,
        extra_items_cost: extraItemsCost,
        extra_days_cost: extraDaysCost,
        total: totalPrice
      }
    });
  } catch (error) {
    console.error('Booking error:', error);
    res.status(500).json({ error: 'Failed to create booking.' });
  }
});

// Get user bookings
router.get('/bookings', auth, async (req, res) => {
  try {
    const { data: bookings, error } = await supabase
      .from('storage_bookings')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ bookings });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
});

// Get single booking
router.get('/booking/:id', auth, async (req, res) => {
  try {
    const { data: booking, error } = await supabase
      .from('storage_bookings')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    // Check ownership or admin
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }

    res.json({ booking });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch booking.' });
  }
});

module.exports = router;
