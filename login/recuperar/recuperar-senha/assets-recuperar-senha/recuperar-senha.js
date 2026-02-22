// ============================================
// CONFIGURAÇÃO DA API
// ============================================
const API_BASE_URL = 'http://localhost:3000/api';

// ============================================
// FUNÇÃO AUXILIAR PARA REQUISIÇÕES
// ============================================
async function fetchAPI(endpoint, options = {}) {
  console.log('🔵 Fazendo requisição para:', `${API_BASE_URL}${endpoint}`);
  console.log('🔵 Dados enviados:', options.body);
  
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: options.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: options.body
    });

    console.log('🔵 Status da resposta:', response.status);
    const data = await response.json();
    console.log('🔵 Resposta recebida:', data);

    if (!data.success) {
      throw new Error(data.error || 'Erro na requisição');
    }

    return data;
  } catch (error) {
    console.error('❌ Erro na API:', error);
    throw error;
  }
}

// ============================================
// SUBSTITUIR O CÓDIGO DO HTML PELO CÓDIGO ABAIXO
// ============================================

// Variáveis globais
let currentSlide = 0;
let currentStep = 1;
let resendTimer = 60;
let timerInterval;
let userEmail = '';
let verificationCode = '';

// Carousel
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

// Função para atualizar a barra de progresso
function updateProgress(step) {
    const progressFill = document.getElementById('progressFill');
    const progressSteps = document.querySelectorAll('.progress-step');
    const progressLabels = document.querySelectorAll('.progress-label');
    const icons = ['fas fa-envelope', 'fas fa-shield-alt', 'fas fa-lock'];

    const progressPercentage = ((step - 1) / 3) * 100;
    progressFill.style.width = progressPercentage + '%';

    progressSteps.forEach((stepElement, index) => {
        const stepNumber = index + 1;
        stepElement.classList.remove('active', 'completed');
        
        if (stepNumber < step) {
            stepElement.classList.add('completed');
            stepElement.innerHTML = '<i class="fas fa-check"></i>';
        } else if (stepNumber === step) {
            stepElement.classList.add('active');
            stepElement.innerHTML = `<i class="${icons[index]}"></i>`;
        } else {
            stepElement.innerHTML = `<i class="${icons[index]}"></i>`;
        }
    });

    progressLabels.forEach((label, index) => {
        label.classList.toggle('active', index + 1 === step);
    });
}

// Navegação entre etapas
function showStep(step) {
    document.querySelectorAll('.recovery-step').forEach(s => {
        s.classList.remove('active');
    });
    document.getElementById('step' + step).classList.add('active');
    currentStep = step;
    updateProgress(step);
}

// ============================================
// ETAPA 1: ENVIAR EMAIL - COM API
// ============================================
document.getElementById('emailForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    userEmail = this.email.value;

    try {
        // REQUISIÇÃO PARA A API
        const result = await fetchAPI('/auth/esqueci-senha', {
            method: 'POST',
            body: JSON.stringify({ email: userEmail })
        });

        console.log('✅ Código enviado com sucesso!');
        alert('✅ ' + (result.message || 'Código enviado para seu email!'));

        // Mascara o email para exibição
        const [username, domain] = userEmail.split('@');
        const maskedUsername = username.length > 3 ? username.substring(0, 3) + '***' : '***';
        const maskedEmail = `${maskedUsername}@${domain}`;
        document.getElementById('emailDisplay').textContent = maskedEmail;

        // Avança para próxima etapa
        showStep(2);
        startResendTimer();

    } catch (error) {
        console.error('❌ Erro ao enviar código:', error);
        alert('❌ Erro: ' + error.message);
    }
});

// ============================================
// ETAPA 2: VERIFICAR CÓDIGO
// ============================================
const codeInputs = document.querySelectorAll('.code-input');

