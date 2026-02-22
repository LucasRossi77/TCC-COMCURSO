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
function togglePassword() {
  const passwordInput = document.getElementById('password');
  const toggleBtn = document.querySelector('.password-toggle');

  if (passwordInput.type === 'password') {
    passwordInput.type = 'text';
    toggleBtn.textContent = '🙈';
  } else {
    passwordInput.type = 'password';
    toggleBtn.textContent = '👁';
  }
}

// Form submission
document.getElementById('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const formData = new FormData(this);
  const email = formData.get('email');
});

// Social login handlers
document.querySelectorAll('.social-btn').forEach(btn => {
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    const provider = this.textContent.trim();
  });
});

document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const formData = new FormData(this);
  const email = formData.get('email');
  const senha = formData.get('password');

  console.log(email, senha);

  try {
    const resposta = await fetch("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha })
    });

    const dados = await resposta.json();
    if (resposta.ok && dados.token) {
      localStorage.setItem("token", dados.token);
      if (dados.usuario.nivel_acesso == 'admin') {
        window.location.href = "/adm/painel adm/painel-adm.html";
      } else {
        window.location.href = "/painel usuario/painel-usuario.html";
      }
    } else {
      alert("Falha no login: " + (dados.erro || "verifique seus dados"));
    }
  } catch (erro) {
      console.error("Erro no login:", erro);
      alert("Erro ao conectar com o servidor!");
  }
});

// Social login handlers
document.querySelectorAll('.social-btn').forEach(btn => {
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    const provider = this.textContent.trim();
  });
});