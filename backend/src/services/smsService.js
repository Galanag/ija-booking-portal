const axios = require('axios');
const logger = require('../config/logger');

/**
 * SMS notification service.
 * Supports Africa's Talking (primary for Ethiopia) and Twilio (fallback).
 * Configure via env vars:
 *   SMS_PROVIDER=africastalking|twilio
 *   AT_USERNAME, AT_API_KEY, AT_SENDER_ID
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER
 */

async function sendViaAfricasTalking(phone, message) {
  const username = process.env.AT_USERNAME;
  const apiKey = process.env.AT_API_KEY;
  if (!username || !apiKey) {
    logger.warn('SMS skipped: Africa\'s Talking credentials not configured');
    return { skipped: true };
  }

  const response = await axios.post(
    'https://api.africastalking.com/version1/messaging',
    {
      username,
      to: phone,
      message,
      ...(process.env.AT_SENDER_ID ? { from: process.env.AT_SENDER_ID } : {}),
    },
    {
      headers: {
        apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      timeout: 15000,
    }
  );
  return response.data;
}

async function sendViaTwilio(phone, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    logger.warn('SMS skipped: Twilio credentials not configured');
    return { skipped: true };
  }

  const response = await axios.post(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    new URLSearchParams({ To: phone, From: from, Body: message }).toString(),
    {
      auth: { username: sid, password: token },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 15000,
    }
  );
  return response.data;
}

/**
 * Send an SMS. Never throws - failures are logged only so that
 * booking flows are not broken by SMS outages.
 */
async function sendSms(phone, message) {
  if (!phone) return { skipped: true };
  const provider = (process.env.SMS_PROVIDER || 'africastalking').toLowerCase();
  try {
    let result;
    if (provider === 'twilio') {
      result = await sendViaTwilio(phone, message);
    } else {
      result = await sendViaAfricasTalking(phone, message);
    }
    logger.info(`SMS sent via ${provider} to ${phone}`);
    return result;
  } catch (err) {
    logger.error(`SMS failed via ${provider} to ${phone}: ${err.response?.data || err.message}`);
    return { error: true };
  }
}

/** Booking confirmation SMS */
async function sendBookingConfirmationSms(booking) {
  const message = `IJA Resorts: Booking ${booking.order_id} received. Total ETB ${booking.total_amount}. Cancellation PIN: ${booking.cancellation_pin}. Thank you!`;
  return sendSms(booking.customer_phone, message);
}

/** Payment confirmation SMS */
async function sendPaymentConfirmationSms(booking, amount) {
  const message = `IJA Resorts: Payment of ETB ${amount} received for booking ${booking.order_id}. Your booking is confirmed.`;
  return sendSms(booking.customer_phone, message);
}

module.exports = { sendSms, sendBookingConfirmationSms, sendPaymentConfirmationSms };