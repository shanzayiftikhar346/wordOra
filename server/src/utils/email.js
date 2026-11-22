// Sends the password reset email.
//
//  - If SMTP settings are in .env (SMTP_HOST, SMTP_USER, SMTP_PASS), a real
//    email is sent with nodemailer.
//  - Otherwise, while developing, the link is printed in the terminal where the
//    server runs.
//
// If sending fails, the reset link is still printed (development only) and the
// error is logged. The forgot-password answer to the browser never changes, so
// nobody can use it to find out which emails have an account.

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function printLink(user, link) {
  console.log('');
  console.log('==================== PASSWORD RESET ====================');
  console.log(`Reset link for ${user.email}:`);
  console.log(link);
  console.log('The link works once and expires in 1 hour.');
  console.log('========================================================');
  console.log('');
}

export function emailIsConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendPasswordResetEmail(user, link) {
  if (!emailIsConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('Email is not set up (SMTP_* in .env): the password reset email was NOT sent.');
    } else {
      printLink(user, link);
    }
    return;
  }

  try {
    // Loaded only when needed, so the server also starts without nodemailer installed
    const { default: nodemailer } = await import('nodemailer');

    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 uses SSL from the start. 587 upgrades with STARTTLS.
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    const name = escapeHtml(user.fullName || 'there');
    const safeLink = escapeHtml(link);

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: 'Reset your WordOra password',
      text:
        `Hello ${user.fullName || ''},\n\n` +
        'Someone asked to reset the password of your WordOra account.\n' +
        `Open this link to choose a new password (it works once and expires in 1 hour):\n\n${link}\n\n` +
        'If this was not you, you can ignore this email. Your password stays the same.\n',
      html:
        `<p>Hello ${name},</p>` +
        '<p>Someone asked to reset the password of your WordOra account.</p>' +
        `<p><a href="${safeLink}">Choose a new password</a></p>` +
        '<p>The link works once and expires in 1 hour.</p>' +
        '<p>If this was not you, you can ignore this email. Your password stays the same.</p>',
    });

    console.log(`Password reset email sent to ${user.email}`);
  } catch (error) {
    console.error('Could not send the password reset email:', error.message);
    if (process.env.NODE_ENV !== 'production') printLink(user, link);
  }
}
