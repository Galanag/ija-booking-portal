const transporter = require('../config/email');

// HTML-escape user-supplied values to prevent email HTML injection
// Uses String.fromCharCode to avoid any entity-rendering ambiguity
function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, function () { return String.fromCharCode(38) + 'amp;'; })
    .replace(/</g, function () { return String.fromCharCode(38) + 'lt;'; })
    .replace(/>/g, function () { return String.fromCharCode(38) + 'gt;'; })
    .replace(/"/g, function () { return String.fromCharCode(38) + 'quot;'; })
    .replace(/'/g, function () { return String.fromCharCode(38) + '#39;'; });
}

async function sendBookingConfirmation(booking) {
  const receiptUrl = `${process.env.FRONTEND_URL}/receipt/${esc(booking.order_id)}`;
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: booking.customer_email,
    subject: `Booking Confirmation – ${esc(booking.order_id)}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1e40af;">Booking Confirmed</h2>
        <p>Dear ${esc(booking.customer_name)},</p>
        <p>Your reservation at IJA Resorts has been received.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr><td><strong>Order ID:</strong></td><td>${esc(booking.order_id)}</td></tr>
          <tr><td><strong>Check-in:</strong></td><td>${esc(booking.check_in)}</td></tr>
          <tr><td><strong>Check-out:</strong></td><td>${esc(booking.check_out)}</td></tr>
          <tr><td><strong>Total Amount:</strong></td><td>$${esc(booking.total_amount)}</td></tr>
        </table>
        <p>Your cancellation PIN: <strong>${esc(booking.cancellation_pin)}</strong></p>
        <p>
          <a href="${receiptUrl}" style="display: inline-block; background-color: #18783b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
            View Your Receipt
          </a>
        </p>
        <p>Thank you for choosing IJA.</p>
      </div>
    `
  };
  await transporter.sendMail(mailOptions);

  // Send copy to admin
  const adminMail = {
    from: process.env.EMAIL_FROM,
    to: 'ijadevelopers1@gmail.com',
    subject: `New Booking – ${esc(booking.order_id)}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #18783b;">New Booking Received</h2>
        <p><strong>Order ID:</strong> ${esc(booking.order_id)}</p>
        <p><strong>Customer:</strong> ${esc(booking.customer_name)} (${esc(booking.customer_email)}, ${esc(booking.customer_phone)})</p>
        <p><strong>Dates:</strong> ${esc(booking.check_in)} → ${esc(booking.check_out)}</p>
        <p><strong>Amount:</strong> $${esc(booking.total_amount)}</p>
        <p><strong>Booking Type:</strong> ${esc(booking.booking_type)}</p>
        <p><a href="${receiptUrl}">View Receipt</a></p>
      </div>
    `
  };
  await transporter.sendMail(adminMail);
}

async function sendPaymentConfirmation(booking, payment) {
  const receiptUrl = `${process.env.FRONTEND_URL}/receipt/${esc(booking.order_id)}`;
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: booking.customer_email,
    subject: `Payment Confirmed – ${esc(booking.order_id)}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Payment Successful</h2>
        <p>Dear ${esc(booking.customer_name)},</p>
        <p>Your payment of <strong>$${esc(payment.amount)}</strong> has been received.</p>
        <p>Your booking <strong>${esc(booking.order_id)}</strong> is now confirmed.</p>
        <p>
          <a href="${receiptUrl}" style="display: inline-block; background-color: #18783b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
            View Receipt
          </a>
        </p>
      </div>
    `
  };
  await transporter.sendMail(mailOptions);
}

async function sendStatusUpdate(booking) {
  const receiptUrl = `${process.env.FRONTEND_URL}/receipt/${esc(booking.order_id)}`;
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: booking.customer_email,
    subject: `Booking Status Updated – ${esc(booking.order_id)}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1e40af;">Booking Status Updated</h2>
        <p>Dear ${esc(booking.customer_name)},</p>
        <p>Your booking <strong>${esc(booking.order_id)}</strong> is now <strong>${esc(booking.status)}</strong>.</p>
        <p>
          <a href="${receiptUrl}" style="display: inline-block; background-color: #18783b; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
            View Receipt
          </a>
        </p>
      </div>
    `
  };
  await transporter.sendMail(mailOptions);
}

module.exports = { sendBookingConfirmation, sendPaymentConfirmation, sendStatusUpdate };
