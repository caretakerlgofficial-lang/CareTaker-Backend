const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendBookingConfirmation = async (to, bookingData) => {
  const { token_number, pickup_date, pickup_time, pickup_location, total_price } = bookingData;

  const html = `
    <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #fffbea; border-radius: 16px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #f3d75c 0%, #f0a500 100%); padding: 32px; text-align: center;">
        <h1 style="color: #1a1a1a; margin: 0; font-size: 28px;">CareTaker</h1>
        <p style="color: #333; margin: 8px 0 0;">Booking Confirmed! 🎉</p>
      </div>
      <div style="padding: 32px;">
        <h2 style="color: #1a1a1a;">Your Storage Booking Details</h2>
        <div style="background: white; border-radius: 12px; padding: 24px; margin: 16px 0; border: 1px solid #f3d75c;">
          <p><strong>Token Number:</strong> <span style="font-size: 20px; color: #f0a500; font-weight: bold;">${token_number}</span></p>
          <p><strong>Pickup Date:</strong> ${pickup_date}</p>
          <p><strong>Pickup Time:</strong> ${pickup_time}</p>
          <p><strong>Location:</strong> ${pickup_location}</p>
          <p><strong>Total Amount:</strong> ₹${total_price}</p>
        </div>
        <div style="background: #fff3cd; border-radius: 8px; padding: 16px; margin-top: 16px;">
          <p style="margin: 0; color: #856404;">⚠️ <strong>Important:</strong> Please write your token number <strong>${token_number}</strong> on the luggage sticker during pickup.</p>
        </div>
      </div>
      <div style="background: #1a1a1a; padding: 20px; text-align: center;">
        <p style="color: #999; margin: 0; font-size: 12px;">© ${new Date().getFullYear()} CareTaker. All rights reserved.</p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || '"CareTaker" <noreply@caretaker.in>',
      to,
      subject: `CareTaker - Booking Confirmed | Token: ${token_number}`,
      html
    });
    return true;
  } catch (error) {
    console.error('Email send error:', error);
    return false;
  }
};

const sendShuttleConfirmation = async (to, bookingData) => {
  const { booking_id, destination, travel_date, travel_time, price } = bookingData;

  const html = `
    <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #fffbea; border-radius: 16px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #f3d75c 0%, #f0a500 100%); padding: 32px; text-align: center;">
        <h1 style="color: #1a1a1a; margin: 0; font-size: 28px;">CareTaker Shuttle</h1>
        <p style="color: #333; margin: 8px 0 0;">Ride Booked! 🚗</p>
      </div>
      <div style="padding: 32px;">
        <h2 style="color: #1a1a1a;">Your Shuttle Booking Details</h2>
        <div style="background: white; border-radius: 12px; padding: 24px; margin: 16px 0; border: 1px solid #f3d75c;">
          <p><strong>Booking ID:</strong> ${booking_id}</p>
          <p><strong>Destination:</strong> ${destination}</p>
          <p><strong>Travel Date:</strong> ${travel_date}</p>
          <p><strong>Travel Time:</strong> ${travel_time}</p>
          <p><strong>Amount:</strong> ₹${price}</p>
        </div>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || '"CareTaker" <noreply@caretaker.in>',
      to,
      subject: `CareTaker Shuttle - Ride Confirmed | ${destination}`,
      html
    });
    return true;
  } catch (error) {
    console.error('Email send error:', error);
    return false;
  }
};

module.exports = { sendBookingConfirmation, sendShuttleConfirmation };
