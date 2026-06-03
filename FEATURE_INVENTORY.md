# FitTrack - Complete Feature Inventory

**Generated:** June 2, 2026  
**App Version:** 0.0.0  
**Status:** In Development

---

## ALREADY BUILT & DEPLOYED

### Core Authentication
- Email/password authentication via Supabase Auth
- User registration and login flows
- Protected routes with RequireAuth component
- Session management

### Profile Management
- User profile setup (name, age, sex, height, weight)
- Activity level and fitness goals configuration
- Macro targets (protein, carbs, fat, calories)
- Rest day vs training day targets
- Step goals and eating window configuration
- NVIDIA API key storage (encrypted)

### Food & Nutrition Tracking
- **Meal logging** with timestamps (breakfast, lunch, dinner, snacks, manual)
- **Meal timestamps** - logged_at stored on every food entry, shows time next to each item
- **Macro tracking** - protein, carbs, fat, calories per meal
- **Food database** - custom foods and integration with external food APIs
- **Meal presets** - save recurring meals
- **Food estimation** - AI-powered food recognition via NVIDIA NIM (estimate-food edge function)
- **Search functionality** - find foods by name

### Nutrition Analysis
- **Intermittent fasting window** - auto-calculates from last meal previous night to first meal today
- **Eating window warnings** - amber flag if meal outside set window
- **Protein distribution analysis** - flags gaps over 5 hours between protein meals
- **Meal distribution patterns** - flags if dinner exceeds 45% of daily calories
- **Post-workout protein timing** - flags if no protein within 2 hours of workout
- **Macro targets vs consumed** - visual displays and accuracy tracking
- Daily calorie/macro summaries

### Workout Tracking
- **Workout logging** - exercise name, sets, reps, weight
- **Muscle group tagging** - 13+ predefined muscle groups
- **Custom exercise tags** - users can create custom muscle group mappings
- **Workout history** - view past workouts by date
- **Duration and notes** - log workout duration and add notes
- **Workout totals** - calculate total volume per session

### Steps & Activity
- Daily step logging
- Step goals vs actual
- Activity streak tracking
- Step history

### Bodyweight & Progress
- Bodyweight logging
- Historical weight tracking
- Progress visualization

### Dashboard
- Daily summary cards
- Macro ring visualization (calorie, protein, carbs, fat)
- Step counter
- Current date display
- Quick navigation to all features
- Recovery score display (calculated from logged data)

### Reports & Analytics
- **History page** - NOW WITH EXTENDED RANGES:
  - 7 days, 30 days, 3 months, 6 months, all time tabs
  - Daily calories vs target line chart (recharts)
  - Average protein per day across range
  - Training consistency percentage
  - Personal bests section:
    - Highest single day protein ever
    - Highest single workout volume ever
    - Best calorie accuracy day
    - Longest training streak
  - Monthly averages (30+ day views):
    - Average daily calories vs target
    - Average daily protein vs target
    - Days per week training average
    - Most trained muscle group
  - Scrollable daily summaries table
- **Weekly Report page** - shows:
  - Weekly stats and totals
  - Training metrics
  - Nutrition consistency
  - Week navigation
- **Report page** - comprehensive data views

### UI Components & Design
- Modern shadcn/ui component library
- Responsive design for mobile and desktop
- Dark/light theme support
- Toast notifications
- Dialog/modal interactions
- Form validation with React Hook Form
- Tailwind CSS styling

### Database Tables (Supabase)
- `profiles` - user account settings
- `food_log` - daily food entries with timestamps
- `foods` - food database with macros
- `workouts` - workout sessions
- `workout_sets` - individual sets data
- `steps_log` - daily step counts
- `bodyweight_log` - weight tracking
- `user_exercise_tags` - custom muscle group mappings
- `meal_presets` - saved meal combinations
- `recipes` - seeded with 30+ recipes (Indian & Australian vegetarian)
- `user_foods` - personal food library
- `daily_checkin` - self-reported recovery data (NEW)

### Edge Functions
- `estimate-food` - NVIDIA NIM API integration for AI food recognition

