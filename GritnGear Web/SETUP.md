# NutriFit Pro — Setup Guide

## Project Structure
```
nutrifit/
├── index.html          ← Main app (all sections in one page)
├── styles.css          ← Full dark-theme stylesheet
├── app.js              ← All JS: scanner, BMI, plans, tracker, payments
└── supabase_schema.sql ← Copy-paste into Supabase SQL Editor
```

---

## 🔧 Step 1: Supabase Setup (Backend)

1. Go to https://supabase.com → Create a new project
2. Go to **SQL Editor** → paste the entire content of `supabase_schema.sql` → Run
3. Go to **Project Settings → API**:
   - Copy **Project URL** → replace `https://YOUR_PROJECT.supabase.co` in `app.js`
   - Copy **anon/public key** → replace `YOUR_SUPABASE_ANON_KEY` in `app.js`

**Tables created:**
- `profiles` — user info
- `bmi_records` — BMI calculation history
- `fitness_logs` — all workouts + meals + water logs
- `weight_history` — daily weight entries
- `food_scans` — food scanning history
- `payments` — Razorpay transaction records
- `subscriptions` — user plan management

---

## 🍎 Step 2: Food Scanner API

### Option A: USDA FoodData Central (Free — recommended for text search)
1. Get a free API key at: https://api.nal.usda.gov/fdc/v1
2. Replace `DEMO_KEY` with your key in `CONFIG.USDA_API_KEY` in `app.js`
   - DEMO_KEY has rate limits; your own key is unlimited

### Option B: Claude AI (for image scanning + text)
1. Get an API key from https://console.anthropic.com
2. Replace `YOUR_CLAUDE_API_KEY` in `app.js`
3. **IMPORTANT for production:** Never expose API keys in frontend.
   Instead, create a simple backend proxy:
   ```
   POST /api/analyze-food → forwards to Claude API with your key
   ```
   A free option: Supabase Edge Functions

---

## 💳 Step 3: Razorpay Payment Setup

1. Create a Razorpay account at https://razorpay.com
2. Go to **Settings → API Keys** → Generate Test Key
3. Replace `rzp_test_YOUR_KEY_HERE` with your key in `app.js`
4. For production:
   - Use `rzp_live_...` key
   - Create orders server-side (Supabase Edge Function):
     ```javascript
     // POST /api/create-order
     const order = await razorpay.orders.create({
       amount: amountPaise,
       currency: 'INR',
       receipt: `order_${Date.now()}`,
     });
     return { order_id: order.id };
     ```
   - Pass `order_id` to the Razorpay checkout options

---

## 🚀 Step 4: Deploy

### Easiest: Netlify (free)
1. Go to https://netlify.com → New Site → Drag & drop the `nutrifit/` folder
2. Done! Your site is live.

### Also works with:
- Vercel: `vercel --prod` from the folder
- GitHub Pages: push to repo → enable Pages
- Firebase Hosting: `firebase deploy`

---

## 🔒 Production Security Checklist

- [ ] Move Claude API calls to a backend proxy (Supabase Edge Function)
- [ ] Verify Razorpay payments server-side using webhook signature
- [ ] Enable Supabase Auth email confirmation
- [ ] Add CORS restrictions in Supabase
- [ ] Set up Supabase Row Level Security (already in the schema)
- [ ] Add rate limiting to your food scanner endpoint
- [ ] Store sensitive keys in environment variables, not in code

---

## 🌐 Supabase Edge Function for Razorpay Order Creation

Create `supabase/functions/create-order/index.ts`:
```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

serve(async (req) => {
  const { amount, plan } = await req.json()

  const auth = btoa(`${Deno.env.get('RAZORPAY_KEY_ID')}:${Deno.env.get('RAZORPAY_KEY_SECRET')}`)

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount, currency: 'INR', receipt: `order_${Date.now()}` }),
  })

  const order = await res.json()
  return new Response(JSON.stringify(order), {
    headers: { 'Content-Type': 'application/json' },
  })
})
```

Deploy with: `supabase functions deploy create-order`

---

## Features Summary

| Feature | Status | Notes |
|---------|--------|-------|
| Food Scanner (text) | ✅ | USDA API + Claude AI fallback |
| Food Scanner (image) | ✅ | Claude Vision API |
| BMI Calculator | ✅ | Mifflin-St Jeor formula |
| Personalized Diet Plan | ✅ | 7-day rotating, goal-based |
| Personalized Workout | ✅ | 7-day split, goal-based |
| Recipe Tutorials | ✅ | Step-by-step instructions |
| Fitness Tracker | ✅ | Meals, workouts, water, weight |
| Progress Charts | ✅ | Weight trend chart |
| Streak System | ✅ | Local storage |
| Authentication | ✅ | Supabase Auth |
| Data Persistence | ✅ | Supabase + localStorage |
| Payments | ✅ | Razorpay INR |
| Responsive Design | ✅ | Mobile-first |
