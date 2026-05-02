# Personal Fitness Tracker — MVP Plan

A private, mobile-first web app to log food, workouts, and steps in one place, with an at-a-glance dashboard showing calories/macros remaining vs. auto-calculated targets.

## Auth recommendation

You said "not sure" — I recommend **email + password login via Lovable Cloud**. Reasons:

- Your data syncs across phone + laptop
- Safe if you clear your browser
- Adds ~10 seconds of setup, then auto-logs you in

If you'd rather skip login entirely, say so and I'll switch to local-only (IndexedDB) — but you'd lose cloud sync.

## App structure

Bottom tab bar (mobile-first): **Dashboard · Food · Workouts · Steps · Settings**

```text
┌─────────────────────────┐
│  Today  ·  May 2        │
│                         │
│  ┌───────────────────┐  │
│  │ 1,420 / 2,300 cal │  │ ← ring + remaining
│  │ ████████░░░░░     │  │
│  └───────────────────┘  │
│  P 92/160  C 140/250    │ ← color: under/on/over
│  F  48/70   Steps 6.2k  │
│                         │
│  Workouts today: Push   │
│  [+ Food] [+ Workout]   │
└─────────────────────────┘
   🏠   🍽   🏋   👟   ⚙
```

## Features

### 1. Dashboard (Today)

- Big calorie ring + remaining cals
- Macro bars (protein / carbs / fat) colored: red (under-protein / over-cals), amber (close), green (on track)
- Steps progress vs. goal
- Workouts done today (chips)
- Quick-add buttons → Food, Workout, Steps
- "Recovery mode" badge on rest days with adjusted targets

### 2. Food log

- Tabs by meal: **Breakfast · Lunch · Dinner · Snacks**
- Add entry: search food → autofill cals/P/C/F → set serving size → save
- Food sources:
  - Curated seed list (~150 items): common Indian foods (dal, roti, paneer, biryani, etc.), Australian staples, popular Woolworths items
  - **Open Food Facts API** search for barcoded supermarket products
  - Custom foods saved to your personal library for one-tap reuse
- Edit / delete entries; copy yesterday's meal
- Optional notes per meal
- Running daily totals update the dashboard live

### 3. Workout log

- Two entry modes:
  - **Manual**: exercise name, sets × reps × weight, duration, notes
  - **Paste from Hevy** (or similar): paste workout text, parser extracts exercises/sets/reps/weight
- History grouped by date; tap to view/edit
- Auto-tagged as "workout day" vs "rest day" for macro logic

### 4. Steps log

- One-tap input for today's step count
- Edit past days
- Weekly mini-chart

### 5. Settings / Profile

- Height, weight, age, sex, activity level
- Auto-calculates BMR (Mifflin-St Jeor) → TDEE → macro split (default 30P/40C/30F, adjustable)
- Override any target manually
- Separate **training-day** and **rest-day** calorie/macro targets (rest day defaults to TDEE − 10%, training day uses full TDEE + workout adjustment)
- Daily step goal
- Recovery logic: on rest days following heavy training, protein target stays high (≥1.6g/kg) and carbs slightly reduced

### 6. Summary / History

- Weekly + monthly views with:
  - **Calories & macros over time** (line chart, target line overlay)
  - **Bodyweight trend** (log weight in Settings/Profile, plotted over time)
- Day-detail drill-in

## Design

- Clean modern look, generous spacing, large tap targets
- Light + dark mode (auto)
- Color semantics: green = on track, amber = close, red = over/under
- Numeric-keypad inputs for all number fields
- Skeleton loaders, optimistic updates so logging feels instant

## Data model (Lovable Cloud / Postgres)

- `profiles` — height, weight, age, sex, activity, targets, step goal
- `foods` — seed + custom library (name, brand, serving, cals, P, C, F, source)
- `food_log` — date, meal, food_id or inline values, servings, notes
- `workouts` + `workout_sets` — date, exercise, sets/reps/weight/duration
- `steps_log` — date, count
- `bodyweight_log` — date, kg
- All tables RLS-protected to user_id

## Out of scope for v1 (noted as "later")

Barcode scanning, Apple Health / Google Fit, photo food logging, AI meal/workout suggestions.

## What you'll need to do

- Confirm auth choice (or accept email+password default)
- After build: enter your stats in Settings once, then start logging