
import 'dotenv/config';
import { createTransport } from 'nodemailer';

const transporter = createTransport({
  host: "smtp-relay.brevo.com",
  port: 587,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

transporter.verify((error) => {
  if (error) {
    console.error("SMTP verification failed:", error.message);
  } else {
    console.log("SMTP server is ready");
  }
});

const sendEmail = async ({ to, subject, body }) => {
  const response = await transporter.sendMail({
    from: {
      name: "EMS",
      address: process.env.SENDER_EMAIL.trim(),
    },
    to: to.trim(),
    subject,
    html: body,
  });

  console.log("BREVO SMTP RESPONSE:", {
    accepted: response.accepted,
    rejected: response.rejected,
    response: response.response,
    messageId: response.messageId,
    envelope: response.envelope,
  });

  return response;
};

export default sendEmail;
