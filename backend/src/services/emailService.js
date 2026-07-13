const transporter = require('../config/email');

async function sendBookingConfirmation(booking) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: booking.customer_email,
    subject: `Booking Confirmation – ${booking.order_id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1e40af;">Booking Confirmed</h2>
        <p>Dear ${booking.customer_name},</p>
        <p>Your reservation at IJA Resorts has been received.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr><td><strong>Order ID:</strong></td><td>${booking.order_id}</td></tr>
          <tr><td><strong>Check-in:</strong></td><td>${booking.check_in}</td></tr>
          <tr><td><strong>Check-out:</strong></td><td>${booking.check_out}</td></tr>
          <tr><td><strong>Total Amount:</strong></td><td>$${booking.total_amount}</td></tr>
        </table>
        <p>Your cancellation PIN: <strong>${booking.cancellation_pin}</strong></p>
        <p>Thank you for choosing IJA.</p>
      </div>
    `
  };
  return transporter.sendMail(mailOptions);
}

async function sendPaymentConfirmation(booking, payment) {
  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: booking.customer_email,
    subject: `Payment Confirmed – ${booking.order_id}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10b981;">Payment Successful</h2>
        <p>Dear ${booking.customer_name},</p>
        <p>Your payment of <strong>$${payment.amount}</strong> has been received.</p>
        <p>Your booking <strong>${booking.order_id}</strong> is now confirmed.</p>
      </div>
    `
  };
  return transporter.sendMail(mailOptions);
}

module.exports = { sendBookingConfirmation, sendPaymentConfirmation };