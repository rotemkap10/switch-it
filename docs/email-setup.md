# Sign-up and password emails

Supabase sends two emails for us: the sign-up confirmation and the password reset. Out of the box they come from Supabase's shared sender, in English, and only about two an hour for the whole project. That is fine for testing but not for the pilot.

The Hebrew versions are in `supabase/templates/`. `supabase/config.toml` uses them for local development only. The hosted project does not read that file, so the steps below set it up in the Supabase dashboard.

## What you need

- A domain of our own, for example one bought through Vercel. The site can stay on `vercel.app`; the domain is only for sending email.
- A free [Resend](https://resend.com) account.

## 1. Let Resend send from the domain

1. In Resend, go to **Domains → Add domain** and enter the domain.
2. Resend lists a few DNS records (SPF, DKIM, and usually an MX record for bounces).
3. If the domain is in Vercel, add each record under **Vercel → Domains → the domain → DNS Records**. Otherwise add them wherever the domain's DNS is managed.
4. Wait until Resend shows the domain as **Verified**. This usually takes minutes, sometimes a few hours.
5. In Resend, go to **API Keys → Create API key** with **Sending access**. Copy it; Resend shows it once.

Never commit the key. It goes only into the Supabase dashboard.

## 2. Point Supabase at Resend

In the Supabase dashboard, open **Authentication → Emails → SMTP Settings**, turn on **Enable Custom SMTP**, and fill in:

| Field | Value |
| --- | --- |
| Sender email | `no-reply@<the domain>` |
| Sender name | `Switch It` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the Resend API key |

## 3. Paste the Hebrew templates

Do this after step 2. On the free plan, Supabase refuses template changes while the project still uses its built-in email sender (error `entitlement_required`, feature `auth.email_templates`).

Still under **Authentication → Emails**, in **Templates**:

| Template | Subject | Body |
| --- | --- | --- |
| Confirm signup | `אישור כתובת האימייל ב-Switch It` | contents of `supabase/templates/confirmation.html` |
| Reset password | `איפוס הסיסמה ב-Switch It` | contents of `supabase/templates/recovery.html` |

Paste the whole HTML file, from `<!DOCTYPE html>` to the end, and save each template.

## 4. Check the limits and links

- **Authentication → Rate Limits**: once custom SMTP is on, raise the email limit to what the pilot needs, for example 100 an hour.
- **Authentication → URL Configuration**: the **Site URL** must be the production address, and **Redirect URLs** must include `https://<the site>/auth/callback` and `https://<the site>/auth/callback/recovery`. The links in both emails go there.

## 5. Try it

1. Sign up with a new address you can read. The email should arrive in Hebrew, from `Switch It`.
2. Open the link **in the same browser** you signed up in. The app uses PKCE, so a link opened in a different browser or device fails with a message that the link is invalid or expired. Both emails say this.
3. Do the same with **שכחתם את הסיסמה?** on the login page.

If an email does not arrive, look in Resend under **Emails** first, then in Supabase under **Logs → Auth**.