### Security
- Row Level Security (RLS) enabled on all tables
- Authentication-based data access policies
- User data isolation

---

## NEWLY IMPLEMENTED (Sessions 1-3)

### Session 1 - Recovery Score (Prompt 1) - PARTIAL
**Status:** Foundation built, UI component pending

#### Database
- ✅ Created `daily_checkin` table with RLS policies
  - Fields: sleep_hours, sleep_quality, soreness_level, energy_level, stress_level, hydration
  - User-specific checkins per date

#### Backend Logic
- ✅ Enhanced `useRecoveryScore` hook to calculate combined score
  - Calculates self-reported score from checkin data
  - Combines with calculated score (from logged data)
  - Returns separate scores and combined average

#### Self-Reported Score Calculation
- Sleep 7+ hours + quality 4+: +2
- Sleep under 6 hours: -2
- Sleep quality 1-2: -1
- Soreness 4-5: -2
- Soreness 1-2: +1
- Energy 4-5: +1
- Energy 1-2: -1
- Stress 4-5: -2
- Hydration yes: +0.5
- Score range: 1-10

#### Calculated Score Factors
- Hit over 90% protein target yesterday: +2
- Hit 85-110% calorie target yesterday: +2
- Under-fueled (< 1,800 cal in 2 days): -2
- Trained same muscle group back-to-back: -3
- 3+ consecutive training days: -2
- Over 12,000 steps yesterday: +1
- No workout in last 3 days: -1

#### Hooks Created
- ✅ `useDailyCheckin` - save/fetch daily checkin data
- ✅ `useRecoveryScore` - calculate combined recovery score

**STILL NEEDED:**
- Recovery card UI component on Dashboard
- Daily check-in form (collapsible card with 5 sliders + toggle)
- Color-coded ring display (1-4 red, 5-7 amber, 8-10 green)
- Separation display (calculated vs self-reported scores)

### Session 2 - Extended History (Prompt 3) - COMPLETE ✅
**Status:** Fully implemented

#### Features Added
- ✅ Date range tabs: 7d, 30d, 90d, 180d, all time
- ✅ Daily calories vs target line chart (recharts)
- ✅ Average protein per day calculation
- ✅ Training consistency percentage
- ✅ Personal bests section:
  - Highest single day protein
  - Highest workout volume
  - Best calorie accuracy day
  - Longest training streak
- ✅ Monthly averages (for 30+ day ranges):
  - Average daily calories vs target
  - Average daily protein vs target
  - Days per week training
  - Most trained muscle group
- ✅ Scrollable daily summaries table

#### Hooks Created
- ✅ `useExtendedHistory` - comprehensive date range queries and calculations

#### UI Components
- ✅ Updated History.tsx with new tabs and visualizations
- ✅ Stats cards for quick reference (avg protein, consistency, training days)
- ✅ Recharts integration for calories chart
- ✅ Personal bests cards grid
- ✅ Monthly averages expandable section
- ✅ Enhanced data table with all metrics

### Session 3 - Training Load Tracker (Prompt 2) - COMPLETE ✅ (Updated)
**Status:** Fully implemented with exact specifications

#### Core Specifications Implemented
- ✅ **RPE Intensity Factors (EXACT):**
  - RPE 10 = 1.3x multiplier
  - RPE 9 = 1.2x multiplier
  - RPE 8 = 1.1x multiplier
  - RPE 7 = 1.0x multiplier
  - RPE 6 or below = 0.9x multiplier

- ✅ **Volume Formula (EXACT):**
  - setVolume = sets × reps × weight × intensityFactor
  - Acute load = 7-day weighted volume per muscle group
  - Chronic load = 28-day average weekly volume
  - Ratio = Acute ÷ Chronic

- ✅ **Status Zones (EXACT):**
  - Blue (0.0-0.8): Undertrained
  - Green (0.8-1.3): Recovered/Optimal
  - Amber (1.3-1.5): Moderate/Monitor
  - Red (1.5+): Overreach risk

