# Aqaar 🏡

A cross-platform real estate app built with **React Native (Expo)**. Browse and search listings, save your favorites, view properties on a map, and contact the realtor on WhatsApp. Admins can manage listings directly from the app.

![Expo](https://img.shields.io/badge/Expo-SDK%2056-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.85-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-blue?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

---

## Screenshots

<!-- Add your screenshots here, for example: -->
<!-- | Home | Search | Property | Admin edit | -->
<!-- |------|--------|----------|------------| -->
<!-- | ![Home](docs/home.png) | ![Search](docs/search.png) | ![Property](docs/property.png) | ![Edit](docs/edit.png) | -->

---

## Features

### For everyone

- **Authentication** – Sign up, sign in and sign out with email, powered by Clerk. Sessions are stored securely on the device.
- **Home feed** – A featured carousel plus a recommended list, with pull-to-refresh.
- **Search and filters** – Debounced text search across title, city and description, with filters for property type, bedrooms and price range, plus a live active-filter badge.
- **Property details** – Photo carousel with a full-screen image viewer, description with "Read more", key facts (type, bedrooms, bathrooms, area) and an embedded map.
- **Full-screen map** – Open the property location on a dedicated map screen.
- **Save properties** – Bookmark listings and see them all in the Saved tab.
- **Contact the realtor** – One tap opens WhatsApp with a pre-filled message about the property.
- **Profile** – View your account details and change your profile photo.

### For admins

- **Add properties** – Create a listing with multiple photos (uploaded to Supabase Storage), type, rooms, area, address, coordinates (with "use my current location") and realtor number.
- **Edit in place** – The property screen turns into an editor: change photos, reorder the cover photo, edit text, price, rooms, location and status, then save.
- **Manage status** – Mark a property as sold, feature it on the home screen, or delete it.
- **Role-based access** – Admin tools only appear for admin users, and the database enforces the same rules with Row Level Security.

### Experience

- Custom **floating tab bar** with a sliding highlight, responsive on phones, tablets and landscape, and hidden while the keyboard is open.
- Smooth screen transitions, skeleton loaders and animated cards (React Native Reanimated).
- Tailwind-style design system with consistent colors, spacing and typography (NativeWind).

---

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | [Expo](https://expo.dev) (SDK 56) and [React Native](https://reactnative.dev) 0.85 |
| Language | TypeScript |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing) |
| Styling | [NativeWind](https://www.nativewind.dev/) (Tailwind CSS for React Native) |
| Authentication | [Clerk](https://clerk.com) (`@clerk/clerk-expo`) |
| Backend | [Supabase](https://supabase.com) – Postgres, Storage and Row Level Security |
| State | [Zustand](https://zustand-demo.pmnd.rs/) |
| Animations | React Native Reanimated, Reanimated Carousel |
| Maps | OpenStreetMap embedded through `react-native-webview` |

---

## Project structure

```
.
├── src/
│   ├── app/                  # Expo Router screens
│   │   ├── (auth)/           # sign-in, sign-up
│   │   └── (root)/
│   │       ├── (tabs)/       # Home, Search, Create, Saved, Profile
│   │       └── property/     # [id] (details and admin edit), map
│   ├── components/           # Cards, filters modal, tab bar, buttons, loaders
│   └── types/                # Shared TypeScript types
├── hooks/                    # useSupabase, useSavedProperty, useUserSync
├── lib/                      # Supabase client, helpers
├── store/                    # Zustand stores (filters, user)
└── assets/                   # Images, fonts, icons
```

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- A [Clerk](https://clerk.com) application
- A [Supabase](https://supabase.com) project
- The **Expo Go** app on your phone, or an Android or iOS emulator

### 1. Clone and install

```bash
git clone https://github.com/homam121/Aqaar-Real-State.git
cd Aqaar-Real-State
npm install
```

### 2. Environment variables

Create a `.env` file in the project root:

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=your_supabase_publishable_key
```

> These are public, client-side keys. Never put a Supabase `service_role` key or a Clerk secret key in an `EXPO_PUBLIC_` variable.

### 3. Set up Supabase

1. **Tables**

   | Table | Purpose | Main columns |
   | --- | --- | --- |
   | `properties` | Listings | `id`, `title`, `description`, `price`, `type`, `bedrooms`, `bathrooms`, `area_sqm`, `address`, `city`, `latitude`, `longitude`, `images`, `realtor_number`, `is_featured`, `is_sold`, `created_at` |
   | `users` | App users and roles | `clerk_id`, `is_admin` |
   | `saved_properties` | Favorites | `user_clerk_id`, `property_id` |

2. **Storage** – Create a public bucket named `property-images`.

3. **Clerk integration** – In Supabase, add Clerk as a third-party auth provider so that `auth.jwt()->>'sub'` matches the Clerk user id.

4. **Row Level Security** – Enable RLS on every table:
   - `properties`: anyone can read; only admins can insert, update or delete.
   - `users`: a user can read their own row, and cannot change `is_admin` from the client.
   - `saved_properties`: a user can read, insert and delete only their own rows.
   - `storage.objects` (`property-images`): only admins can upload.

   To make yourself an admin, set `is_admin = true` on your row in the `users` table from the Supabase dashboard.

### 4. Run the app

```bash
npx expo start
```

Then scan the QR code with Expo Go, or press `a` for Android or `i` for iOS.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the Expo development server |
| `npm run android` | Start and open on an Android device or emulator |
| `npm run ios` | Start and open on an iOS device or simulator |
| `npm run lint` | Run ESLint |

---

## Roadmap

- [ ] Notifications
- [ ] Settings screen
- [ ] Contact and support screen
- [ ] Pagination and infinite scroll for large catalogs
- [ ] Switch to a development build for fully native screen transitions

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Author

Built by **Homam** – [@homam121](https://github.com/homam121)