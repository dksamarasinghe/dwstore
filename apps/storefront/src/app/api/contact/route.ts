import { NextRequest, NextResponse } from 'next/server';
import { readDataJson } from '@/lib/data-paths';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, phone, message } = body;

    if (!name || !message) {
      return NextResponse.json(
        { success: false, error: 'Name and message are required fields.' },
        { status: 400 }
      );
    }

    const emailConfig = readDataJson<any>('email-config.json', null) || {};
    const apiKey = (process.env.RESEND_API_KEY || emailConfig.resendApiKey || '').trim();
    const supportEmail = (process.env.SUPPORT_EMAIL || emailConfig.supportEmail || 'support@dwstore.lk').trim();
    const rawFrom = (process.env.FROM_EMAIL || process.env.RESEND_FROM_EMAIL || emailConfig.fromEmail || 'DW Store <admin@dwstore.lk>').trim();
    const fromEmail =
      rawFrom.toLowerCase().includes('@gmail.com') ||
      rawFrom.toLowerCase().includes('@yahoo.com') ||
      !rawFrom.includes('@dwstore.lk')
        ? 'DW Store <admin@dwstore.lk>'
        : rawFrom;

    const senderReplyTo = email && email.includes('@') ? email.trim() : supportEmail;

    if (!apiKey) {
      console.log(`[Contact Form] RESEND_API_KEY is not set. Inquiry logged from ${name} (${email || phone || 'no contact'}): ${message}`);
      return NextResponse.json({
        success: true,
        message: 'Your inquiry has been received! Our support team will get back to you shortly.',
      });
    }

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.05);">
        <div style="background-color: #0f172a; padding: 24px; text-align: center;">
          <img
            src="https://dwstore.lk/dwstore_logo_white.png"
            alt="DWstore.lk"
            width="180"
            style="display: block; margin: 0 auto 8px auto; max-width: 180px; width: 100%; height: auto; border: 0;"
          />
          <p style="color: #94a3b8; font-size: 11px; margin: 0; letter-spacing: 1px; font-weight: 700; text-transform: uppercase;">
            Website Customer Inquiry &bull; DWstore.lk
          </p>
        </div>
        <div style="padding: 24px;">
          <h2 style="color: #0f172a; margin-top: 0; font-size: 18px; font-weight: 800; border-bottom: 2px solid #f1f5f9; padding-bottom: 12px;">
            📩 New Message from Contact Form
          </h2>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 20px;">
            <tr>
              <td style="padding: 8px 0; color: #64748b; width: 120px; font-weight: 600;">Customer Name:</td>
              <td style="padding: 8px 0; color: #0f172a; font-weight: 700;">${name}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Email Address:</td>
              <td style="padding: 8px 0; color: #2563eb; font-weight: 600;">${email || 'Not provided'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Phone / WhatsApp:</td>
              <td style="padding: 8px 0; color: #0f172a; font-weight: 600;">${phone || 'Not provided'}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 600;">Submitted Time:</td>
              <td style="padding: 8px 0; color: #64748b;">${new Date().toLocaleString('en-US', { timeZone: 'Asia/Colombo' })} (Sri Lanka Time)</td>
            </tr>
          </table>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #475569;">
              Customer Message:
            </p>
            <p style="margin: 0; font-size: 13px; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">${message}</p>
          </div>

          <div style="text-align: center; margin-top: 24px;">
            <a href="mailto:${senderReplyTo}?subject=${encodeURIComponent(`Re: Your DWstore Inquiry - ${name}`)}" style="background-color: #2563eb; color: #ffffff; padding: 10px 24px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: 700; display: inline-block;">
              Reply to ${name} (${senderReplyTo})
            </a>
          </div>
        </div>
        <div style="background-color: #f1f5f9; padding: 12px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8;">
          Sent from DWstore.lk Customer Contact Form to ${supportEmail}
        </div>
      </div>
    `;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [supportEmail],
        reply_to: senderReplyTo,
        replyTo: senderReplyTo,
        subject: `📩 New Contact Inquiry from ${name} - DWstore.lk`,
        html: htmlContent,
      }),
    });

    const resData = await res.json();

    if (!res.ok) {
      console.error('[Resend Error] Contact form dispatch failed:', resData);
      return NextResponse.json(
        { success: false, error: resData.message || 'Failed to send message via email.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Your inquiry has been sent successfully! Our team will respond shortly.',
      id: resData.id,
    });
  } catch (err: any) {
    console.error('[Contact Form Exception]:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
