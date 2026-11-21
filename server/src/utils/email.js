// There is no email service connected yet, so in development the reset link
// is printed in the terminal where the server is running.
// Later, replace the body of this function with real email sending
// (for example with nodemailer and your email provider's SMTP details).
export async function sendPasswordResetEmail(user, link) {
  if (process.env.NODE_ENV === 'production') {
    console.warn('Email is not set up yet: the password reset email was NOT sent.');
    return;
  }

  console.log('');
  console.log('==================== PASSWORD RESET ====================');
  console.log(`Reset link for ${user.email}:`);
  console.log(link);
  console.log('The link works once and expires in 1 hour.');
  console.log('========================================================');
  console.log('');
}
