import {
  PASSWORD_RESET_REQUEST_TEMPLATE,
  PASSWORD_RESET_SUCCESS_TEMPLATE,
  VERIFICATION_EMAIL_TEMPLATE,
} from "./emailTemplates.js";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

const sender = {
  name: "UniBridge",
  email: "unibridge.official@gmail.com",
};

async function sendBrevoEmail({ to, subject, html }) {
  const apiKey = process.env.BREVO_API_KEY;

  console.log("[EMAIL] ▶ Attempting to send email to:", to);
  console.log("[EMAIL] ▶ Subject:", subject);
  console.log("[EMAIL] ▶ BREVO_API_KEY present:", !!apiKey);
  if (apiKey) {
    console.log("[EMAIL] ▶ BREVO_API_KEY length:", apiKey.length);
    console.log("[EMAIL] ▶ BREVO_API_KEY prefix:", apiKey.substring(0, 12) + "...");
  }

  if (!apiKey) {
    console.error("[EMAIL] ✗ BREVO_API_KEY is not set in environment variables!");
    throw new Error("BREVO_API_KEY is not set in environment variables");
  }

  console.log("[EMAIL] ▶ Sending POST request to Brevo API...");

  let response;
  try {
    response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
  } catch (fetchError) {
    console.error("[EMAIL] ✗ Network/fetch error contacting Brevo:", fetchError.message);
    throw new Error(`Network error contacting Brevo: ${fetchError.message}`);
  }

  console.log("[EMAIL] ▶ Brevo HTTP response status:", response.status);

  const responseBody = await response.text();
  console.log("[EMAIL] ▶ Brevo response body:", responseBody);

  if (!response.ok) {
    console.error("[EMAIL] ✗ Brevo rejected the request. Status:", response.status);
    throw new Error(`Brevo API error (${response.status}): ${responseBody}`);
  }

  let data;
  try {
    data = JSON.parse(responseBody);
  } catch {
    data = { raw: responseBody };
  }

  console.log("[EMAIL] ✓ Email sent successfully! MessageId:", data.messageId);
  return data;
}

export const sendVerificationEmail = async (email, verificationToken) => {
  try {
    await sendBrevoEmail({
      to: email,
      subject: "Verify your email",
      html: VERIFICATION_EMAIL_TEMPLATE.replace("{verificationCode}", verificationToken),
    });
  } catch (error) {
    console.error("Error sending verification email:", error);
    throw new Error(`Error sending verification email: ${error.message}`);
  }
};

export const sendWelcomeEmail = async (email, name) => {
  try {
    const welcomeHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; text-align: center;">
        <h2 style="color: #0284c7;">Welcome to UniBridge, ${name}!</h2>
        <p style="color: #334155; font-size: 16px;">We're thrilled to have you on board.</p>
        <p style="color: #334155; font-size: 16px;">Dive in, connect with others, and start sharing your journey with the community.</p>
        <br />
        <p style="color: #64748b; font-size: 14px;">Best regards,<br>The UniBridge Team</p>
      </div>
    `;

    await sendBrevoEmail({
      to: email,
      subject: "Welcome to UniBridge",
      html: welcomeHtml,
    });
  } catch (error) {
    console.error("Error sending welcome email:", error);
    throw new Error(`Error sending welcome email: ${error.message}`);
  }
};

export const sendPasswordResetEmail = async (email, resetURL) => {
  try {
    await sendBrevoEmail({
      to: email,
      subject: "Reset your password",
      html: PASSWORD_RESET_REQUEST_TEMPLATE.replace("{resetURL}", resetURL),
    });
  } catch (error) {
    console.error("Error sending password reset email:", error);
    throw new Error(`Error sending password reset email: ${error.message}`);
  }
};

export const sendResetSuccessEmail = async (email) => {
  try {
    await sendBrevoEmail({
      to: email,
      subject: "Password Reset Successful",
      html: PASSWORD_RESET_SUCCESS_TEMPLATE,
    });
  } catch (error) {
    console.error("Error sending password reset success email:", error);
    throw new Error(`Error sending password reset success email: ${error.message}`);
  }
};