codeInputs.forEach((input, index) => {
    input.addEventListener('input', function (e) {
        const value = e.target.value;

        if (value && index < codeInputs.length - 1) {
            codeInputs[index + 1].focus();
        }

        if (value) {
            input.classList.add('filled');
        } else {
            input.classList.remove('filled');
        }
    });

    input.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !e.target.value && index > 0) {
            codeInputs[index - 1].focus();
        }
    });
});

document.getElementById('codeForm').addEventListener('submit', function (e) {
    e.preventDefault();

    verificationCode = Array.from(codeInputs).map(input => input.value).join('');

    if (verificationCode.length === 4) {
        console.log('✅ Código digitado:', verificationCode);
        alert('✅ Código verificado! Agora defina sua nova senha.');
        showStep(3);
    } else {
        alert('❌ Digite o código completo de 4 dígitos');
    }
});

// Timer de reenvio
function startResendTimer() {
    resendTimer = 60;
    const resendLink = document.getElementById('resendLink');
    const timerSpan = document.getElementById('timer');

    resendLink.classList.add('disabled');

    timerInterval = setInterval(() => {
        resendTimer--;
        timerSpan.textContent = `(${resendTimer}s)`;

        if (resendTimer <= 0) {
            clearInterval(timerInterval);
            timerSpan.textContent = '';
            resendLink.classList.remove('disabled');
        }
    }, 1000);
}

// Reenviar código - COM API
document.getElementById('resendLink').addEventListener('click', async function (e) {
    e.preventDefault();
    
    if (!this.classList.contains('disabled')) {
        try {
            const result = await fetchAPI('/auth/esqueci-senha', {
                method: 'POST',
                body: JSON.stringify({ email: userEmail })
            });

            alert('✅ ' + (result.message || 'Código reenviado!'));
            startResendTimer();

        } catch (error) {
            alert('❌ Erro ao reenviar: ' + error.message);
        }
    }
});

// ============================================
// ETAPA 3: NOVA SENHA - COM API
// ============================================
const newPassword = document.getElementById('newPassword');
const strengthBar = document.getElementById('strengthBar');

newPassword.addEventListener('input', function () {
    checkPasswordStrength(this.value);
    checkPasswordRequirements(this.value);
});

function checkPasswordStrength(password) {
    let strength = 0;

    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    strengthBar.className = 'password-strength-bar';

    if (strength <= 2) {
        strengthBar.classList.add('strength-weak');
    } else if (strength <= 4) {
        strengthBar.classList.add('strength-medium');
    } else {
        strengthBar.classList.add('strength-strong');
    }
}

function checkPasswordRequirements(password) {
    const requirements = {
        'req-length': password.length >= 8,
        'req-uppercase': /[A-Z]/.test(password),
        'req-lowercase': /[a-z]/.test(password),
        'req-number': /[0-9]/.test(password),
        'req-special': /[^a-zA-Z0-9]/.test(password)
    };

    for (const [id, met] of Object.entries(requirements)) {
        const element = document.getElementById(id);
        if (met) {
            element.classList.add('met');
            element.querySelector('i').className = 'fas fa-check-circle';
        } else {
            element.classList.remove('met');
            element.querySelector('i').className = 'fas fa-circle';
        }
    }
}

function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const icon = event.currentTarget.querySelector('i');

    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

document.getElementById('passwordForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const password = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (password !== confirmPassword) {
        alert('❌ As senhas não coincidem!');
        return;
    }

    try {
        // REQUISIÇÃO PARA A API - RESET SENHA
        const result = await fetchAPI('/auth/reset-senha', {
            method: 'POST',
            body: JSON.stringify({ 
                email: userEmail,
                code: verificationCode,
                novaSenha: password 
            })
        });

        console.log('✅ Senha alterada com sucesso!');
        alert('✅ ' + (result.message || 'Senha alterada com sucesso!'));

        // Avança para tela de sucesso
        showStep(4);

    } catch (error) {
        console.error('❌ Erro ao alterar senha:', error);
        alert('❌ Erro: ' + error.message);
    }
});

// Inicializar a barra de progresso
updateProgress(1);