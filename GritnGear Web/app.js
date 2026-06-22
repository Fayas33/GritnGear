/* =========================================================
   NUTRIFIT PRO — APP.JS
   Supabase + Razorpay + AI-powered food analysis
   =========================================================
   ⚙️  CONFIGURATION — Replace with your own keys
   ========================================================= */

console.log('app.js loaded');

const CONFIG = {
  // ── Supabase ─────────────────────────────────────────
  SUPABASE_URL: 'https://flmazhxfziuyqtyvrcin.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZsbWF6aHhmeml1eXF0eXZyY2luIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE5NTU3MjQsImV4cCI6MjA5NzUzMTcyNH0.qa3hb9I-7M0A0jhNkMRymx801JHV6jrJcpkcpRbArBg',

  // ── Razorpay ─────────────────────────────────────────
  RAZORPAY_KEY_ID: 'rzp_test_SdnJBANZyG2aom',

  // ── Anthropic (Claude) — for food analysis ─────────
  // NOTE: In production, proxy through your backend to keep keys secret.
  // For demo/dev only — replace with your backend endpoint.
  CLAUDE_API_URL: '',
  // ── Optional: USDA FoodData Central (free) ───────────
  USDA_API_KEY: '', // replace with free key from api.nal.usda.gov
};

/* =========================================================
   SUPABASE CLIENT
   ========================================================= */
let supabaseClient = null;

function initSupabase() {
  if (typeof window.supabase !== 'undefined') {
    supabaseClient = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
    console.log('✅ Supabase initialised');
  } else {
    console.warn('⚠️ Supabase SDK not loaded. Running in offline/demo mode.');
  }
}


/* =========================================================
   STATE
   ========================================================= */
let appState = {
  user: null,
  bmiData: null,
  goal: 'lose',
  todayLog: JSON.parse(localStorage.getItem('nf_today_log') || '[]'),
  workoutLog: JSON.parse(localStorage.getItem('nf_workout_log') || '[]'),
  mealLog: JSON.parse(localStorage.getItem('nf_meal_log') || '[]'),
  weightLog: JSON.parse(localStorage.getItem('nf_weight_log') || '[]'),
  streak: parseInt(localStorage.getItem('nf_streak') || '0'),
  lastLogDate: localStorage.getItem('nf_last_log_date') || '',
};

function saveState() {
  localStorage.setItem('nf_today_log', JSON.stringify(appState.todayLog));
  localStorage.setItem('nf_workout_log', JSON.stringify(appState.workoutLog));
  localStorage.setItem('nf_meal_log', JSON.stringify(appState.mealLog));
  localStorage.setItem('nf_weight_log', JSON.stringify(appState.weightLog));
  localStorage.setItem('nf_streak', appState.streak.toString());
  localStorage.setItem('nf_last_log_date', appState.lastLogDate);
}

/* =========================================================
   NAV
   ========================================================= */
window.addEventListener('scroll', () => {
  document.getElementById('nav').classList.toggle('scrolled', window.scrollY > 40);
});


document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('mobile-open');
});

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', () => {
    document.getElementById('navLinks').classList.remove('mobile-open');
  });
});

window.scrollToSection = function(target) {
  document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('loginBtn').addEventListener('click', () => openModal('authModal'));
document.getElementById('signupBtn').addEventListener('click', () => openModal('authModal'));

/* =========================================================
   MODALS
   ========================================================= */
function openModal(id) {
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});

/* =========================================================
   TOAST
   ========================================================= */
let toastTimeout;
function showToast(msg, type = 'default') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.classList.remove('show'), 3200);
}

/* =========================================================
   AUTH — SUPABASE
   ========================================================= */
function switchAuthTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
  document.getElementById('authMessage').textContent = '';
}

async function loginUser() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const msg = document.getElementById('authMessage');

  if (!email || !password) { setAuthMsg('Please fill in all fields.', 'error'); return; }

  if (!supabaseClient) {
    // Demo mode
    appState.user = { email, id: 'demo-user' };
    setAuthMsg('Logged in (demo mode)!', 'success');
    setTimeout(() => closeModal('authModal'), 1200);
    updateNavForUser();
    return;
  }

  setAuthMsg('Logging in…', '');

try {
  const { data, error } =
    await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

  if (error) {
    setAuthMsg(error.message, 'error');
    return;
  }

  appState.user = data.user;

  await logUserLogin(data.user.id);

} catch (err) {
  console.error(err);
  setAuthMsg('Login failed.', 'error');
  return;
}
  
  // Log the login event
  
  setAuthMsg('Welcome back!', 'success');
  setTimeout(() => closeModal('authModal'), 1000);
  updateNavForUser();
}

async function registerUser() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;

  if (!name || !email || !password) { setAuthMsg('Please fill in all fields.', 'error'); return; }
  if (password.length < 8) { setAuthMsg('Password must be at least 8 characters.', 'error'); return; }

  if (!supabaseClient) {
    appState.user = { email, id: 'demo-user', name };
    setAuthMsg('Account created (demo mode)!', 'success');
    setTimeout(() => closeModal('authModal'), 1200);
    updateNavForUser();
    return;
  }

  setAuthMsg('Creating account…', '');
  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) { setAuthMsg(error.message, 'error'); return; }
    appState.user = data.user;
  } catch (err) {
    console.error(err);
    setAuthMsg('Cannot reach Supabase. Check your Project URL, network, or DNS.', 'error');
    return;
  }
  setAuthMsg('Account created! Check your email to confirm.', 'success');
  setTimeout(() => closeModal('authModal'), 2000);
  updateNavForUser();
}

function setAuthMsg(msg, cls) {
  const el = document.getElementById('authMessage');
  el.textContent = msg;
  el.className = `auth-message ${cls}`;
}

function updateNavForUser() {
  if (appState.user) {
    document.getElementById('loginBtn').style.display = 'none';
    document.getElementById('signupBtn').style.display = 'none';
    document.getElementById('logoutBtn').style.display = 'inline-block';
  } else {
    document.getElementById('loginBtn').style.display = 'inline-block';
    document.getElementById('signupBtn').style.display = 'inline-block';
    document.getElementById('logoutBtn').style.display = 'none';
  }
}

async function logUserLogin(userId) {
  if (!supabaseClient) return; // Skip in demo mode
  try {
    await supabaseClient.from('login_logs').insert({
      user_id: userId,
      user_agent: navigator.userAgent
    });
  } catch (error) {
    console.warn('Failed to log login:', error);
  }
}
async function logoutUser() {
  if (supabaseClient) {
    await supabaseClient.auth.signOut();
  }

  appState.user = null;

  document.getElementById('loginBtn').style.display = 'inline-block';
  document.getElementById('signupBtn').style.display = 'inline-block';
  document.getElementById('logoutBtn').style.display = 'none';
}

/* =========================================================
   FOOD SCANNER
   ========================================================= */
const dropZone = document.getElementById('scannerDrop');
const uploadZone = document.getElementById('uploadZone');
const imageInput = document.getElementById('imageInput');

// Drag & drop
uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) {
    analyzeImageFile(file);
  }
});

imageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) analyzeImageFile(file);
});