#### Muscle Contribution Mapping (EXACT PERCENTAGES)
**Chest Press Variations:**
- Bench Press: Chest 50%, Front Delts 30%, Triceps 20%
- Incline Bench: Chest 40%, Front Delts 40%, Triceps 20%
- Decline Bench: Chest 60%, Front Delts 20%, Triceps 20%

**Shoulder Press:**
- Overhead Press: Front Delts 50%, Triceps 30%, Upper Chest 20%

**Back & Pull:**
- Pull Up/Lat Pulldown: Back 60%, Biceps 30%, Rear Delts 10%
- Bent Over Row/Seated Row: Back 60%, Biceps 25%, Rear Delts 15%
- Face Pull: Rear Delts 70%, Back 30%

**Deadlift Variations:**
- Deadlift: Back 40%, Legs 40%, Core 20%
- Romanian Deadlift: Hamstrings 60%, Glutes 30%, Back 10%

**Squat Variations:**
- Squat: Quads 50%, Glutes 30%, Core 20%
- Leg Press: Quads 60%, Glutes 30%, Hamstrings 10%

**Arms & Isolation:**
- Dips: Chest 50%, Triceps 40%, Front Delts 10%
- Push Up: Chest 50%, Triceps 30%, Front Delts 20%
- Bicep Curl: Biceps 80%, Forearms 20%
- Tricep Pushdown: Triceps 90%, Forearms 10%

**Shoulder Raises:**
- Lateral Raise: Side Delts 90%, Traps 10%

**Core:**
- Plank/Core: Core 100%

**Unrecognized Exercises:**
- Use muscle group tag if provided (100% to that group)
- Otherwise default to: Back 50%, Chest 30%, Legs 20%

#### AI Insight Templates (EXACT FORMAT)
**Blue (Undertrained):**
```
[Muscle] undertrained. Add one session this week if not intentional deload.
```

**Amber (Moderate):**
```
[Muscle] load increased [X]% this week vs 4-week baseline. Reduce volume 20-30% or substitute lighter accessory work.
```

**Red (Overreaching):**
```
[Muscle] overreach risk. Rest 5-7 days before training this group again.
```

#### Database & Features
- ✅ RPE column on workout_sets (1-10, optional)
- ✅ 60+ exercises mapped with exact percentages
- ✅ Fuzzy matching for exercise name variations
- ✅ Muscle group tag fallback support
- ✅ TrainingLoadMap component with color coding
- ✅ Training Load page at /training-load
- ✅ Dashboard quick link with status icon
- ✅ Overall training load status summary

---

## NOT YET IMPLEMENTED

### Prompt 2 - Training Load Tracker
**Status:** COMPLETE ✅ (Implemented in Session 3)

#### Features Added
- ✅ RPE (Rate of Perceived Exertion) input to workout_sets table (1-10 scale)
- ✅ Exercise-to-muscle group mapping with weighted distribution:
  - 40+ exercises mapped to 16 muscle groups
  - Weighted distribution for exercises affecting multiple groups (e.g., bench press: 60% chest, 20% front delt, 20% triceps)
- ✅ RPE intensity weighting:
  - RPE 10 = 1.3x multiplier
  - RPE 9 = 1.2x multiplier
  - RPE 8 = 1.1x multiplier
  - RPE 7+ = 1.0x multiplier
  - RPE 6 or below = 0.9x multiplier
- ✅ Volume calculations:
  - Set Volume = sets × reps × weight × RPE intensity factor
  - 7-day acute load per muscle group
  - 28-day chronic load per muscle group
  - Acute:chronic ratio calculation

#### UI Components
- ✅ TrainingLoadMap component showing:
  - Color-coded muscle group cards
  - Blue (0.0-0.8): Undertrained
  - Green (0.8-1.3): Recovered
  - Amber (1.3-1.5): Moderate/increasing load
  - Red (1.5+): Overreaching risk
  - Volume in kg and weekly average
- ✅ AI insights below colored cards:
  - Undertrained: "Add one session this week"
  - Amber: "[Muscle] load increased X%. Reduce volume 20-30%"
  - Red: "Overreach risk. Rest 5-7 days before training"
