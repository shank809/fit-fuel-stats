# FitTrack Build Plan - Automated Task Breakdown

## How to Use This
1. Each session, copy the prompt from the current day's section
2. Paste it into your conversation with me
3. I'll build that feature from scratch using available tokens
4. Commit happens automatically at end
5. Move to next prompt the following session

---

## BUILD SCHEDULE (Priority Order)

### SESSION 2: Complete Recovery Score UI (HIGH PRIORITY)
**Estimated Time:** 30-40 min | **Tokens Required:** 15,000-20,000

Copy and paste this prompt into the next Claude session:

```
Complete the Recovery Score implementation by building the UI components:

1. Create a collapsible "How are you feeling?" card on the Dashboard that appears each morning
2. Add 5 sliders for: Sleep hours (0-12), Sleep quality (1-5), Soreness (1-5), Energy (1-5), Stress (1-5)
3. Add a Yes/No toggle for Hydration
4. Add a Submit button that saves to daily_checkin table
5. Show the combined recovery score as a colored ring below:
   - 1-4: Red (Recover)
   - 5-7: Amber (Moderate)
   - 8-10: Green (Ready)
6. Display one plain English sentence explaining the top factor
7. Show separately which part came from logged data vs self-reported
8. Make the card collapsible (start collapsed unless no checkin for today)

Files to modify:
- src/components/AICoaching.tsx (or create new RecoveryCheckin.tsx)
- src/pages/Dashboard.tsx (integrate the component)
- src/components/CalorieRing.tsx (repurpose for recovery score display)
```

---

### SESSION 3: Training Load Tracker (HIGH PRIORITY)
**Estimated Time:** 45-60 min | **Tokens Required:** 20,000-25,000

```
Build the Training Load Tracker with muscle overlap logic and RPE weighting:

1. Add optional RPE (1-10) input to workout_sets table via migration
2. Create useTrainingLoad hook that:
   - Maps exercises to muscle groups with weighted distribution
   - Calculates setVolume = sets × reps × weight × intensityFactor
   - RPE 10=1.3x, RPE 9=1.2x, RPE 8=1.1x, RPE 7=1.0x, RPE 6 or below=0.9x
   - Calculates 7-day acute load per muscle group
   - Calculates 28-day chronic load per muscle group
   - Returns acute:chronic ratio

3. Create TrainingLoadMap component showing each muscle group card with:
   - Volume (kg)
   - Acute:chronic ratio
   - Color: blue (under 0.8), green (0.8-1.3), amber (1.3-1.5), red (1.5+)

4. Create TrainingLoad page at /training-load with:
   - All muscle group cards with ratios
   - AI insights below amber/red cards
   - Insight templates:
     * Amber: "[Muscle] load increased X% this week. Reduce volume 20-30%."
     * Red: "[Muscle] overreach risk. Rest 5-7 days before training again."
     * Blue: "[Muscle] undertrained. Add one session this week."

5. Link from Dashboard to Training Load page

Use muscle mapping from Prompt 2 PDF.
```

---

### SESSION 4: Extended History (HIGH PRIORITY)
**Estimated Time:** 40-50 min | **Tokens Required:** 18,000-22,000

```
Extend the History page with advanced date range filtering:

1. Add date range selector with tabs: 7 days (current), 30 days, 3 months, 6 months, All time

2. For each range, query and display:
   - Daily calories vs target (line chart using recharts)
   - Average protein per day across range
   - Training consistency % (days trained / total days)
   - Scrollable list of daily summaries (date, calories, protein, steps, volume)

3. Add PERSONAL BESTS SECTION showing:
   - Highest single day protein ever
   - Highest single workout volume ever
   - Longest training streak ever
   - Best calorie accuracy day (closest to target)

4. For 30+ day views, add MONTHLY AVERAGES:
   - Average daily calories vs target
   - Average daily protein vs target
   - Days per week training average
   - Most trained muscle group

5. Modify src/pages/History.tsx with all new functionality
6. Create useExtendedHistory hook for queries
```

---

### SESSION 5: Weekly Report with AI (MEDIUM PRIORITY)
**Estimated Time:** 50-60 min | **Tokens Required:** 22,000-28,000

```
Add AI-powered weekly summary to Weekly Report page:

1. Add "Generate Weekly Summary" button on WeeklyReport page

2. When clicked:
   - Collect all week data (foods, workouts, steps, macros)
   - Send to NVIDIA NIM API: https://integrate.api.nvidia.com/v1/chat/completions
   - Model: meta/llama-3.1-70b-instruct
   - System prompt: "You are a fitness coach reviewing a client week. Give:
     WEEK SUMMARY (3 sentences): what went well and what did not based on actual numbers.
     PATTERNS (2 bullets): biggest nutrition or training pattern to address.
     NEXT WEEK (3 bullets): specific measurable targets based on this week gaps."

3. Display response below charts in 3 separate cards for: SUMMARY, PATTERNS, NEXT WEEK

4. Cache response for 24 hours (use timestamp in localStorage)

5. Show loading state while generating

6. Handle errors gracefully with retry button

Add to WeeklyReport page or create new component.
```