async function analyzeImageFile(file) {
  showToast('Analysing image…', 'default');
  // Convert to base64 for Claude Vision
  const reader = new FileReader();
  reader.onload = async (e) => {
    const base64 = e.target.result.split(',')[1];
    const prompt = `You are a nutrition expert. Analyse this food image and identify the food. Respond ONLY with a JSON object (no markdown, no extra text) with this exact structure:
{
  "name": "Food Name",
  "serving": "estimated serving size",
  "calories": 000,
  "protein": 0,
  "carbs": 0,
  "fat": 0,
  "fiber": 0,
  "sugar": 0,
  "sodium": 0,
  "vitamins": ["Vitamin C", "Iron"],
  "health_score": 7,
  "notes": "brief health note"
}`;

    try {
      const result = await callClaudeVision(base64, prompt);
      renderFoodResult(result);
    } catch (err) {
      console.error(err);
      const filenameQuery = getFoodQueryFromFilename(file.name);
      renderFoodResult(getDemoFoodData(filenameQuery || 'mixed food from image'));
    }
  };
  reader.readAsDataURL(file);
}

function getFoodQueryFromFilename(filename) {
  const normalized = (filename || '').toLowerCase();
  return Object.keys(FOOD_DEMO_MAP).find(k => k !== 'default' && normalized.includes(k)) || '';
}

async function analyzeFood() {
  const query = document.getElementById('foodTextInput').value.trim();
  if (!query) { showToast('Please enter a food name.', 'error'); return; }

  const btn = document.getElementById('analyzeBtn');
  btn.innerHTML = '<span class="loading-spinner"></span>';
  btn.disabled = true;

  try {
    const demoData = getDemoFoodData(query);
    let data = await fetchUSDAData(query);
    if (data && !isFoodResultRelevant(data, query)) data = null;
    if (!data) data = await fetchClaudeNutrition(query);
    if (data && !isFoodResultRelevant(data, query)) data = null;
    if (!data) data = demoData;
    renderFoodResult(data);
  } catch (err) {
    console.warn('Food analysis failed, using local demo fallback:', err);
    renderFoodResult(getDemoFoodData(query));
  } finally {
    btn.innerHTML = '<span>Analyze</span> <span class="btn-arrow">→</span>';
    btn.disabled = false;
  }
}

async function fetchUSDAData(query) {
  try {
    const url = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}&api_key=${CONFIG.USDA_API_KEY}&pageSize=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = await res.json();
    const food = json.foods?.[0];
    if (!food) return null;

    const getNutrient = (id) => food.foodNutrients?.find(n => n.nutrientId === id)?.value || 0;
    return {
      name: food.description,
      serving: food.servingSize ? `${food.servingSize}${food.servingSizeUnit || 'g'}` : '100g',
      calories: Math.round(getNutrient(1008)),
      protein: Math.round(getNutrient(1003) * 10) / 10,
      carbs: Math.round(getNutrient(1005) * 10) / 10,
      fat: Math.round(getNutrient(1004) * 10) / 10,
      fiber: Math.round(getNutrient(1079) * 10) / 10,
      sugar: Math.round(getNutrient(2000) * 10) / 10,
      sodium: Math.round(getNutrient(1093)),
      vitamins: [],
      health_score: 7,
      notes: `Per ${food.servingSize ? food.servingSize + food.servingSizeUnit : '100g'} serving. Source: USDA FoodData Central.`,
    };
  } catch { return null; }
}

async function fetchClaudeNutrition(query) {
  try {
    const prompt = `You are a nutrition expert. Provide nutritional information for: "${query}".
Respond ONLY with a JSON object (no markdown) with this structure:
{
  "name": "Food Name",
  "serving": "serving size",
  "calories": 000,
  "protein": 0.0,
  "carbs": 0.0,
  "fat": 0.0,
  "fiber": 0.0,
  "sugar": 0.0,
  "sodium": 0,
  "vitamins": ["Vitamin A"],
  "health_score": 7,
  "notes": "brief note"
}`;

    const res = await fetch(CONFIG.CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CONFIG.CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const json = await res.json();
    const text = json.content?.[0]?.text || '';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch { return null; }
}

async function callClaudeVision(base64, prompt) {
  const res = await fetch(CONFIG.CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CONFIG.CLAUDE_API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 600,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
          { type: 'text', text: prompt },
        ],
      }],
    }),
  });
  const json = await res.json();
  const text = json.content?.[0]?.text || '';
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

const FOOD_DEMO_MAP = {
  default: { name: 'Mixed Food', serving: '100g', calories: 180, protein: 8, carbs: 22, fat: 6, fiber: 3, sugar: 4, sodium: 120, vitamins: ['Vitamin C', 'Iron', 'B12'], health_score: 7, notes: 'Demo data — connect APIs for real results.' },
  chicken: { name: 'Grilled Chicken Breast', serving: '200g', calories: 330, protein: 62, carbs: 0, fat: 7, fiber: 0, sugar: 0, sodium: 148, vitamins: ['B3', 'B6', 'Selenium'], health_score: 9, notes: 'Excellent lean protein source.' },
  rice: { name: 'White Rice (cooked)', serving: '150g', calories: 195, protein: 4, carbs: 43, fat: 0.4, fiber: 0.6, sugar: 0, sodium: 2, vitamins: ['B1', 'B3', 'Folate'], health_score: 6, notes: 'Good energy source. Choose brown rice for more fiber.' },
  salad: { name: 'Mixed Green Salad', serving: '200g', calories: 40, protein: 3, carbs: 7, fat: 0.5, fiber: 4, sugar: 3, sodium: 60, vitamins: ['Vitamin K', 'Vitamin A', 'C', 'Folate'], health_score: 10, notes: 'Excellent micronutrient density. Very low calorie.' },
  banana: { name: 'Banana', serving: '120g', calories: 105, protein: 1.3, carbs: 27, fat: 0.3, fiber: 3.1, sugar: 14, sodium: 1, vitamins: ['Potassium', 'Vitamin B6', 'Vitamin C'], health_score: 8, notes: 'Great on-the-go snack with natural sugars.' },
  apple: { name: 'Apple', serving: '150g', calories: 95, protein: 0.5, carbs: 25, fat: 0.3, fiber: 4.4, sugar: 19, sodium: 1, vitamins: ['Vitamin C', 'Fiber'], health_score: 8, notes: 'High fiber and micronutrient snack.' },
  pizza: { name: 'Margherita Pizza', serving: '150g', calories: 320, protein: 12, carbs: 36, fat: 14, fiber: 2.5, sugar: 4, sodium: 780, vitamins: ['Vitamin A', 'Calcium'], health_score: 5, notes: 'Tasty but higher in calories and sodium.' },
  burger: { name: 'Beef Burger', serving: '200g', calories: 540, protein: 28, carbs: 38, fat: 28, fiber: 2, sugar: 6, sodium: 950, vitamins: ['Iron', 'B12'], health_score: 5, notes: 'Good protein but high in fat and sodium.' },
  oats: { name: 'Oatmeal', serving: '200g', calories: 150, protein: 5, carbs: 27, fat: 3, fiber: 4, sugar: 1, sodium: 2, vitamins: ['B1', 'Iron'], health_score: 9, notes: 'High in fiber and slow-release carbs.' },
  egg: { name: 'Boiled Egg', serving: '50g', calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, fiber: 0, sugar: 0.6, sodium: 62, vitamins: ['B2', 'B12', 'D'], health_score: 9, notes: 'High-quality protein and healthy fats.' },
};

