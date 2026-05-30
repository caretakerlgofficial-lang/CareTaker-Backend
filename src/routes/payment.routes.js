const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');

// Create payment order (Mocked)
router.post('/create-order', auth, async (req, res) => {
  try {
    const { amount, booking_type, booking_id } = req.body;

    if (!amount || !booking_type || !booking_id) {
      return res.status(400).json({ error: 'Amount, booking type, and booking ID are required.' });
    }

    // Direct mock order response
    res.json({
      order_id: `mock_order_${Math.random().toString(36).substr(2, 9)}`,
      amount: amount * 100,
      currency: 'INR',
      key_id: 'mock_key'
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create payment order.' });
  }
});

// Verify payment (Mocked)
router.post('/verify', auth, async (req, res) => {
  try {
    const { booking_type, booking_id } = req.body;

    res.json({
      message: 'Payment verified successfully (Mocked)',
      payment_id: `mock_payment_${Math.random().toString(36).substr(2, 9)}`
    });
  } catch (error) {
    res.status(500).json({ error: 'Payment verification failed.' });
  }
});

module.exports = router;
