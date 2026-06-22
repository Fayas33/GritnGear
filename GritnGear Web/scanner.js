const liveDemoFoodData = {
  avocado: { name: 'Avocado Toast', serving: '120g', calories: 260, protein: 6, carbs: 22, fat: 18, fiber: 7, sugar: 1 },
  chicken: { name: 'Grilled Chicken Breast', serving: '200g', calories: 330, protein: 62, carbs: 0, fat: 7, fiber: 0, sugar: 0 },
  salad: { name: 'Mixed Green Salad', serving: '180g', calories: 90, protein: 4, carbs: 12, fat: 5, fiber: 4, sugar: 3 },
  smoothie: { name: 'Berry Smoothie', serving: '350ml', calories: 250, protein: 7, carbs: 45, fat: 6, fiber: 5, sugar: 25 },
};

let cameraStream = null;

function goHome() {
  window.location.href = 'index.html';
}

function scrollToSection(target) {
  document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
}

function triggerLiveUpload() {
  document.getElementById('liveImageInput').click();
}

function runLiveScan() {
  const query = document.getElementById('liveFoodTextInput').value.trim().toLowerCase();
  if (!query) {
    showToast('Please type a food name or use the camera.', 'error');
    return;
  }
  const match = Object.keys(liveDemoFoodData).find(key => query.includes(key));
  const data = match ? liveDemoFoodData[match] : {
    name: query.charAt(0).toUpperCase() + query.slice(1),
    serving: '100g',
    calories: 185,
    protein: 8,
    carbs: 24,
    fat: 7,
    fiber: 4,
    sugar: 5,
  };
  renderLiveResult(data);
  showToast('Demo scan complete!', 'success');
}

function renderLiveResult(data) {
  document.getElementById('liveResultFoodName').textContent = data.name;
  document.getElementById('liveResultServing').textContent = `Per ${data.serving} serving`;
  document.getElementById('liveCalVal').textContent = `${data.calories} kcal`;
  document.getElementById('liveProVal').textContent = `${data.protein}g`;
  document.getElementById('liveCarbVal').textContent = `${data.carbs}g`;
  document.getElementById('liveFatVal').textContent = `${data.fat}g`;
  document.getElementById('liveNutrientsDetail').innerHTML = [
    `Fiber: ${data.fiber}g`,
    `Sugar: ${data.sugar}g`,
    `Healthy demo result`,
  ].map(item => `<div class="nutrient-chip">${item}</div>`).join('');
  document.getElementById('resultsPanel').style.display = 'block';
}

function resetLiveScanner() {
  document.getElementById('liveFoodTextInput').value = '';
  document.getElementById('resultsPanel').style.display = 'none';
  stopCamera();
}

function showToast(message, type = 'default') {
  const toast = document.getElementById('scannerToast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(window.scannerToastTimeout);
  window.scannerToastTimeout = setTimeout(() => toast.classList.remove('show'), 3200);
}

function toggleCamera() {
  const cameraContainer = document.getElementById('cameraContainer');
  if (cameraStream) {
    stopCamera();
    cameraContainer.style.display = 'none';
    return;
  }
  navigator.mediaDevices.getUserMedia({ video: true })
    .then(stream => {
      cameraStream = stream;
      document.getElementById('liveVideo').srcObject = stream;
      cameraContainer.style.display = 'block';
    })
    .catch(() => {
      showToast('Camera access unavailable. Use upload or text input instead.', 'error');
    });
}

function capturePhoto() {
  const video = document.getElementById('liveVideo');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  stopCamera();
  document.getElementById('cameraContainer').style.display = 'none';
  renderLiveResult(liveDemoFoodData.avocado);
  showToast('Photo captured. Demo scan complete!', 'success');
}

function stopCamera() {
  if (!cameraStream) return;
  cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = null;
}

function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  showToast('Image uploaded. Running demo scan...', 'default');
  setTimeout(() => {
    renderLiveResult(liveDemoFoodData.avocado);
    showToast('Demo image scan complete!', 'success');
  }, 700);
}

document.getElementById('liveImageInput').addEventListener('change', handleImageUpload);
