# Dear Future Me

*A personal space to write letters to your future self, schedule their delivery, and reconnect with your thoughts and memories at meaningful moments.*

## The Problem

People often have thoughts, goals, hopes, and experiences that they wish they could revisit in the future. However, it can be difficult to preserve these reflections in a meaningful and organized way or remember to return to them at the right time.

Dear Future Me aims to solve this by providing a personal digital space where users can write letters to their future selves, schedule when they want to receive them, and reconnect with their past thoughts and experiences when the time comes.

## How It Works

Dear Future Me allows users to create an account, write personal letters, save drafts, and schedule letters for future delivery.

Users can view their letters through a personal dashboard that organizes drafts, upcoming letters, and delivered letters. When a scheduled delivery date arrives, an automated backend process checks for letters that are due and sends an email notification to the user's registered email address.

Users can then return to the application to open and read their letters. Letters are stored securely in Supabase, and database functions control when letter contents can be retrieved.

### System Architecture

The following diagram illustrates the application's architecture and how its components work together.

![Dear Future Me System Architecture](docs/system-diagram.drawio.png)

## Technology Stack

| Category | Technology |
|---|---|
| Programming Language | JavaScript |
| Frontend | React |
| Build Tool | Vite |
| Styling | HTML, CSS |
| Icons | Lucide React |
| Backend and Authentication | Supabase |
| Database | Supabase PostgreSQL |
| Server-side Functions | Supabase Edge Functions |
| Scheduled Tasks | Supabase Cron (`pg_cron`) |
| Email Delivery | Resend |
| Secret Management | Supabase Vault |
| Version Control | Git and GitHub |
| Development Environment | IntelliJ IDEA |

## Getting Started

### Prerequisites

- Node.js and npm
- Git
- A modern web browser

### 1. Clone the repository

```bash
git clone https://github.com/mahima-ram/Dear-Future-Me.git
cd Dear-Future-Me
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

**macOS/Linux:**
```bash
cp .env.example .env
```

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
```

The `.env` file should contain:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the Supabase project URL and publishable/anon key provided in `.env.example`. These are the public client credentials used by the frontend. Never add service-role keys, secret API keys, or Resend API keys to the frontend environment file.

The application connects to the configured Supabase backend, which provides authentication, database storage, database security policies, protected functions, and scheduled email processing.

### 4. Run the application

```bash
npm run dev
```

Open the local URL shown in your terminal, usually:

```text
http://localhost:5173
```

### 5. Build the application

To verify that the production build succeeds:

```bash
npm run build
```

## Testing the Application as a TA

First-time users must create their own account.

1. Open the application in your browser.
2. Select **Sign Up** and register using an email address you can access.
3. Check your inbox for the Supabase confirmation email.
4. Open the confirmation link to verify your account.
5. Return to the application and sign in.
6. Write a letter and save it as a draft.
7. Visit **My Letters** to view and manage saved drafts.
8. Schedule a letter for future delivery.
9. Visit the dashboard to view the timeline.
10. Use the timeline filters to view all letters, awaiting delivery, coming up, or delivered.

Each account has access to its own letters. Users do not need to share an account or use the developer's personal login credentials.

### Email Delivery Note

Scheduled emails are processed automatically by a backend task that runs hourly. Email notifications are sent to the email address associated with the user's account.

The current Resend configuration uses its test sender (`onboarding@resend.dev`), which restricts recipient addresses until a custom sending domain is verified. As a result, account registration and letter management can be tested independently, but scheduled email delivery to other users' addresses may be restricted.

When testing email notifications, check your inbox as well as your spam or junk folder.

## Example Usage

### Example Input

A user signs in and writes a letter:

- **Letter:** "Dear Future Me, I hope you are still pursuing your goals and making time for the things that make you happy."
- **Delivery Date:** December 1, 2026
- **Action:** Schedule Letter

### Expected Output

1. The letter is saved securely in the user's Supabase account.
2. The letter appears in the dashboard's upcoming letters section.
3. When the scheduled date arrives, the automated delivery process identifies the letter as due.
4. An email notification is sent to the user's registered email address.
5. The user can return to Dear Future Me and open the letter.

Users can also save letters as drafts, edit existing drafts, and delete drafts they no longer need.

## Roadmap

### Completed Features

- [x] Set up the React application using Vite.
- [x] Implement user authentication with Supabase.
- [x] Build the letter-writing interface.
- [x] Allow users to save, edit, and delete drafts.
- [x] Implement scheduled letter delivery dates.
- [x] Store letters securely using Supabase and database security policies.
- [x] Build the My Letters dashboard.
- [x] Create a dashboard timeline for upcoming and delivered letters.
- [x] Implement automated email notifications using Supabase Edge Functions and Resend.
- [x] Configure scheduled delivery using Supabase Cron.
- [x] Implement the letter-opening experience and early-opening warning.
- [x] Add timeline filters for awaiting delivery, upcoming, and delivered letters

### Future Improvements

- [ ] Add photos and other attachments to letters.
- [ ] Provide optional writing prompts for inspiration.
- [ ] Support recurring letters for birthdays, graduations, and other milestones.
- [ ] Add customizable letter templates and themes.
- [ ] Allow users to organize letters using tags or categories.
- [ ] Expand the letter-opening experience with additional animations and customization.
- [ ] Improve responsive layouts across mobile and tablet devices.

## Demo

**Video Walkthrough:** [Watch the Dear Future Me Demo](https://youtu.be/aMnw_sXTpGI)