function getDemoFoodData(query) {
  const normalized = (query || '').toLowerCase();
  const key = Object.keys(FOOD_DEMO_MAP).find(k => normalized.includes(k)) || 'default';
  const base = FOOD_DEMO_MAP[key];
  return { ...base, name: key === 'default' ? (query || base.name) : base.name };
}

function isFoodResultRelevant(data, query) {
  if (!data || !data.name) return false;
  const normalized = query.toLowerCase();
  const result = data.name.toLowerCase();
  const keyword = Object.keys(FOOD_DEMO_MAP).find(k => k !== 'default' && normalized.includes(k));
  return !keyword || result.includes(keyword);
}

function renderFoodResult(data) {
  document.getElementById('scannerResults').style.display = 'block';
  document.getElementById('resultFoodName').textContent = data.name;
  document.getElementById('resultServing').textContent = `Per ${data.serving} serving`;
  document.getElementById('calVal').textContent = data.calories + ' kcal';
  document.getElementById('proVal').textContent = data.protein + 'g';
  document.getElementById('carbVal').textContent = data.carbs + 'g';
  document.getElementById('fatVal').textContent = data.fat + 'g';

  const chips = [
    `Fiber: ${data.fiber}g`, `Sugar: ${data.sugar}g`, `Sodium: ${data.sodium}mg`,
    `Health Score: ${data.health_score}/10`,
    ...(data.vitamins || []),
  ];
  document.getElementById('nutrientsDetail').innerHTML = chips.map(c => `<div class="nutrient-chip">${c}</div>`).join('');

  // Store for logging
  window._lastScannedFood = data;
  document.getElementById('scannerDrop').style.display = 'none';
  scrollToSection('#scanner');
  showToast(`✅ Analysis complete: ${data.name}`, 'success');
}

function scanAnother() {
  document.getElementById('scannerResults').style.display = 'none';
  document.getElementById('scannerDrop').style.display = 'flex';
  document.getElementById('foodTextInput').value = '';
  document.getElementById('imageInput').value = '';
}

function logFoodToTracker() {
  const data = window._lastScannedFood;
  if (!data) return;
  const entry = {
    id: Date.now(), type: 'meal', title: data.name,
    sub: `${data.calories} kcal · ${data.protein}g protein`,
    calories: data.calories, protein: data.protein,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  appState.todayLog.unshift(entry);
  appState.mealLog.unshift(entry);
  saveState();
  updateTodayLog();
  updateRings();
  showToast('Logged to tracker!', 'success');
}

/* =========================================================
   BMI CALCULATOR
   ========================================================= */
document.querySelectorAll('.goal-pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.goal-pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    appState.goal = btn.dataset.goal;
  });
});

function calculateBMI() {
  console.log('calculateBMI called');
  const height = parseFloat(document.getElementById('heightInput').value);
  const weight = parseFloat(document.getElementById('weightInput').value);
  const age = parseInt(document.getElementById('ageInput').value);
  const sex = document.getElementById('sexInput').value;
  const activity = parseFloat(document.getElementById('activityInput').value);

  if (!height || !weight || !age) { showToast('Please fill in all fields.', 'error'); return; }

  const heightM = height / 100;
  const bmi = weight / (heightM * heightM);

  // BMR (Mifflin-St Jeor)
  let bmr = sex === 'male'
    ? 10 * weight + 6.25 * height - 5 * age + 5
    : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * activity;
  const targetCalMap = { lose: tdee - 500, maintain: tdee, gain: tdee + 300 };
  const targetCal = Math.round(targetCalMap[appState.goal]);

  const idealMin = Math.round(18.5 * heightM * heightM);
  const idealMax = Math.round(24.9 * heightM * heightM);

  let category, color;
  if (bmi < 18.5) { category = 'Underweight'; color = '#57b4ff'; }
  else if (bmi < 25) { category = 'Normal Weight'; color = '#b8ff4e'; }
  else if (bmi < 30) { category = 'Overweight'; color = '#ffaa57'; }
  else { category = 'Obese'; color = '#ff5757'; }

  appState.bmiData = { bmi, category, bmr, tdee, targetCal, idealMin, idealMax, weight, height, age, sex, activity, goal: appState.goal };

  document.getElementById('bmiScore').textContent = bmi.toFixed(1);
  document.getElementById('bmiCategory').textContent = category;
  document.getElementById('bmrVal').textContent = Math.round(bmr) + ' kcal/day';
  document.getElementById('tdeeVal').textContent = Math.round(tdee) + ' kcal/day';
  document.getElementById('targetCalVal').textContent = targetCal + ' kcal/day';
  document.getElementById('idealWeightVal').textContent = `${idealMin}–${idealMax} kg`;

  document.getElementById('bmiResults').style.display = 'block';
  drawBMIGauge(bmi, color);
  generateDietPlan(appState.bmiData);
  generateWorkoutPlan(appState.bmiData);
  generateRecipes(appState.bmiData);

  // Update tracker targets
  document.getElementById('calTarget2').textContent = targetCal;
  document.getElementById('proTarget').textContent = Math.round(weight * (appState.goal === 'gain' ? 2.2 : 1.8));
  updateRings();

  showToast('Plans generated! Scroll down to explore.', 'success');
  saveBMIToSupabase(appState.bmiData);
}

async function saveBMIToSupabase(data) {
  if (!supabaseClient || !appState.user) return;
  await supabaseClient.from('bmi_records').insert({
    user_id: appState.user.id,
    bmi: data.bmi,
    weight: data.weight,
    height: data.height,
    category: data.category,
    goal: data.goal,
    created_at: new Date().toISOString(),
  });
}

