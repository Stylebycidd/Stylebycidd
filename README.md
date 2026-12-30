# StyleByCidd: setup on an Android phone

## 1. Database
1. dash.cloudflare.com > Storage & databases > D1 > Create database (a new, empty one), name it `stylebycidd`.
2. Open its Console. Paste everything from `schema.sql` and run it. (If it refuses, run it one line at a time.)
3. Copy the Database ID. In `wrangler.toml`, replace `PASTE-YOUR-DATABASE-ID-HERE` with it.

## 2. GitHub
Upload the files to your repo, keeping the folders (`public/`, `public/assets/`). `wrangler.toml` must be at the top level.
If your phone's uploader drops folders, type the path as the file name on GitHub (for example `public/app.js`).
If the repo already holds an older version, remove the old files first.

## 3. Cloudflare
Workers & Pages > Create > Import a repository > choose the repo.
The Worker name must be `stylebycidd` (or change `name` in wrangler.toml to match).
Leave the build command empty. Deploy command: `npx wrangler deploy`.

## 4. Secret
Worker > Settings > Variables and secrets > Add > type Secret, name `SETUP_KEY`, value: a long phrase only you know. Deploy.

## 5. First admin
Open `https://your-address/admin`, enter the setup key, choose a username and a password of 10+ characters.
This form works only once. To install the admin app: Chrome menu > Add to Home screen.

## Images
Without R2, images are shrunk on your phone and stored in D1. This needs no payment card and suits a small shop.
To use R2: enable it, create a bucket `stylebycidd-images`, remove the `#` from the last three lines of `wrangler.toml`, and upload that file again.
Images already uploaded keep working.

## Google sign-in (optional)
Google Cloud Console > Credentials > OAuth client ID (Web application). Add your site address under Authorised JavaScript origins.
In the Worker, add a variable `GOOGLE_CLIENT_ID` with that ID. The button appears on the Account page. Leave it out to skip.

## Forgot the admin password
In the D1 console run `DELETE FROM admins;` then visit /admin and use your setup key again.

## Bindings
`DB` (D1, required), `ASSETS` (set by wrangler.toml), `IMAGES` (R2, optional), `SETUP_KEY` (secret), `GOOGLE_CLIENT_ID` (optional).
