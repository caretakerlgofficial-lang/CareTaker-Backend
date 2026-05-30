const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// All admin routes require auth + admin role
router.use(auth, roleCheck('admin'));

// Get all storage bookings
router.get('/storage-bookings', async (req, res) => {
  try {
    const { status, page = 1, limit = 100 } = req.query;
    let query = supabase
      .from('storage_bookings')
      .select('*, users(full_name, email, phone, registration_id, hostel)', { count: 'exact' });

    if (status) {
      query = query.eq('payment_status', status);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(0, Number(limit) - 1);

    if (error) throw error;
    res.json({ bookings: data, total: count });
  } catch (error) {
    console.error('Admin fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch bookings.' });
  }
});


// Get all shuttle bookings
router.get('/shuttle-bookings', async (req, res) => {
  try {
    const { data, error, count } = await supabase
      .from('shuttle_bookings')
      .select('*, users!shuttle_bookings_user_id_fkey(full_name, email, phone, registration_id), driver:users!shuttle_bookings_driver_id_fkey(id, full_name, phone)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(0, 99);

    if (error) throw error;
    res.json({ bookings: data, total: count });
  } catch (error) {
    console.error('Shuttle bookings fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch shuttle bookings.' });
  }
});


// Update storage booking status
router.put('/storage-booking/:id', async (req, res) => {
  try {
    const { pickup_status, storage_status, delivery_status, assigned_staff } = req.body;
    const updates = {};
    if (pickup_status) updates.pickup_status = pickup_status;
    if (storage_status) updates.storage_status = storage_status;
    if (delivery_status) updates.delivery_status = delivery_status;
    if (assigned_staff) updates.assigned_staff = assigned_staff;

    const { data, error } = await supabase
      .from('storage_bookings')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ message: 'Booking updated successfully', booking: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update booking.' });
  }
});

// Update shuttle booking status
router.put('/shuttle-booking/:id', async (req, res) => {
  try {
    const { ride_status, driver_id } = req.body;
    const updates = {};
    if (ride_status) updates.ride_status = ride_status;
    if (driver_id) updates.driver_id = driver_id;

    const { data, error } = await supabase
      .from('shuttle_bookings')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ message: 'Shuttle booking updated', booking: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update shuttle booking.' });
  }
});

// Analytics
router.get('/analytics', async (req, res) => {
  try {
    const { data: storageBookings } = await supabase
      .from('storage_bookings')
      .select('id, total_price, payment_status, created_at');

    const { data: shuttleBookings } = await supabase
      .from('shuttle_bookings')
      .select('id, price, payment_status, created_at');

    const { data: users } = await supabase
      .from('users')
      .select('id, role, created_at');

    const totalStorageRevenue = (storageBookings || [])
      .filter(b => b.payment_status === 'completed')
      .reduce((sum, b) => sum + Number(b.total_price), 0);

    const totalShuttleRevenue = (shuttleBookings || [])
      .filter(b => b.payment_status === 'completed')
      .reduce((sum, b) => sum + Number(b.price), 0);

    res.json({
      analytics: {
        total_storage_bookings: (storageBookings || []).length,
        total_shuttle_bookings: (shuttleBookings || []).length,
        total_users: (users || []).filter(u => u.role === 'student').length,
        total_drivers: (users || []).filter(u => u.role === 'driver').length,
        total_storage_revenue: totalStorageRevenue,
        total_shuttle_revenue: totalShuttleRevenue,
        total_revenue: totalStorageRevenue + totalShuttleRevenue,
        pending_storage: (storageBookings || []).filter(b => b.payment_status === 'pending').length,
        pending_shuttle: (shuttleBookings || []).filter(b => b.payment_status === 'pending').length
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});

// Update pricing
router.put('/pricing', async (req, res) => {
  try {
    const { key, value, description } = req.body;
    const { data, error } = await supabase
      .from('pricing_config')
      .upsert({ key, value, description, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      .select()
      .single();

    if (error) throw error;
    res.json({ message: 'Pricing updated', config: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update pricing.' });
  }
});

// Get all drivers
router.get('/drivers', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, email, phone')
      .eq('role', 'driver');

    if (error) throw error;
    res.json({ drivers: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch drivers.' });
  }
});

// Fetch all pending unverified payments for manual review
router.get('/unverified-payments', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('unverified_payments')
      .select('*, users(full_name, email, phone, registration_id)')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ payments: data || [] });
  } catch (error) {
    console.error('Fetch unverified payments error:', error);
    res.status(500).json({ error: 'Failed to fetch unverified payments.' });
  }
});

// Manually verify a registration payment
router.post('/verify-payment/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { data: payment, error: fetchError } = await supabase
      .from('unverified_payments')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !payment) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }

    // 1. Update the booking status
    const table = payment.booking_type === 'storage' ? 'storage_bookings' : 'shuttle_bookings';
    const { error: bookingError } = await supabase
      .from(table)
      .update({
        payment_status: 'completed',
        payment_id: payment.utr_number
      })
      .eq('id', payment.booking_id);

    if (bookingError) throw bookingError;

    // 2. Update payment status
    const { error: updateError } = await supabase
      .from('unverified_payments')
      .update({
        status: 'verified',
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (updateError) throw updateError;

    res.json({ message: 'Payment verified successfully.' });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({ error: 'Failed to verify payment.' });
  }
});

// Manually reject a registration payment
router.post('/reject-payment/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { data: payment, error: fetchError } = await supabase
      .from('unverified_payments')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !payment) {
      return res.status(404).json({ error: 'Payment record not found.' });
    }

    // 1. Update the booking status to failed
    const table = payment.booking_type === 'storage' ? 'storage_bookings' : 'shuttle_bookings';
    const { error: bookingError } = await supabase
      .from(table)
      .update({
        payment_status: 'failed'
      })
      .eq('id', payment.booking_id);

    if (bookingError) throw bookingError;

    // 2. Update payment status to rejected
    const { error: updateError } = await supabase
      .from('unverified_payments')
      .update({
        status: 'rejected',
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (updateError) throw updateError;

    res.json({ message: 'Payment rejected.' });
  } catch (error) {
    console.error('Reject payment error:', error);
    res.status(500).json({ error: 'Failed to reject payment.' });
  }
});

module.exports = router;
