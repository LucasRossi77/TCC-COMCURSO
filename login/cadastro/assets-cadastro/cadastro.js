let currentSlide = 0;
const slides = document.querySelectorAll('.carousel-slide');
const indicators = document.querySelectorAll('.indicator');

function showSlide(index) {
  slides.forEach((slide, i) => {
    slide.classList.toggle('active', i === index);
  });

  indicators.forEach((indicator, i) => {
    indicator.classList.toggle('active', i === index);
  });
}

function goToSlide(index) {
  currentSlide = index;
  showSlide(currentSlide);
}

function nextSlide() {
  currentSlide = (currentSlide + 1) % slides.length;
  showSlide(currentSlide);
}

// Auto-advance carousel
setInterval(nextSlide, 5000);

// Toggle password visibility
function togglePassword(inputId) {
  const passwordInput = document.getElementById(inputId);
  const toggleBtn = passwordInput.nextElementSibling;

  if (passwordInput.type === 'password') {
    passwordInput.type = 'text';
    toggleBtn.textContent = '🙈';
  } else {
    passwordInput.type = 'password';
    toggleBtn.textContent = '👁';
  }
}

// Password validation
function validatePasswords() {
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const confirmInput = document.getElementById('confirmPassword');
  const errorMessage = document.getElementById('passwordError');

  if (confirmPassword && password !== confirmPassword) {
    confirmInput.classList.add('error');
    errorMessage.style.display = 'block';
    return false;
  } else {
    confirmInput.classList.remove('error');
    errorMessage.style.display = 'none';
    return true;
  }
}

// Add event listeners for password validation
document.getElementById('password').addEventListener('input', validatePasswords);
document.getElementById('confirmPassword').addEventListener('input', validatePasswords);

// Form submission
document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  if (!validatePasswords()) {
    return;
  }

  const formData = new FormData(this);
  const nome = this.querySelector('input[type="text"]').value;
  const nascimento = this.querySelector('input[name="birthdate"]').value;
  const email = this.querySelector('input[type="email"]').value;
  const senha = this.querySelector('#password').value;

  try {
    const response = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ nome, nascimento, email, senha})
    });

    const data = await response.json();

    if (response.ok) {
      window.location.href = '/login/login/login.html';
    } else {
      alert(`Erro: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
    alert('Erro ao conectar com o servidor');
  }
});