function drawBMIGauge(bmi, color) {
  const canvas = document.getElementById('bmiGauge');
  const ctx = canvas.getContext('2d');
  const cx = 120, cy = 120, r = 90;
  ctx.clearRect(0, 0, 240, 140);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0, false);
  ctx.lineWidth = 18; ctx.strokeStyle = '#1c1c28';
  ctx.lineCap = 'round'; ctx.stroke();

  // Segments
  const segments = [
    { end: 18.5, color: '#57b4ff' }, { end: 25, color: '#b8ff4e' },
    { end: 30, color: '#ffaa57' }, { end: 40, color: '#ff5757' },
  ];
  let prev = 10;
  segments.forEach(s => {
    const sa = Math.PI + ((prev - 10) / 30) * Math.PI;
    const ea = Math.PI + ((Math.min(s.end, 40) - 10) / 30) * Math.PI;
    ctx.beginPath(); ctx.arc(cx, cy, r, sa, ea, false);
    ctx.lineWidth = 18; ctx.strokeStyle = s.color + '55'; ctx.lineCap = 'butt'; ctx.stroke();
    prev = s.end;
  });

  // Active portion up to BMI value
  const capped = Math.min(Math.max(bmi, 10), 40);
  const endAngle = Math.PI + ((capped - 10) / 30) * Math.PI;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, endAngle, false);
  ctx.lineWidth = 18; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.stroke();

  // Needle dot
  const needleAngle = endAngle;
  const nx = cx + (r) * Math.cos(needleAngle);
  const ny = cy + (r) * Math.sin(needleAngle);
  ctx.beginPath(); ctx.arc(nx, ny, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0a0f'; ctx.fill();
  ctx.beginPath(); ctx.arc(nx, ny, 4, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}

/* =========================================================
   DIET PLAN GENERATOR
   ========================================================= */
const DIET_DB = {
  lose: {
    breakfast: [
      { name: 'Greek Yogurt + Berries', cal: 180, pro: 15, carb: 22, fat: 3, emoji: '🫐' },
      { name: 'Oatmeal + Almond Milk', cal: 220, pro: 8, carb: 38, fat: 5, emoji: '🥣' },
      { name: 'Scrambled Eggs (2) + Spinach', cal: 200, pro: 16, carb: 4, fat: 12, emoji: '🍳' },
    ],
    lunch: [
      { name: 'Grilled Chicken Salad', cal: 320, pro: 38, carb: 18, fat: 9, emoji: '🥗' },
      { name: 'Lentil Soup + Roti', cal: 340, pro: 18, carb: 52, fat: 4, emoji: '🍲' },
      { name: 'Tuna Wrap (whole wheat)', cal: 360, pro: 32, carb: 35, fat: 8, emoji: '🫔' },
    ],
    snack: [
      { name: 'Apple + Almond Butter', cal: 170, pro: 4, carb: 24, fat: 8, emoji: '🍎' },
      { name: 'Mixed Nuts (30g)', cal: 185, pro: 5, carb: 8, fat: 16, emoji: '🥜' },
    ],
    dinner: [
      { name: 'Baked Salmon + Broccoli', cal: 380, pro: 42, carb: 12, fat: 16, emoji: '🐟' },
      { name: 'Paneer Tikka + Salad', cal: 350, pro: 28, carb: 14, fat: 18, emoji: '🍛' },
      { name: 'Grilled Tofu + Brown Rice', cal: 360, pro: 22, carb: 48, fat: 10, emoji: '🥡' },
    ],
  },
  gain: {
    breakfast: [
      { name: 'Protein Pancakes + Banana', cal: 480, pro: 32, carb: 58, fat: 12, emoji: '🥞' },
      { name: 'Omelette (4 eggs) + Toast', cal: 520, pro: 38, carb: 40, fat: 20, emoji: '🍳' },
      { name: 'Overnight Oats + Chia Seeds', cal: 460, pro: 22, carb: 60, fat: 14, emoji: '🫙' },
    ],
    lunch: [
      { name: 'Chicken Biryani (large)', cal: 620, pro: 48, carb: 74, fat: 14, emoji: '🍛' },
      { name: 'Pasta + Ground Turkey', cal: 580, pro: 42, carb: 70, fat: 12, emoji: '🍝' },
      { name: 'Beef Burger + Sweet Potato', cal: 640, pro: 44, carb: 68, fat: 18, emoji: '🍔' },
    ],
    snack: [
      { name: 'Protein Shake + Banana', cal: 340, pro: 28, carb: 40, fat: 4, emoji: '🥤' },
      { name: 'Peanut Butter Toast x2', cal: 380, pro: 16, carb: 40, fat: 20, emoji: '🍞' },
    ],
    dinner: [
      { name: 'Salmon Rice Bowl', cal: 560, pro: 46, carb: 58, fat: 18, emoji: '🐟' },
      { name: 'Chicken Curry + Naan', cal: 620, pro: 44, carb: 62, fat: 20, emoji: '🍛' },
      { name: 'Steak + Mashed Potato', cal: 640, pro: 52, carb: 48, fat: 20, emoji: '🥩' },
    ],
  },
  maintain: {
    breakfast: [
      { name: 'Avocado Toast + Eggs', cal: 380, pro: 18, carb: 36, fat: 18, emoji: '🥑' },
      { name: 'Smoothie Bowl', cal: 340, pro: 14, carb: 52, fat: 8, emoji: '🍓' },
      { name: 'Idli + Sambar (4 pieces)', cal: 280, pro: 12, carb: 48, fat: 4, emoji: '🍚' },
    ],
    lunch: [
      { name: 'Dal Rice + Sabzi', cal: 480, pro: 22, carb: 72, fat: 8, emoji: '🍱' },
      { name: 'Chicken Wrap + Salad', cal: 460, pro: 36, carb: 48, fat: 12, emoji: '🫔' },
      { name: 'Mushroom Risotto', cal: 440, pro: 14, carb: 66, fat: 12, emoji: '🍄' },
    ],
    snack: [
      { name: 'Hummus + Veggie Sticks', cal: 160, pro: 6, carb: 20, fat: 7, emoji: '🥕' },
      { name: 'Protein Bar', cal: 200, pro: 20, carb: 22, fat: 6, emoji: '🍫' },
    ],
    dinner: [
      { name: 'Grilled Fish + Quinoa', cal: 440, pro: 38, carb: 44, fat: 12, emoji: '🐠' },
      { name: 'Veggie Stir Fry + Noodles', cal: 420, pro: 16, carb: 62, fat: 10, emoji: '🍜' },
      { name: 'Tandoori Chicken + Roti', cal: 460, pro: 40, carb: 38, fat: 14, emoji: '🍗' },
    ],
  },
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function generateDietPlan(bmiData) {
  const db = DIET_DB[bmiData.goal] || DIET_DB.maintain;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  document.getElementById('dietPlaceholder').style.display = 'none';
  document.getElementById('dietPlanContent').style.display = 'block';

  // Macros bar
  const totalCal = bmiData.targetCal;
  const proTarget = Math.round(bmiData.weight * (bmiData.goal === 'gain' ? 2.2 : 1.8));
  const carbTarget = Math.round((totalCal * 0.45) / 4);
  const fatTarget = Math.round((totalCal * 0.25) / 9);

  document.getElementById('dietMacrosBar').innerHTML = `
    <div class="dmb-item"><div class="dmb-label">Daily Target</div><div class="dmb-value" style="color:var(--red)">${totalCal} kcal</div></div>
    <div class="dmb-item"><div class="dmb-label">Protein</div><div class="dmb-value" style="color:var(--blue)">${proTarget}g</div></div>
    <div class="dmb-item"><div class="dmb-label">Carbs</div><div class="dmb-value" style="color:var(--accent)">${carbTarget}g</div></div>
    <div class="dmb-item"><div class="dmb-label">Fat</div><div class="dmb-value" style="color:var(--orange)">${fatTarget}g</div></div>
    <div class="dmb-item"><div class="dmb-label">Goal</div><div class="dmb-value" style="color:var(--purple)">${bmiData.goal.charAt(0).toUpperCase() + bmiData.goal.slice(1)} Weight</div></div>
  `;

  const daysHtml = DAYS.map((day, i) => {
    const meals = {
      breakfast: pick(db.breakfast),
      snack1: pick(db.snack),
      lunch: pick(db.lunch),
      snack2: pick(db.snack),
      dinner: pick(db.dinner),
    };
    const dayTotal = Object.values(meals).reduce((s, m) => s + m.cal, 0);

    const mealSlots = [
      { label: 'Breakfast', key: 'breakfast' },
      { label: 'Morning Snack', key: 'snack1' },
      { label: 'Lunch', key: 'lunch' },
      { label: 'Afternoon Snack', key: 'snack2' },
      { label: 'Dinner', key: 'dinner' },
    ];

    const slotsHtml = mealSlots.map(slot => {
      const meal = meals[slot.key];
      return `<div class="meal-slot">
        <div class="meal-slot-name">${slot.label}</div>
        <div class="meal-items">
          <div class="meal-item">
            <span class="meal-item-name">${meal.emoji} ${meal.name}</span>
            <div style="display:flex;gap:12px;align-items:center">
              <div class="meal-item-macros">
                <span><strong style="color:var(--red)">${meal.cal}</strong> kcal</span>
                <span><strong style="color:var(--blue)">${meal.pro}g</strong> P</span>
                <span><strong style="color:var(--accent)">${meal.carb}g</strong> C</span>
              </div>
              <button class="btn-recipe" onclick="showRecipe('${meal.name.replace(/'/g, "\\'")}', '${meal.emoji}')">Recipe</button>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');

    return `<div class="diet-day">
      <div class="diet-day-header" onclick="toggleDay(this)">
        <span class="diet-day-title">${day}</span>
        <span class="diet-day-cal">~${dayTotal} kcal</span>
        <span class="diet-day-toggle">▼</span>
      </div>
      <div class="diet-day-body ${i === 0 ? 'open' : ''}">${slotsHtml}</div>
    </div>`;
  }).join('');

  document.getElementById('dietDays').innerHTML = daysHtml;
  // Auto-open first day header
  const firstHeader = document.querySelector('.diet-day-header');
  if (firstHeader) firstHeader.classList.add('open');
}

function toggleDay(header) {
  header.classList.toggle('open');
  header.nextElementSibling.classList.toggle('open');
}

/* =========================================================
   WORKOUT PLAN GENERATOR
   ========================================================= */
const WORKOUTS = {
  lose: [
    { day: 'Monday', type: 'Cardio', badge: 'badge-cardio', duration: '45 min', exercises: [
      { name: 'Treadmill Run', detail: '30 min · Moderate pace' },
      { name: 'Jump Rope', detail: '3 × 3 min' },
      { name: 'Cycling (stationary)', detail: '10 min cool-down' },
    ]},
    { day: 'Tuesday', type: 'Upper Body', badge: 'badge-upper', duration: '50 min', exercises: [
      { name: 'Push-ups', detail: '4 × 15 reps' },
      { name: 'Dumbbell Rows', detail: '3 × 12 reps' },
      { name: 'Shoulder Press', detail: '3 × 12 reps' },
      { name: 'Tricep Dips', detail: '3 × 15 reps' },
    ]},
    { day: 'Wednesday', type: 'Active Rest', badge: 'badge-rest', duration: '30 min', exercises: [
      { name: 'Yoga / Stretching', detail: '20 min' },
      { name: 'Walk (brisk)', detail: '10 min' },
    ]},
    { day: 'Thursday', type: 'Lower Body', badge: 'badge-lower', duration: '50 min', exercises: [
      { name: 'Squats', detail: '4 × 15 reps' },
      { name: 'Lunges', detail: '3 × 12 each leg' },
      { name: 'Leg Press', detail: '3 × 12 reps' },
      { name: 'Calf Raises', detail: '4 × 20 reps' },
    ]},
    { day: 'Friday', type: 'HIIT Cardio', badge: 'badge-cardio', duration: '35 min', exercises: [
      { name: 'Burpees', detail: '4 × 10 reps' },
      { name: 'High Knees', detail: '4 × 40 sec' },
      { name: 'Mountain Climbers', detail: '4 × 30 sec' },
      { name: 'Box Jumps', detail: '3 × 10 reps' },
    ]},
    { day: 'Saturday', type: 'Core & Flexibility', badge: 'badge-core', duration: '40 min', exercises: [
      { name: 'Plank', detail: '4 × 45 sec' },
      { name: 'Bicycle Crunches', detail: '3 × 20 reps' },
      { name: 'Russian Twists', detail: '3 × 20 reps' },
      { name: 'Yoga Flow', detail: '15 min' },
    ]},
    { day: 'Sunday', type: 'Rest', badge: 'badge-rest', duration: '—', exercises: [
      { name: 'Full Rest Day', detail: 'Recovery is essential for results!' },
    ]},
  ],
  gain: [
    { day: 'Monday', type: 'Chest & Triceps', badge: 'badge-upper', duration: '60 min', exercises: [
      { name: 'Bench Press', detail: '5 × 6 reps (progressive overload)' },
      { name: 'Incline Dumbbell Press', detail: '4 × 8 reps' },
      { name: 'Cable Flyes', detail: '3 × 12 reps' },
      { name: 'Skull Crushers', detail: '4 × 10 reps' },
    ]},
    { day: 'Tuesday', type: 'Back & Biceps', badge: 'badge-upper', duration: '60 min', exercises: [
      { name: 'Deadlifts', detail: '4 × 5 reps (heavy)' },
      { name: 'Pull-ups / Lat Pulldown', detail: '4 × 8 reps' },
      { name: 'Bent Over Rows', detail: '4 × 8 reps' },
      { name: 'Barbell Curls', detail: '3 × 12 reps' },
    ]},
    { day: 'Wednesday', type: 'Rest', badge: 'badge-rest', duration: '—', exercises: [
      { name: 'Rest or light walk', detail: 'Eat extra protein today!' },
    ]},
    { day: 'Thursday', type: 'Legs', badge: 'badge-lower', duration: '65 min', exercises: [
      { name: 'Squats', detail: '5 × 5 reps (heavy)' },
      { name: 'Romanian Deadlift', detail: '4 × 8 reps' },
      { name: 'Leg Extension', detail: '3 × 15 reps' },
      { name: 'Seated Calf Raises', detail: '4 × 20 reps' },
    ]},
    { day: 'Friday', type: 'Shoulders & Abs', badge: 'badge-full', duration: '55 min', exercises: [
      { name: 'Overhead Press', detail: '4 × 8 reps' },
      { name: 'Lateral Raises', detail: '4 × 12 reps' },
      { name: 'Face Pulls', detail: '3 × 15 reps' },
      { name: 'Weighted Crunches', detail: '4 × 15 reps' },
    ]},
    { day: 'Saturday', type: 'Full Body (Light)', badge: 'badge-full', duration: '50 min', exercises: [
      { name: 'Goblet Squats', detail: '3 × 15 reps' },
      { name: 'Dumbbell Press', detail: '3 × 12 reps' },
      { name: 'Farmer Carries', detail: '3 × 40m' },
    ]},
    { day: 'Sunday', type: 'Rest', badge: 'badge-rest', duration: '—', exercises: [
      { name: 'Full Rest + Meal Prep', detail: 'Prepare your meals for the week.' },
    ]},
  ],
};
WORKOUTS.maintain = WORKOUTS.lose.map(d => ({ ...d }));

function generateWorkoutPlan(bmiData) {
  const plan = WORKOUTS[bmiData.goal] || WORKOUTS.maintain;
  document.getElementById('workoutPlaceholder').style.display = 'none';
  document.getElementById('workoutPlanContent').style.display = 'block';

  const html = plan.map((day, i) => `
    <div class="workout-day">
      <div class="workout-day-header" onclick="toggleWorkoutDay(this)">
        <span class="workout-day-badge ${day.badge}">${day.type}</span>
        <span class="workout-day-title">${day.day}</span>
        <span class="workout-day-duration">${day.duration}</span>
      </div>
      <div class="workout-day-body ${i === 0 ? 'open' : ''}">
        <div class="exercise-list">
          ${day.exercises.map(ex => `
            <div class="exercise-item">
              <span class="exercise-name">${ex.name}</span>
              <span class="exercise-detail">${ex.detail}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `).join('');

  document.getElementById('workoutWeek').innerHTML = html;
}

function toggleWorkoutDay(header) {
  header.nextElementSibling.classList.toggle('open');
}

/* =========================================================
   RECIPE TUTORIALS
   ========================================================= */
const RECIPES = [
  { emoji: '🥗', name: 'Grilled Chicken Salad', time: '20 min', cal: 320, protein: 38, difficulty: 'Easy', steps: [
    'Season 200g chicken breast with salt, pepper, garlic powder, and olive oil.',
    'Grill chicken 6–7 min per side until internal temp reaches 75°C. Rest 5 min.',
    'Slice chicken. In a large bowl combine mixed greens, cherry tomatoes, cucumber, red onion.',
    'Drizzle with 2 tbsp olive oil + 1 tbsp lemon juice + 1 tsp Dijon mustard dressing.',
    'Top with sliced chicken, 30g feta, and a sprinkle of sunflower seeds. Serve immediately.',
  ]},
  { emoji: '🍳', name: 'Egg & Spinach Scramble', time: '10 min', cal: 200, protein: 16, difficulty: 'Easy', steps: [
    'Heat 1 tsp olive oil in a non-stick pan over medium heat.',
    'Add 1 cup fresh spinach and cook 1–2 min until wilted. Set aside.',
    'Whisk 2–3 eggs with salt, pepper, and a splash of milk.',
    'Pour eggs into pan, cook gently stirring with spatula until just set.',
    'Fold in spinach, serve with whole-grain toast.',
  ]},
  { emoji: '🐟', name: 'Baked Salmon with Broccoli', time: '30 min', cal: 380, protein: 42, difficulty: 'Medium', steps: [
    'Preheat oven to 200°C. Line a baking tray with parchment paper.',
    'Season 200g salmon fillet with lemon zest, dill, salt, pepper, and 1 tsp olive oil.',
    'Toss 200g broccoli florets with olive oil, garlic, and salt.',
    'Place salmon and broccoli on tray. Bake 18–20 min until salmon flakes easily.',
    'Squeeze fresh lemon juice over salmon. Serve hot with a wedge of lemon.',
  ]},
  { emoji: '🥣', name: 'Power Oatmeal', time: '10 min', cal: 340, protein: 18, difficulty: 'Easy', steps: [
    'Bring 1 cup almond milk to a gentle simmer in a saucepan.',
    'Add ½ cup rolled oats and a pinch of salt. Cook 5 min, stirring occasionally.',
    'Remove from heat. Stir in 1 tbsp nut butter and 1 scoop vanilla protein powder.',
    'Top with banana slices, blueberries, and a drizzle of honey.',
    'Serve immediately for best texture.',
  ]},
  { emoji: '🍲', name: 'Protein-Rich Dal', time: '35 min', cal: 290, protein: 18, difficulty: 'Medium', steps: [
    'Rinse 1 cup red lentils (masoor dal) until water runs clear. Pressure cook with 2.5 cups water (3 whistles).',
    'Heat 1 tbsp ghee in a pan. Add 1 tsp cumin, 2 cloves garlic, 1 dried chilli — let them splutter.',
    'Add 1 chopped onion, cook 4 min. Add 1 chopped tomato, 1 tsp turmeric, salt.',
    'Pour cooked dal into pan. Simmer 10 min. Adjust consistency with water.',
    'Finish with fresh coriander and a squeeze of lemon. Serve with brown rice or roti.',
  ]},
  { emoji: '🫙', name: 'Overnight Protein Oats', time: '5 min prep', cal: 420, protein: 28, difficulty: 'Easy', steps: [
    'In a mason jar, combine ½ cup rolled oats, 1 cup Greek yogurt, ½ cup almond milk.',
    'Add 1 scoop vanilla protein powder, 1 tbsp chia seeds, 1 tsp honey. Mix well.',
    'Seal jar and refrigerate overnight (at least 6 hours).',
    'In the morning, stir and add toppings: banana slices, berries, granola.',
    'Can be prepped 3–4 days in advance. Keep refrigerated.',
  ]},
];

function generateRecipes(bmiData) {
  const grid = document.getElementById('recipesGrid');
  grid.innerHTML = RECIPES.map(r => `
    <div class="recipe-card" onclick="showRecipe('${r.name.replace(/'/g, "\\'")}', '${r.emoji}')">
      <div class="recipe-thumb">${r.emoji}</div>
      <div class="recipe-info">
        <div class="recipe-name">${r.name}</div>
        <div class="recipe-meta">
          <span>⏱ ${r.time}</span>
          <span>📊 ${r.difficulty}</span>
        </div>
        <div class="recipe-macros-small">
          <span class="rms kcal">${r.cal} kcal</span>
          <span class="rms protein">${r.protein}g protein</span>
        </div>
      </div>
    </div>
  `).join('');
}

function showRecipe(name, emoji) {
  const recipe = RECIPES.find(r => r.name === name) || {
    name, emoji, time: '20–30 min', cal: '—', protein: '—', difficulty: 'Medium',
    steps: [`Search online for a detailed recipe for ${name}. This item is from your personalized diet plan.`],
  };

  document.getElementById('recipeModalContent').innerHTML = `
    <div class="recipe-modal-header">
      <div class="recipe-modal-emoji">${recipe.emoji}</div>
      <div class="recipe-modal-title">${recipe.name}</div>
      <div class="recipe-modal-meta">
        <span>⏱ ${recipe.time}</span>
        <span>🔥 ${recipe.cal} kcal</span>
        <span>💪 ${recipe.protein}g protein</span>
        <span>📊 ${recipe.difficulty}</span>
      </div>
    </div>
    <div class="recipe-steps-title">Step-by-Step Instructions</div>
    ${recipe.steps.map((step, i) => `
      <div class="recipe-step">
        <div class="step-num">${i + 1}</div>
        <div class="step-text">${step}</div>
      </div>
    `).join('')}
  `;
  openModal('recipeModal');
}

// Initialise recipe grid on page load
generateRecipes({});

/* =========================================================
   TRACKER
   ========================================================= */
document.getElementById('todayDate').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

// Tab switching
document.querySelectorAll('.tracker-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.tracker-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tracker-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${target}`).classList.add('active');
    if (target === 'progress') drawWeightChart();
  });
});

function updateTodayLog() {
  const container = document.getElementById('todayLogItems');
  const todayEntries = appState.todayLog.filter(e => {
    const d = new Date(e.id);
    return d.toDateString() === new Date().toDateString();
  });
  if (!todayEntries.length) {
    container.innerHTML = '<p class="log-empty">No logs yet today. Start tracking!</p>';
    return;
  }
  container.innerHTML = todayEntries.map(e => `
    <div class="log-entry">
      <div class="log-entry-info">
        <div class="log-entry-title">${e.title}</div>
        <div class="log-entry-sub">${e.sub || ''}</div>
      </div>
      <div class="log-entry-time">${e.time}</div>
    </div>
  `).join('');
}

function updateRings() {
  const todayEntries = appState.todayLog.filter(e => new Date(e.id).toDateString() === new Date().toDateString());
  const calLogged = todayEntries.filter(e => e.type === 'meal').reduce((s, e) => s + (e.calories || 0), 0);
  const proLogged = todayEntries.filter(e => e.type === 'meal').reduce((s, e) => s + (e.protein || 0), 0);
  const waterCount = todayEntries.filter(e => e.type === 'water').length;

  const calTarget = parseInt(document.getElementById('calTarget2').textContent) || 2000;
  const proTarget = parseInt(document.getElementById('proTarget').textContent) || 150;

  document.getElementById('calLogged').textContent = calLogged;
  document.getElementById('proLogged').textContent = proLogged;
  document.getElementById('waterLogged').textContent = waterCount;

  drawRing('calRing', calLogged / calTarget, '#ff5757');
  drawRing('proRing', proLogged / proTarget, '#57b4ff');
  drawRing('waterRing', waterCount / 8, '#b8ff4e');
}

function drawRing(id, fraction, color) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = 55, cy = 55, r = 42;
  ctx.clearRect(0, 0, 110, 110);

  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 10; ctx.strokeStyle = '#1c1c28'; ctx.stroke();

  const f = Math.min(fraction, 1);
  if (f > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    ctx.lineWidth = 10; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.stroke();
  }
}

function quickLog(type) {
  const entry = {
    id: Date.now(), type, title: type === 'water' ? '💧 Glass of Water' : type,
    sub: '', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  appState.todayLog.unshift(entry);
  saveState();
  updateTodayLog();
  updateRings();
  updateStreak();
  showToast(type === 'water' ? '💧 Water logged!' : 'Logged!', 'success');
}

function openLogMeal() {
  document.querySelectorAll('.tracker-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tracker-panel').forEach(p => p.classList.remove('active'));
  document.querySelector('[data-tab="meals"]').classList.add('active');
  document.getElementById('tab-meals').classList.add('active');
  document.getElementById('tracker').scrollIntoView({ behavior: 'smooth' });
}

function openLogWorkout() {
  document.querySelectorAll('.tracker-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tracker-panel').forEach(p => p.classList.remove('active'));
  document.querySelector('[data-tab="workouts"]').classList.add('active');
  document.getElementById('tab-workouts').classList.add('active');
}

function openLogWeight() {
  document.querySelectorAll('.tracker-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tracker-panel').forEach(p => p.classList.remove('active'));
  document.querySelector('[data-tab="progress"]').classList.add('active');
  document.getElementById('tab-progress').classList.add('active');
  drawWeightChart();
}

function logWorkout() {
  const exercise = document.getElementById('exerciseInput').value.trim();
  const sets = document.getElementById('setsInput').value.trim();
  if (!exercise) { showToast('Please enter exercise name.', 'error'); return; }

  const entry = {
    id: Date.now(), type: 'workout', title: `🏋️ ${exercise}`,
    sub: sets, calories: 0, protein: 0,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  appState.workoutLog.unshift(entry);
  appState.todayLog.unshift(entry);
  saveState();

  const list = document.getElementById('workoutLogList');
  list.insertAdjacentHTML('afterbegin', `
    <div class="log-entry">
      <div class="log-entry-info">
        <div class="log-entry-title">${exercise}</div>
        <div class="log-entry-sub">${sets}</div>
      </div>
      <div class="log-entry-time">${entry.time}</div>
    </div>
  `);

  updateTodayLog();
  updateStreak();
  document.getElementById('exerciseInput').value = '';
  document.getElementById('setsInput').value = '';
  showToast('Workout logged! 💪', 'success');
  saveTrackerToSupabase(entry);
}

function logMeal() {
  const food = document.getElementById('mealFoodInput').value.trim();
  const cal = parseInt(document.getElementById('mealCalInput').value) || 0;
  const pro = parseInt(document.getElementById('mealProInput').value) || 0;
  if (!food) { showToast('Please enter food name.', 'error'); return; }

  const entry = {
    id: Date.now(), type: 'meal', title: `🍽 ${food}`,
    sub: `${cal} kcal · ${pro}g protein`,
    calories: cal, protein: pro,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  appState.mealLog.unshift(entry);
  appState.todayLog.unshift(entry);
  saveState();

  const list = document.getElementById('mealLogList');
  list.insertAdjacentHTML('afterbegin', `
    <div class="log-entry">
      <div class="log-entry-info">
        <div class="log-entry-title">${food}</div>
        <div class="log-entry-sub">${cal} kcal · ${pro}g protein</div>
      </div>
      <div class="log-entry-time">${entry.time}</div>
    </div>
  `);

  updateTodayLog();
  updateRings();
  updateStreak();
  document.getElementById('mealFoodInput').value = '';
  document.getElementById('mealCalInput').value = '';
  document.getElementById('mealProInput').value = '';
  showToast('Meal logged! 🍽', 'success');
  saveTrackerToSupabase(entry);
}

function logWeight() {
  const val = parseFloat(document.getElementById('weightLogInput').value);
  if (!val) { showToast('Please enter your weight.', 'error'); return; }

  const entry = {
    id: Date.now(),
    date: new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    weight: val,
  };
  appState.weightLog.push(entry);
  saveState();
  updateStreak();
  drawWeightChart();
  document.getElementById('weightLogInput').value = '';
  showToast(`Weight logged: ${val} kg ⚖️`, 'success');
}

function drawWeightChart() {
  const canvas = document.getElementById('weightChart');
  const ctx = canvas.getContext('2d');
  const data = appState.weightLog.slice(-14);

  const W = canvas.offsetWidth || 580, H = 200;
  canvas.width = W; canvas.height = H;
  ctx.clearRect(0, 0, W, H);

  if (data.length < 2) {
    ctx.fillStyle = '#606078';
    ctx.font = '14px DM Sans';
    ctx.textAlign = 'center';
    ctx.fillText('Log at least 2 weight entries to see your progress chart', W / 2, H / 2);
    return;
  }

  const weights = data.map(d => d.weight);
  const minW = Math.min(...weights) - 2;
  const maxW = Math.max(...weights) + 2;
  const padL = 45, padR = 20, padT = 20, padB = 35;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const xScale = (i) => padL + (i / (data.length - 1)) * chartW;
  const yScale = (w) => padT + ((maxW - w) / (maxW - minW)) * chartH;

  // Grid lines
  ctx.strokeStyle = '#1c1c28'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padT + (i / 4) * chartH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    const val = (maxW - (i / 4) * (maxW - minW)).toFixed(1);
    ctx.fillStyle = '#606078'; ctx.font = '11px DM Sans'; ctx.textAlign = 'right';
    ctx.fillText(val + 'kg', padL - 6, y + 4);
  }

  // Gradient fill
  const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
  grad.addColorStop(0, 'rgba(184,255,78,0.2)');
  grad.addColorStop(1, 'rgba(184,255,78,0)');

  ctx.beginPath();
  data.forEach((d, i) => {
    if (i === 0) ctx.moveTo(xScale(i), yScale(d.weight));
    else ctx.lineTo(xScale(i), yScale(d.weight));
  });
  ctx.lineTo(xScale(data.length - 1), H - padB);
  ctx.lineTo(xScale(0), H - padB);
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();

  // Line
  ctx.beginPath();
  data.forEach((d, i) => {
    if (i === 0) ctx.moveTo(xScale(i), yScale(d.weight));
    else ctx.lineTo(xScale(i), yScale(d.weight));
  });
  ctx.strokeStyle = '#b8ff4e'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();

  // Dots + labels
  data.forEach((d, i) => {
    const x = xScale(i), y = yScale(d.weight);
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0a0f'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#b8ff4e'; ctx.fill();
    if (i % Math.ceil(data.length / 6) === 0 || i === data.length - 1) {
      ctx.fillStyle = '#606078'; ctx.font = '10px DM Sans'; ctx.textAlign = 'center';
      ctx.fillText(d.date, x, H - 8);
    }
  });
}

function updateStreak() {
  const today = new Date().toDateString();
  if (appState.lastLogDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    appState.streak = appState.lastLogDate === yesterday ? appState.streak + 1 : 1;
    appState.lastLogDate = today;
    saveState();
  }
  document.getElementById('streakDays').textContent = appState.streak;
  document.getElementById('totalLogs').textContent = appState.todayLog.length;
  const best = Math.max(appState.streak, parseInt(localStorage.getItem('nf_best_streak') || '0'));
  localStorage.setItem('nf_best_streak', best.toString());
  document.getElementById('bestStreak').textContent = best;
}

async function saveTrackerToSupabase(entry) {
  if (!supabaseClient || !appState.user) return;
  await supabaseClient.from('fitness_logs').insert({
    user_id: appState.user.id,
    type: entry.type,
    title: entry.title,
    details: entry.sub,
    calories: entry.calories || 0,
    protein: entry.protein || 0,
    created_at: new Date().toISOString(),
  });
}

/* =========================================================
   RAZORPAY PAYMENT
   ========================================================= */
async function openPayment(plan, amountPaise) {
  if (!appState.user) {
    showToast('Please log in first.', 'error');
    openModal('authModal');
    return;
  }

  const planNames = { pro: 'NutriFit Pro', elite: 'NutriFit Elite' };

  // In production: create order on your backend to get order_id
  // For demo: use Razorpay without order_id (test mode)
  const options = {
    key: CONFIG.RAZORPAY_KEY_ID,
    amount: amountPaise,
    currency: 'INR',
    name: 'NutriFit Pro',
    description: planNames[plan] + ' — Monthly Subscription',
    image: '',
    prefill: {
      name: appState.user?.user_metadata?.full_name || 'User',
      email: appState.user?.email || '',
    },
    theme: { color: '#b8ff4e' },
    handler: async function (response) {
      showToast(`✅ Payment successful! Welcome to ${planNames[plan]}!`, 'success');
      await savePaymentToSupabase(response, plan, amountPaise);
    },
    modal: {
      ondismiss: function () { showToast('Payment cancelled.', 'error'); },
    },
  };

  if (typeof Razorpay !== 'undefined') {
    const rzp = new Razorpay(options);
    rzp.on('payment.failed', function (res) {
      showToast('Payment failed: ' + res.error.description, 'error');
    });
    rzp.open();
  } else {
    showToast('⚠️ Razorpay not loaded. Add your key to CONFIG.', 'error');
  }
}

async function savePaymentToSupabase(response, plan, amount) {
  if (!supabaseClient || !appState.user) return;
  await supabaseClient.from('payments').insert({
    user_id: appState.user.id,
    plan,
    amount_paise: amount,
    razorpay_payment_id: response.razorpay_payment_id,
    created_at: new Date().toISOString(),
  });
}

// Expose inline handler functions for buttons and anchors
window.scrollToSection = window.scrollToSection || function(target) {
  document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
};
window.analyzeFood = analyzeFood;
window.logFoodToTracker = logFoodToTracker;
window.scanAnother = scanAnother;
window.calculateBMI = calculateBMI;
window.quickLog = quickLog;
window.openLogMeal = openLogMeal;
window.openLogWorkout = openLogWorkout;
window.openLogWeight = openLogWeight;
window.logWorkout = logWorkout;
window.logMeal = logMeal;
window.logWeight = logWeight;
window.openPayment = openPayment;
window.closeModal = closeModal;
window.switchAuthTab = switchAuthTab;
window.loginUser = loginUser;
window.registerUser = registerUser;

/* =========================================================
   INITIALISE
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-overlay.open').forEach(el => el.classList.remove('open'));
  initSupabase();
  updateTodayLog();
  updateRings();
  updateStreak();

  // Restore existing workout/meal logs in panels
  appState.workoutLog.slice(0, 5).forEach(e => {
    const list = document.getElementById('workoutLogList');
    list.insertAdjacentHTML('beforeend', `
      <div class="log-entry">
        <div class="log-entry-info">
          <div class="log-entry-title">${e.title}</div>
          <div class="log-entry-sub">${e.sub || ''}</div>
        </div>
        <div class="log-entry-time">${e.time}</div>
      </div>
    `);
  });

  appState.mealLog.slice(0, 5).forEach(e => {
    const list = document.getElementById('mealLogList');
    list.insertAdjacentHTML('beforeend', `
      <div class="log-entry">
        <div class="log-entry-info">
          <div class="log-entry-title">${e.title}</div>
          <div class="log-entry-sub">${e.sub || ''}</div>
        </div>
        <div class="log-entry-time">${e.time}</div>
      </div>
    `);
  });

  // Intersection observer for fade-in
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = 1;
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.section-header, .recipe-card, .pricing-card').forEach(el => {
    el.style.opacity = 0;
    el.style.transform = 'translateY(24px)';
    el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(el);
  });
});
window.addEventListener('DOMContentLoaded', () => {
    initSupabase();
});
window.addEventListener('DOMContentLoaded', async () => {
  initSupabase();

  if (supabaseClient) {
    const { data } = await supabaseClient.auth.getUser();

    if (data.user) {
      appState.user = data.user;
      updateNavForUser();
    }
  }
});