- ✅ Acute:chronic ratio legend and explanation
- ✅ Overall training load status summary

#### Pages
- ✅ New /training-load page with full analysis
- ✅ Training Load link added to Dashboard (3x2 grid with Weekly Report & History)

#### Database
- ✅ Added `rpe` column to `workout_sets` table
  - Optional integer field (1-10)
  - CHECK constraint to enforce valid range
  - Retroactively compatible (existing sets have NULL rpe)

### Prompt 3 - Extended History
**Status:** COMPLETE ✅ (Implemented in Session 2)

### Prompt 4 - Weekly Report with AI
**Status:** PENDING
- "Generate Weekly Summary" button
- AI-powered summary via NVIDIA NIM
- Week summary (3 sentences)
- Patterns section (2 bullets)
- Next week recommendations (3 bullets)
- 24-hour response cache
- Display on weekly report page

### Prompt 5 - NVIDIA NIM Daily Coaching
**Status:** PENDING
- "Get Coaching" button on Dashboard
- AI-powered daily report with 4 sections:
  - RECOVERY (1-10 score + reason)
  - TODAY (nutrition & training assessment)
  - TOMORROW (3 actionable recommendations)
  - RECIPE (1 specific meal suggestion)
- 30-minute response cache
- Settings integration for API key management