---

### SESSION 6: NVIDIA NIM Daily Coaching (MEDIUM PRIORITY)
**Estimated Time:** 45-55 min | **Tokens Required:** 20,000-25,000

```
Add AI-powered daily coaching to Dashboard:

1. Add "Get Coaching" button on Dashboard

2. When clicked:
   - Collect today's full data:
     * All food items (names, macros, meal timestamps)
     * Workout exercises (muscle groups, volume)
     * Steps count and recovery score
     * Macro targets vs consumed
     * Fasting window duration

3. Send to NVIDIA NIM API with system prompt:
   "You are a precision fitness and nutrition coach. Respond in exactly four sections:
   RECOVERY (2 sentences): score readiness 1-10 and explain main reason why.
   TODAY (2-3 sentences): assess nutrition and training so far with specific numbers.
   TOMORROW (3 bullets): specific actionable recommendations referencing actual numbers.
   RECIPE (1 suggestion): one specific meal closing biggest macro gap, fits remaining calories, avoids foods already logged today. State meal name, key ingredients, exact macros."

4. Display each section as separate card on Dashboard

5. Cache response for 30 minutes (use timestamp + localStorage)

6. If no NVIDIA key set in Settings, show prompt to add one

Add coaching cards to Dashboard page.
```

---

### SESSION 7: Global Date Selection (LOW PRIORITY - UX FIX)
**Estimated Time:** 25-35 min | **Tokens Required:** 12,000-15,000

```
Fix date persistence across all tabs using global context:

1. Create DateContext in src/contexts/DateContext.tsx:
   - Store selectedDate state
   - Provide setSelectedDate function
   - Wrap entire app in provider (App.tsx)

2. Modify all pages to use DateContext instead of local state:
   - Dashboard
   - Food
   - Workouts
   - Steps
   - History
   - Report
   - WeeklyReport

3. When user selects a date on any page:
   - Update global context
   - All tabs immediately reflect that date
   - Date persists until explicitly changed

4. Test: Select date on Dashboard, switch to Food tab - date should stay same

Create DateContext and update all page components.
```

---

### SESSION 8: Preset Meals Fix (LOW PRIORITY - UX FIX)
**Estimated Time:** 20-30 min | **Tokens Required:** 10,000-13,000

```
Fix preset meals to be available across all meal sections:

1. Modify meal_presets table query logic:
   - Remove section-based filtering in Food page
   - Show all presets regardless of where created
   - Add source_meal field to show original section (tag only, not restriction)

2. Update useMealPresets hook to:
   - Query all presets for user (no meal type filter)
   - Return with source_meal tag

3. In Food page preset selection:
   - Show all presets in dropdown
   - Display tag showing "from breakfast", "from lunch", etc.
   - User chooses which meal section to log it to at time of logging

4. Test: Create preset in breakfast, use it in lunch section

Modify Food.tsx and useMealPresets hook.
```

---

### SESSION 9: Custom Foods System (MEDIUM PRIORITY)
**Estimated Time:** 40-50 min | **Tokens Required:** 18,000-22,000

```
Build green tick system for custom & previously logged foods:

1. Modify food search to show:
   - Previously logged foods with green checkmark
   - Custom foods (user_foods table) with green checkmark
   - General database foods without checkmark
   - Sort: custom + previously used at TOP, then general DB

2. When user manually enters a food:
   - Auto-save to user_foods table
   - Increment times_used counter
   - Show green tick going forward

3. Add delete button on any green-ticked food:
   - Show confirmation dialog
   - Delete from user_foods table
   - Remove from search results

4. Most-used foods appear first in search (sort by times_used DESC)

5. Custom foods available in all meal sections after saving

Update Food.tsx search logic, create useCustomFoods hook, modify user_foods queries.
```

---

### SESSION 10: Training Calendar (MEDIUM PRIORITY)
**Estimated Time:** 50-60 min | **Tokens Required:** 22,000-27,000

```
Add visual monthly training calendar to Workouts page:

1. Add toggle at top: "Log" (existing) and "Calendar" (new)

2. Calendar view shows:
   - Full month grid starting Monday
   - Days with workouts: filled purple circle
   - Color intensity: brighter purple = high volume (top 25%), lighter = low volume
   - Today: subtle outline even if no workout
   - Week row right side shows: "3 sessions" for that week

3. Tapping highlighted day opens bottom sheet showing:
   - Muscle groups trained that day
   - Exercises logged
   - Total volume in kg
   - Total sets completed

4. Monthly stats below calendar:
   - Workout days this month vs total days
   - Current streak and longest streak this month
   - Most trained muscle group
   - Total volume lifted this month

5. Navigation: left/right arrows between months
   - Forward navigation limited to current month only

6. Read all data from existing workouts + workout_sets tables (no new tables needed)

Create TrainingCalendar component, add to Workouts page.
```

