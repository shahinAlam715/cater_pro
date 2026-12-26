# CaterPro — Catering Service Management Platform

## Project Overview

CaterPro is a full-stack catering service management platform designed to simplify catering package booking and event management. Customers can explore catering packages, book services for their events, manage bookings, and make online payments. Catering managers can manage packages and booking requests, while administrators oversee users, packages, and platform activities.

## Live Website

- **Live URL:** https://caterpro-web-taupe.vercel.app

## Admin Credentials

- **Admin Email:** admin@gmail.com
- **Admin Password:** Admin123
> Replace these placeholders with your actual admin credentials before submitting.

## Key Features

- **Authentication:** Secure login and registration with Better Auth and Google authentication.
- **Role-Based Access:** Separate access for customers, catering managers, and administrators.
- **Catering Packages:** Browse available catering packages with detailed information and menu items.
- **Package Search & Filter:** Search, filter, and sort packages for easier discovery.
- **Booking Management:** Customers can book catering packages by specifying event details and guest counts.
- **Dynamic Pricing:** Automatically calculate the total booking price based on the package price per person and number of guests.
- **Customer Dashboard:** Customers can manage their profiles, view bookings, and track booking statuses.
- **Manager Dashboard:** Catering managers can manage packages and handle customer booking requests.
- **Admin Dashboard:** Administrators can manage users, monitor platform activities, and oversee the system.
- **Online Payment:** Secure online payment integration with Stripe.
- **Payment Management:** Customers can make payments only after their booking status is marked as Completed.
- **AI Assistant:** Gemini AI-powered CaterPro Assistant to help users with catering-related queries.
- **Responsive Design:** Responsive user interface for desktop, tablet, and mobile devices.
- **Interactive UI:** Smooth animations and transitions using Framer Motion.

## Technology Stack

- Next.js
- React.js
- TypeScript
- Tailwind CSS
- Node.js
- Express.js
- MongoDB
- Better Auth
- Stripe
- Google Gemini AI
- Framer Motion

## NPM Packages Used

### Frontend

- `next`
- `react`
- `react-dom`
- `typescript`
- `tailwindcss`
- `better-auth`
- `@stripe/react-stripe-js`
- `@stripe/stripe-js`
- `lucide-react`
- `framer-motion`

### Backend

- `express`
- `mongodb`
- `cors`
- `dotenv`
- `jose`
- `stripe`
- `@google/genai`

> Package lists should be verified against the actual `package.json` files before final submission.

## Installation and Setup

1. Clone the repository.

2. Install dependencies:

   ```bash
   npm install
   ```

3. Configure the environment variables in the appropriate `.env` files.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the application in your browser.

## Purpose

CaterPro aims to simplify catering service management by connecting customers with catering providers through an organized online platform. It makes package discovery, event booking, booking management, and online payments easier and more efficient.
