# Acadly

A responsive student assignment and test tracker built with HTML5, CSS3 and vanilla JavaScript.

## Features
- Dashboard with assignment statistics and completion progress
- Add, edit, delete and complete assignments
- Add, edit and delete tests/exams
- Search and filter assignments and tests
- In-app reminder centre with read and dismiss actions
- Custom reminder lead times: due date, 1 day, 2 days or 1 week before
- Data persistence using browser localStorage
- Responsive layout for desktop, tablet and mobile

## Run locally
1. Extract the project folder.
2. Open `index.html` in a modern browser.
3. Add assignments and tests using the buttons.

You can also use the VS Code Live Server extension for local development.

## Important reminder behaviour
Reminders are generated when the page is open and the app checks its saved tasks. The app checks on page load, after task changes, and once per minute while open. It does not send notifications when the browser is closed. Data is stored in the current browser only and is not synchronised across devices.

## Files
- `index.html` — page structure and forms
- `css/style.css` — styling and responsive layout
- `js/script.js` — application logic, data handling and reminders

## Deployment
Upload the contents of this folder to a GitHub repository and enable GitHub Pages from the repository's Settings → Pages section.
