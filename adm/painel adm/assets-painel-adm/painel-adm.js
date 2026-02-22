// Atualizar data e hora
function updateDateTime() {
  const now = new Date();
  const dateOptions = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  const timeOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  };

  document.getElementById("current-date").textContent =
    now.toLocaleDateString("pt-BR", dateOptions);
  document.getElementById("current-time").textContent =
    now.toLocaleTimeString("pt-BR", timeOptions);
}

// Atualizar a cada segundo
updateDateTime();
setInterval(updateDateTime, 1000);

// Função de pesquisa de usuário
function searchUser() {
  // Redirecionar diretamente para a página de pesquisa de usuários
  window.location.href = '/adm/painel adm/pesquisar-usuario/pesquisar-usuario.html';
}

// Mobile navigation functionality
const navToggle = document.getElementById('nav-toggle');
const navbar = document.getElementById('navbar');
const navOverlay = document.getElementById('nav-overlay');

function toggleNav() {
  navbar.classList.toggle('nav-expanded');
  navToggle.classList.toggle('active');
  navOverlay.classList.toggle('active');
}

// Toggle navigation
if (navToggle) {
  navToggle.addEventListener('click', toggleNav);
}

// Close navigation when clicking overlay
if (navOverlay) {
  navOverlay.addEventListener('click', () => {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  });
}

// Close navigation when clicking a link (mobile)
document.querySelectorAll('.nav__link').forEach(link => {
  link.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      navbar.classList.remove('nav-expanded');
      navToggle.classList.remove('active');
      navOverlay.classList.remove('active');
    }
  });
});

// Handle window resize
window.addEventListener('resize', () => {
  if (window.innerWidth > 768) {
    navbar.classList.remove('nav-expanded');
    navToggle.classList.remove('active');
    navOverlay.classList.remove('active');
  }
});

// Animações suaves ao carregar
window.addEventListener("load", function () {
  const cards = document.querySelectorAll(".action-card");
  const searchSection = document.querySelector(".search-section");

  // Animar barra de pesquisa primeiro
  if (searchSection) {
    searchSection.style.opacity = "0";
    searchSection.style.transform = "translateY(-20px)";
    searchSection.style.transition = "all 0.6s ease";

    setTimeout(() => {
      searchSection.style.opacity = "1";
      searchSection.style.transform = "translateY(0)";
    }, 200);
  }

  // Animar cards depois
  cards.forEach((card, index) => {
    setTimeout(() => {
      card.style.opacity = "0";
      card.style.transform = "translateY(30px)";
      card.style.transition = "all 0.6s ease";
      setTimeout(() => {
        card.style.opacity = "1";
        card.style.transform = "translateY(0)";
      }, 50);
    }, (index * 100) + 400);
  });
});