---

### SESSION 11: Manual Time Editing (LOW PRIORITY)
**Estimated Time:** 20-30 min | **Tokens Required:** 10,000-13,000

```
Add manual time editing to food log entries:

1. In food log display, make timestamp clickable

2. When tapped:
   - Open time picker dialog
   - Allow editing hours and minutes
   - Show current time pre-filled

3. On save:
   - Update logged_at timestamp in food_log table
   - Refresh food list
   - Show success toast

4. Test: Log a meal, tap timestamp, change time, verify update

Modify Food.tsx display logic, add time picker dialog.
```

---

### SESSION 12: Recipe Suggester (HIGH PRIORITY)
**Estimated Time:** 60-75 min | **Tokens Required:** 25,000-30,000

```
Build smart recipe recommendation engine:

1. Create Recipe Suggester page at /recipes with new interface:
   - Show "Smart Suggestions" section at top
   - Show "Browse All Recipes" section below

2. Smart Filter Engine calculates:
   - Remaining macro gaps (protein needed, carbs needed, calories left)
   - Exclude recipes with foods at daily caps:
     * Soy: 250g cap | Eggs: 3 whole cap | Dairy: 400g cap
     * Nuts: 30g cap | Legumes: 300g cap
   - Exclude recipes pushing any macro already at target further over
   - Sort by how well they close biggest macro gap
   - Show top 3 with: name, prep time, macros, one-line reason

3. Recipe Detail View:
   - Full ingredients with quantities
   - Step-by-step method
   - Button to log directly to food diary
   - Choose meal slot (breakfast/lunch/dinner/snack)
   - When logged, all individual ingredients added to food_log

4. Scaling: allow servings adjustment, macros recalculate automatically

5. User Recipes: allow saving custom recipes by selecting ingredients from food DB

6. Recipes already seeded in DB with 30+ Indian & Australian vegetarian meals

Create RecipeSuggester page, add smart filtering logic, integrate with food logging.
```

---

### SESSION 13: Hevy API Integration (ADVANCED)
**Estimated Time:** 70-90 min | **Tokens Required:** 30,000-35,000

```
Add Hevy workout auto-sync integration:

1. Add Hevy section in Settings page:
   - Input field for Hevy API key
   - Store encrypted in profiles table nvidia_api_key field (or create new field)
   - Show sync status: "Last synced: X mins ago" and "10 workouts imported"

2. When API key saved:
   - Fetch workouts from Hevy API for current day + past 7 days
   - Parse exercises, sets, reps, weight from Hevy data

3. Create Import UI:
   - Show confirmation card for each workout
   - Display: workout name, exercises, total volume
   - User taps "Import" to add to FitTrack

4. Smart Logic:
   - Never overwrite existing manually logged workout without confirmation
   - Map Hevy exercise names to muscle groups using existing keyword matching
   - Handle duplicate detection

5. Background Sync:
   - Check for new Hevy workouts every time app opens
   - Show notification badge if new workouts available

6. Test: Connect Hevy key, import a workout

Create Hevy integration in Settings, build import UI component.
```

---

## TOKEN BUDGET GUIDE

| Feature | Tokens | Difficulty |
|---------|--------|-----------|
| Recovery Score UI | 15-20k | Medium |
| Training Load | 20-25k | Hard |
| Extended History | 18-22k | Medium |
| Weekly AI Report | 22-28k | Hard |
| Daily Coaching | 20-25k | Hard |
| Global Date Context | 12-15k | Easy |
| Preset Meals Fix | 10-13k | Easy |
| Custom Foods | 18-22k | Medium |
| Training Calendar | 22-27k | Hard |
| Manual Time Edit | 10-13k | Easy |
| Recipe Suggester | 25-30k | Hard |
| Hevy Integration | 30-35k | Very Hard |

**Total: ~240,000 tokens for all 12 prompts**

---

## SESSION WORKFLOW

Each session:
1. Copy the prompt from above for your current day
2. Paste in conversation
3. I build it, test it, ensure build passes
4. Create/update FEATURE_INVENTORY.md
5. Build completes successfully
6. Move to next day/session

---

## NOTES

- Each session is independent - I read prompts fresh each time
- Builds are tested and verified before completion
- Database migrations applied automatically
- All code follows existing patterns in the codebase
- RLS security maintained on all new features
- Responsive design for mobile + desktop
- Type-safe TypeScript throughout
