# Angelica C. Edralin Dental Clinic Web System

## Run with XAMPP and MySQL

1. Make the `orthodent_system` folder available under Apache's document root. The usual location is `C:\xampp\htdocs\orthodent_system`. If you keep editing this workspace folder, configure an Apache alias/document root to serve it.
2. In XAMPP Control Panel, start **Apache** and **MySQL**.
3. Open `http://localhost/phpmyadmin`, choose **Import**, select `schema.sql`, and import it. This creates `orthodent_db` and the patient, staff, admin, appointment, closure, chat, and activity tables.
4. Check `db_config.php`. XAMPP's default MySQL user is `root` with a blank password. If yours has a password, update `$password` there.
5. Open the app through Apache, for example `http://localhost/orthodent_system/index.html`. Do not use Live Server for the XAMPP version: it cannot execute the PHP API.

The page shows a **Connected to XAMPP MySQL** badge when the database is available. If MySQL is unreachable, it shows an error badge. Patient, staff, admin, appointment, clinic closure, chat, and account activity data is synced to MySQL. Email delivery remains in EmailJS and is not stored by this database bridge. The active browser session and theme preference remain in browser storage.

On the first visit to an empty database, existing same-origin browser data is copied into MySQL. Browser data on a different origin, such as a Live Server port, is isolated by the browser and is not automatically visible to XAMPP.

## Demo credentials and limits

The local administrator demo credentials are:

- Username: `owner`
- Password: `owner1234`

This is a local prototype for fictional records. Authentication and the database API are not ready for public deployment or real patient information. Passwords follow the current demo's client-side behavior; do not use real patient data.

## Main database files

- `schema.sql` creates the MySQL database and entity tables.
- `db_config.php` configures the PDO connection.
- `api.php` loads and saves application records.
- `db-sync.js` synchronizes the existing front end with MySQL.
