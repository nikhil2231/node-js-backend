const nodemailer = require('nodemailer');
const user = process.env.USER_email;
console.log(user);
const sendEmail = async options => {
  // Step 1: Create a Transport
  const transporter = nodemailer.createTransport({
    host: 'sandbox.smtp.mailtrap.io',
    port: 2525,
    auth: {
      user: '94d9e5408684bc',
      pass: '18fecaa428f706'
    }
  });

  // Step 2: Define the email options
  const mailOptions = {
    from: 'nik <nik@gmail.comm>',
    to: options.email,
    subject: options.subject,
    text: options.message
  };

  // Step 3: Send the email
  await transporter.sendMail(mailOptions);
};

module.exports = sendEmail;
