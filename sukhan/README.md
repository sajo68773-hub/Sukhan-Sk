# Sukhan – Where Words Become Feelings

Urdu poetry and community platform (MERN: MongoDB, Express, React, Node).
Users sign up, explore 8 contemporary poets, like and comment. The admin dashboard shows users, visits, likes and comments, manages poets and poetry, and generates downloadable poetry cards.

## Setup (VS Code)

1. Install **Node.js 18+** and **MongoDB** (local Community Server, or a free MongoDB Atlas cluster).
2. Open this folder in VS Code, then open the terminal (Ctrl + `).
3. Install everything: `npm run install:all`
4. Create the config file: copy `server/.env.example` to `server/.env`, then edit it:
   - `MONGO_URI`: leave as is for local MongoDB, or paste your Atlas connection string.
   - `JWT_SECRET`: any long random string.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login. **Change the password.**
5. Start the app: `npm run dev`
6. Open **http://localhost:5173**. The admin dashboard is at **http://localhost:5173/admin**.

On first start the 8 poets, their poetry from `server/data/poetry.txt` and the featured homepage couplet are added automatically, and the admin account is created from `.env`.

**Upgrading an existing database:** when the updated server starts, it detects the old data (data version 1), deletes all old poets with their poetry, likes, comments, poet pictures and poetry-card images, and adds the 8 new poets. User accounts are not touched. This runs only once.

## Emails (verification and password reset)
If `SMTP_*` is empty, emails are printed in the terminal where the server runs, so you can copy the link while testing. For real emails, fill the SMTP settings (Gmail app password, Brevo, etc.). Set `REQUIRE_VERIFICATION=true` to block login until email is verified.

## Poets and poetry (Admin dashboard)
- **Poets tab:** add a poet, edit English/Urdu name, biography and homepage order, upload or change the picture (PNG/JPG/WebP, up to 3 MB). Pictures are stored in `server/uploads` and always shown cropped to the same 4:5 portrait frame; a replaced picture's old file is deleted. Use photos you have permission to use (for example, ask the poet or their official page).
- **Urdu names:** Umair Najmi, Ali Zaryoun, Tehzeeb Hafi and Hamza Hasam (as spelled on Rekhta) are filled in. Abdullah Zareem, Elma Hashmi, Arsalan Abbas and Huma Nashi Babra are left empty because their spellings could not be verified; fill them in Poets > Edit.
- **Poetry tab:** poets without enough poetry have *empty slots*. Empty slots are hidden from visitors. Click **Fill** to type a couplet, **Edit** to change the text or move it to another poet, **Delete** to remove it. **Add poetry** fills the poet's next empty slot automatically. Filter by poet or by empty/published.
- **Featured couplet tab:** change the homepage couplet, add an optional attribution, or hide it.
- **Pre-filled poetry:** the collection lives in `server/data/poetry.txt` (one section per poet, numbered couplets/poems). On server start it is imported automatically under the correct poets (the section heading decides the poet). It is safe: it never deletes existing poetry, likes, comments or poet pictures; it skips text a poet already has; and it only replaces that poet's empty placeholder slots.
- **Adding more poetry later:** add a numbered entry at the end of that poet's section in `poetry.txt` (blank line = stanza break) and restart the server. Only the new entries are added. (If you delete a poem in the admin dashboard and later edit `poetry.txt`, the import adds it back, so delete it from `poetry.txt` too.) You can still add or edit poetry one by one in Admin > Poetry.
- Add only text you have permission to publish, and keep the poet's name beside it.

## Deploying (for your LinkedIn post)
`npm run build`, then `npm start` serves the website and API from one server (port 5000). Set `CLIENT_URL` to your public URL. Typical setup: Render or Railway for the app, MongoDB Atlas for the database. Uploaded images are stored in `server/uploads`; many hosts delete that folder on redeploy, so use a persistent disk or move uploads to cloud storage such as Cloudinary.

## Folders
- `server/`: Express API (`routes/`, `models.js`, `seed.js`)
- `client/`: React app (`src/pages`, `src/components`)

## Security notes
Passwords are hashed with bcrypt, admin routes need an admin token, inputs are validated, and auth endpoints are rate limited. Users must accept a notice that the admin can see their profile and activity. Anonymous visits store only the page path.
