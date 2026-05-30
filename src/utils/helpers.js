const { v4: uuidv4 } = require('uuid');

const generateTokenNumber = () => {
  const prefix = 'CT';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

const generateBookingId = () => {
  const prefix = 'SH';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

const PICKUP_LOCATIONS = [
  'Boys Hostel 1', 'Boys Hostel 2', 'Boys Hostel 3',
  'Boys Hostel 4', 'Boys Hostel 5', 'Boys Hostel 6',
  'Boys Studio 8', 'Boys Studio 9', 'Boys Studio 10',
  'Girls Hostel 1', 'Girls Hostel 2', 'Girls Hostel 3',
  'Girls Hostel 4', 'Girls Hostel 5', 'Girls Hostel 6',
  'Girls Hostel 7', 'Girls Hostel 8', 'Girls Hostel 9',
  'Apartments'
];

const SHUTTLE_DESTINATIONS = {
  'Jalandhar Junction': 'SHUTTLE_JALANDHAR_JUNCTION',
  'Jalandhar Cantt': 'SHUTTLE_JALANDHAR_CANTT',
  'Amritsar Railway Station': 'SHUTTLE_AMRITSAR_RAILWAY',
  'Chandigarh Railway Station': 'SHUTTLE_CHANDIGARH_RAILWAY',
  'Amritsar Airport': 'SHUTTLE_AMRITSAR_AIRPORT',
  'Chandigarh Airport': 'SHUTTLE_CHANDIGARH_AIRPORT',
  'New Delhi Railway Station': 'SHUTTLE_DELHI_RAILWAY',
  'New Delhi Airport': 'SHUTTLE_DELHI_AIRPORT'
};

const BASE_PACKAGE_ITEMS = [
  { name: 'Mattress', quantity: 1 },
  { name: 'Bags (any kind)', quantity: 2 },
  { name: 'Pillow', quantity: 1 },
  { name: 'Blanket', quantity: 1 },
  { name: 'Bucket + Mug Pair', quantity: 1 }
];

module.exports = {
  generateTokenNumber,
  generateBookingId,
  PICKUP_LOCATIONS,
  SHUTTLE_DESTINATIONS,
  BASE_PACKAGE_ITEMS
};
