# StyleByCidd website
Current state: design system (Stage 1) and public homepage. No backend yet.

## Files
    README.md
    wrangler.jsonc          Cloudflare settings
    public/
      index.html            homepage
      design.html           all design components (not in the menu)
      404.html              "page not found"
      favicon.ico
      css/styles.css        colours, spacing, components
      css/home.css          homepage layout
      js/config.js          contact details and menu   <- edit
      js/ui.js              header, footer, menu, notifications, dialogs
      js/home.js            sample products            <- edit
      images/               logo and icons

## Run on your phone
1. Extract the whole ZIP. Keep the folders as they are.
2. Open public/index.html in a browser or TrebEdit's preview.
   If it looks unstyled, the preview cannot load neighbouring files.
   Use the online method below.
404.html only displays correctly on a web server.
The Inter font needs internet; otherwise a system font is used.

## Run on a computer (optional)
In the "public" folder run:  python -m http.server 8000
Then open http://localhost:8000

## Put it online
1. On github.com, create a repository and upload README.md, wrangler.jsonc
   and the public folder, keeping the folder structure.
2. Cloudflare dashboard > Workers & Pages > Create > import the repository.
3. Project name "stylebycidd", build command empty,
   deploy command "npx wrangler deploy".
4. Open the workers.dev address Cloudflare shows.

## Edit
- Contact details: public/js/config.js (public information only).
- Sample products: top of public/js/home.js.
- Sample reviews and homepage text: public/index.html.
- Colours: the :root block in public/css/styles.css.

## Not built yet
Other pages, inquiry forms, database, admin dashboard, SEO and app install.
Pages are marked "noindex" so search engines skip them for now.
