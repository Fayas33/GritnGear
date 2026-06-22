function goHome() {
  window.location.href = 'index.html';
}

function scrollToSection(target) {
  document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
}

function generateQRCode(text) {
  const qrDisplay = document.getElementById('qrDisplay');
  if (!qrDisplay) return;
  try {
    if (typeof QRCode !== 'undefined') {
      qrDisplay.innerHTML = '';
      new QRCode(qrDisplay, {
        text: text,
        width: 300,
        height: 300,
        colorDark: '#0a0a0f',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H,
      });
    }
  } catch (err) {
    console.error('QR Code generation error:', err);
  }
}

function regenerateQR() {
  const upiText = 'upi://pay?pa=demo@upi&pn=GritNGear&am=499&tn=Pro%20Subscription';
  generateQRCode(upiText);
  showToast('QR code regenerated.', 'success');
}

function triggerUPIUpload() {
  document.getElementById('upiImageInput').click();
}

function resetUPIForm() {
  document.getElementById('upiIdInput').value = '';
  document.getElementById('upiResultPanel').style.display = 'none';
  document.getElementById('upiScanDetail').innerHTML = '';
  document.getElementById('upiStatusDisplay').textContent = 'Ready';
  document.getElementById('upiAmountDisplay').textContent = '₹499';
  document.getElementById('upiBankDisplay').textContent = 'Demo Bank';
}

function getValidUPI(value) {
  const upi = value.trim();
  const pattern = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
  return pattern.test(upi) ? upi : '';
}

function displayUPIResult(upiId) {
  document.getElementById('upiIdDisplay').textContent = upiId;
  document.getElementById('upiBankDisplay').textContent = upiId.split('@')[1] || 'Demo Bank';
  document.getElementById('upiAmountDisplay').textContent = '₹499';
  document.getElementById('upiStatusDisplay').textContent = 'Ready';
  document.getElementById('upiScanDetail').innerHTML = `<div class="nutrient-chip">UPI ID scanned successfully</div><div class="nutrient-chip">Pay ₹499 for demo subscription</div>`;
  document.getElementById('upiResultPanel').style.display = 'block';
}

function validateUPI() {
  const value = document.getElementById('upiIdInput').value.trim();
  const upi = getValidUPI(value);
  if (!upi) {
    showToast('Enter a valid UPI ID, e.g. demo@upi.', 'error');
    return;
  }
  displayUPIResult(upi);
  showToast('UPI ID validated.', 'success');
}

function simulateUPIPayment() {
  const upiId = document.getElementById('upiIdDisplay').textContent;
  if (!upiId || upiId === '—') {
    showToast('Scan a UPI QR or enter a UPI ID first.', 'error');
    return;
  }
  showToast(`Demo UPI payment to ${upiId} completed. No real transaction occurred.`, 'success');
}

function simulatePayment(plan) {
  showToast(`Demo checkout for ${plan.toUpperCase()} started. No real payment taken.`, 'success');
}

function showToast(message, type = 'default') {
  const toast = document.getElementById('paymentToast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => toast.classList.remove('show'), 3200);
}

function handleUPIUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, img.width, img.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let upiValue = '';
      if (typeof jsQR !== 'undefined') {
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          const containsUPI = getValidUPI(code.data) ? code.data : '';
          if (containsUPI) {
            upiValue = containsUPI;
          }
        }
      }
      if (!upiValue) {
        upiValue = 'demo@upi';
      }
      document.getElementById('upiIdInput').value = upiValue;
      displayUPIResult(upiValue);
      showToast('UPI QR scan complete.', 'success');
    };
    img.onerror = () => {
      showToast('Unable to read the image. Try a different file.', 'error');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

document.addEventListener('DOMContentLoaded', () => {
  const upiText = 'upi://pay?pa=demo@upi&pn=GritNGear&am=499&tn=Pro%20Subscription';
  generateQRCode(upiText);
});

const upiImageInput = document.getElementById('upiImageInput');
if (upiImageInput) {
  upiImageInput.addEventListener('change', handleUPIUpload);
}
