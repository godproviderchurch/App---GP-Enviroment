# God Provider Church Webapp

This project is a React application built with Vite and Supabase.

## Setup Instructions

### 1. Supabase Setup
1.  Create a new project on [Supabase](https://supabase.com/).
2.  Go to the **SQL Editor** in your Supabase dashboard.
3.  Open the `supabase_schema.sql` file located in the root of this project.
4.  Copy the contents and paste them into the SQL Editor, then run the script. This will create all the necessary tables and policies.

### 2. Environment Variables
1.  Rename `.env` to `.env.local` (optional, but recommended for local dev).
2.  Fill in your Supabase credentials in the `.env` file:
    ```env
    VITE_SUPABASE_URL=your_project_url
    VITE_SUPABASE_ANON_KEY=your_anon_key
    ```
    You can find these in Supabase Dashboard -> Project Settings -> API.

### 3. Running Locally
1.  Install dependencies (if not already done):
    ```bash
    npm install
    ```
2.  Start the development server:
    ```bash
    npm run dev
    ```

### 4. Deploying to Hostinger
1.  Run the build command:
    ```bash
    npm run build
    ```
2.  This will create a `dist` folder.
3.  Upload the contents of the `dist` folder to the `public_html` directory of your Hostinger account.
4.  Ensure your Hostinger domain points to this folder.
5.  Since this is a Single Page Application (SPA), you might need to configure a `.htaccess` file in Hostinger to redirect all requests to `index.html` so routing works.

    **Example .htaccess:**
    ```apache
    <IfModule mod_rewrite.c>
      RewriteEngine On
      RewriteBase /
      RewriteRule ^index\.html$ - [L]
      RewriteCond %{REQUEST_FILENAME} !-f
      RewriteCond %{REQUEST_FILENAME} !-d
      RewriteRule . /index.html [L]
    </IfModule>
    ```

## Project Structure
- `src/components`: Reusable UI components.
- `src/pages`: Page components (Login, Dashboard, etc.).
- `src/layouts`: Layout components (Sidebar, etc.).
- `src/contexts`: React Contexts (Auth, etc.).
- `src/lib`: Utility libraries (Supabase client).

## Features Implemented (Skeleton)
- **Authentication**: Login page and protected routes.
- **Dashboard**: Basic dashboard layout.
- **Navigation**: Sidebar with links to modules.
- **Database Schema**: Complete SQL schema for Users, Ministries, Events, Prayer Tower.