### Prompt 6 - Global Date Selection
**Status:** PENDING
- Global date context across all pages
- Persistent date selection (doesn't reset when switching tabs)
- DateContext provider wrapping entire app

### Prompt 7 - Preset Meals Fix
**Status:** PENDING
- Make presets available in all meal sections
- Add reference label showing original section
- Remove section-based restrictions

### Prompt 8 - Custom Foods
**Status:** PENDING
- Green tick for previously logged foods
- Custom food personal library with save functionality
- Delete functionality with confirmation
- Most-used foods appear first
- times_used counter increment system

### Prompt 9 - Training Calendar
**Status:** PENDING
- Monthly calendar view in Workout tab
- Color-coded days (high/low volume)
- Session count per week
- Bottom sheet with workout details on tap
- Monthly stats below calendar
- Month navigation (limited to current)

### Prompt 10 - Manual Time Editing
**Status:** PENDING
- Tap timestamp to edit food log times
- Time picker UI
- Retroactive meal logging support

### Prompt 11 - Recipe Suggester
**Status:** PENDING
- 30+ recipes seeded (DONE - in DB)
- Smart filter engine based on:
  - Remaining macro gaps
  - Category caps (soy, eggs, dairy, nuts, legumes)
  - Macro targets
- Recipe detail view with ingredients and methods
- Log directly to food diary
- Scaling by servings
- User-created recipes

### Prompt 12 - Hevy Auto-Sync
**Status:** PENDING
- Hevy API integration
- Settings section for API key management
- Auto-sync on app open
- Import confirmation UI
- Sync status display
- Notification badge for new workouts

---

## TECHNOLOGY STACK

### Frontend
- **Framework:** React 18.3.1
- **Build Tool:** Vite 5.4.19
- **Language:** TypeScript 5.8.3
- **UI Components:** shadcn/ui (Radix UI)
- **Styling:** Tailwind CSS 3.4.17
- **Forms:** React Hook Form 7.61.1 + Zod validation
- **Charts:** Recharts 2.15.4
- **State Management:** TanStack React Query 5.83.0
- **Routing:** React Router 6.30.1
- **Icons:** Lucide React 0.462.0
- **Themes:** next-themes 0.3.0

### Backend
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth (email/password)
- **Edge Functions:** Supabase Edge Functions (Deno)
- **Real-time:** Supabase Realtime (if needed)

### External APIs
- **Food Recognition:** NVIDIA NIM API (meta/llama-3.1-70b-instruct)
- **Workouts:** Hevy API (pending implementation)

### Testing & Quality
- **Testing:** Vitest 3.2.4
- **Linting:** ESLint 9.32.0
- **Testing Library:** @testing-library/react 16.0.0

---

## DATABASE SCHEMA SUMMARY

### Core Tables
| Table | Rows | Purpose | RLS |
|-------|------|---------|-----|
| profiles | 1 | User settings & targets | ✅ |
| food_log | - | Daily meal entries with timestamps | ✅ |
| foods | - | Food database | ✅ |
| workouts | - | Training sessions | ✅ |
| workout_sets | - | Individual sets data | ✅ |
| steps_log | - | Daily step counts | ✅ |
| bodyweight_log | - | Weight tracking | ✅ |
| user_exercise_tags | - | Custom muscle mappings | ✅ |
| meal_presets | - | Saved meal combinations | ✅ |
| recipes | 30 | Seeded recipe collection | ✅ |
| user_foods | - | Personal food library | ✅ |
| daily_checkin | - | Self-reported recovery data | ✅ |

---

## FEATURES BREAKDOWN BY PAGE

### Dashboard
- User greeting with current date
- Recovery score card (calculated + self-reported)
- Daily macro ring (calories, protein, carbs, fat)
- Step counter with goal
- Quick action buttons to other pages
- Last 7 days activity preview

### Food Page
- Add meal for current/selected date
- View logged meals
- Meal timestamps display
- Search/add foods
- Edit/delete logged meals
- Meal presets quick-add
- Macro totals for day

### Workouts Page
- Log new workout
- View workout history
- Exercise logging with sets/reps/weight
- Muscle group visualization
- Training calendar (monthly view) - PENDING
- Workout totals

### Steps Page
- Daily step input
- Historical step tracking
- Step goal vs actual
- Activity level display

### History Page
- Date range selector - PENDING
- 7-day calorie vs target chart
- Average protein calculation
- Training consistency %
- Daily summaries list
- Personal bests section - PENDING
- Monthly averages - PENDING

### Weekly Report Page
- Week picker navigation
- 5 recharts visualizations
- Weekly stats cards
- AI weekly summary - PENDING

### Report Page
- Comprehensive data views
- Historical reports

### Settings Page
- Profile information edit
- Macro target configuration
- Activity level & goal settings
- NVIDIA API key input (encrypted)
- Hevy API key input - PENDING
- Sync status display - PENDING

### Recipes Page
- Browse available recipes
- Recipe search/filter
- Recipe detail view
- Smart suggestions based on macros - PENDING
- Log recipe to food diary
- Create custom recipes - PENDING

---

## KNOWN ISSUES & GAPS

1. **Recovery Score UI** - Logic built but no dashboard card/checkin form yet
2. **Date persistence** - Resets when switching tabs (needs DateContext)
3. **Training Load** - No acute:chronic ratio calculations yet
4. **History** - Only 7-day view, needs extended date ranges
5. **Weekly Report** - Missing AI summary generation
6. **Hevy Integration** - Not yet implemented
7. **Manual time editing** - Food log timestamps can't be edited yet

---

## DEPLOYMENT STATUS

- ✅ Build passes
- ✅ Database migrations applied
- ✅ Auth working
- ✅ Core features functional
- ⏳ Advanced features in progress
- ⏳ AI integrations partially configured

---

## NEXT STEPS (PRIORITY ORDER)

1. **Complete Recovery Score UI** - Add dashboard card & checkin form
2. **Implement Training Load Tracker** - Volume calculations & display
3. **Add Extended History** - Date range selector & monthly analytics
4. **Implement Weekly Report** - AI summary & more charts
5. **Global Date Selection** - Fix date persistence across tabs
6. **Custom Foods** - Green tick system & personal library
7. **Training Calendar** - Visual monthly view
8. **Recipe Suggester** - Smart filtering & recommendations
9. **Hevy Integration** - Workout auto-sync
10. **Manual Time Editing** - Edit timestamps on food logs

---

## NOTES

- All user data is isolated via RLS policies
- The app is designed for fitness tracking with advanced analytics
- AI features use NVIDIA NIM API (Llama 3.1 model)
- Database is fully normalized and optimized
- TypeScript provides type safety across the stack
- Component library (shadcn/ui) ensures consistency
