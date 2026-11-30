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

Before running the project, install:

- [Node.js](https://nodejs.org/) (a version compatible with the project's Vite requirements)
- npm (included with Node.js)
- [Git](https://git-scm.com/)
- A Supabase project with the required database configuration

### 1. Clone the Repository

```bash
git clone https://github.com/mahima-ram/DearFutureMe.git
cd DearFutureMe
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory and add your Supabase project credentials:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Replace the example values with the corresponding credentials from your Supabase project.

**Important:** Never commit your `.env` file or expose secret API keys in frontend code. The Resend API key and Supabase server-side secret key are configured separately as Supabase Edge Function secrets.

### 4. Configure Supabase

The application uses Supabase for user authentication, letter storage, and protected access to letter contents.

To run the complete application, the Supabase project must have the required database table, security policies, database functions, and Edge Functions configured.

The scheduled email-delivery workflow also requires:

- A Resend API key configured as an Edge Function secret.
- The `send-due-letters` Edge Function deployed to Supabase.
- Supabase Cron and the required database extensions configured to run the delivery function periodically.
- The required Supabase Vault secrets configured for scheduled function requests.

### 5. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in the terminal, usually:

```text
http://localhost:5173
```

### 6. Build for Production

To verify that the application can be built for production, run:

```bash
npm run build
```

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
- [x] Configure Git and GitHub version control.
- [x] Implement user authentication with Supabase.
- [x] Build the letter-writing interface.
- [x] Allow users to save, edit, and delete drafts.
- [x] Implement scheduled letter delivery dates.
- [x] Store letters securely using Supabase and database security policies.
- [x] Implement protected access to scheduled letter contents.
- [x] Build the My Letters dashboard.
- [x] Create a dashboard timeline for upcoming and delivered letters.
- [x] Implement automated email notifications using Supabase Edge Functions and Resend.
- [x] Configure scheduled delivery using Supabase Cron.
- [x] Implement the letter-opening experience and early-opening warning.
- [x] Test the production build.

### Future Improvements

- [ ] Add photos and other attachments to letters.
- [ ] Provide optional writing prompts for inspiration.
- [ ] Support recurring letters for birthdays, graduations, and other milestones.
- [ ] Add customizable letter templates and themes.
- [ ] Allow users to organize letters using tags or categories.
- [ ] Expand the letter-opening experience with additional animations and customization.
- [ ] Improve responsive layouts across mobile and tablet devices.

## Demo

**Video Walkthrough:** [Watch the Dear Future Me Demo](<YOUR_PUBLIC_VIDEO_LINK>)