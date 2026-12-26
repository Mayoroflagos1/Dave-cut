# David's Cut website

<!-- OSM -->
Home barber website for David (Ayobo, Lagos). Plain HTML, CSS and JavaScript with a Supabase backend. No build step.

- `index.html` the public website (booking, prices, styles, hours)
- `admin/admin.js` David's admin page code. It opens inside the site at `/#admin` (bookings, prices, styles, settings, days off, password)
- `supabase/schema.sql` the database, security rules and starting data
- `config.js` your Supabase URL and anon key
- `js/`, `css/`, `images/` the site code, styles and style photos

## 1. Set up Supabase
1. Create a free project at https://supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it.
3. Go to **Authentication > Users > Add user** and create David's login (email and password).
4. In the SQL Editor run this, with David's email, to make him an admin:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'DAVID_EMAIL_HERE';
   ```
5. In **Authentication > Sign In / Providers**, turn **off** "Allow new users to sign up".
6. David logs in at `/#admin` (there is a small Admin link in the footer) and changes his password straight away in the **Password** tab. Never store the password in these files.

## 2. Connect the website
Open `config.js` and replace the two values with the ones from **Project Settings > API**:
- Project URL
- `anon` / publishable key (safe to publish)

**Never** put the `service_role` key anywhere in this project. It bypasses all security.

## 3. Put it on GitHub
```bash
git init
git add .
git commit -m "David's Cut website"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/davids-cut.git
git push -u origin main
```
(Or create the repo on github.com and upload the files with "Add file > Upload files".)

## 4. Publish the website
Any static host works. Easiest options:
- **Netlify:** Add new site > Import from Git, pick the repo, leave build settings empty.
- **Vercel / Cloudflare Pages:** import the repo, no build command, output folder `/`.
- **GitHub Pages:** repo Settings > Pages > deploy from `main` branch, `/ (root)`.

The admin page is on the same site at `/#admin` (for example `https://davidscut.ng/#admin`).
Buy a domain such as `davidscut.ng` and connect it in the host's domain settings.

## 5. Test before going live
1. Open the site, book a time, and check it appears in **Admin > Bookings**.
2. Confirm that time now shows as taken on the booking form.
3. In Admin, change a price, then reload the public site.
4. In Admin > Days off, block a day and check it can't be booked.
5. Log in as a non-admin account (or none) and check the admin shows nothing.

## What is and isn't included
- If `config.js` is not filled in, the site still works with built-in prices and the WhatsApp booking flow.
- Bookings are saved to Supabase and the client can also send them to David on WhatsApp.
- Not built yet: online payment for transport (Paystack or Flutterwave), SMS or WhatsApp reminders.
- The style photos are example photos. Upload David's own in Admin > Styles.

## Security notes
- Clients can create bookings but cannot read any. Only admins can read bookings.
- Client text is shown in the admin as plain text, never as HTML.
- The anon key is meant to be public. The database rules (Row Level Security) are what protect the data.
