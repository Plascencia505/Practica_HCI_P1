// Variables de estado global
let x = 2;
let y = 2;
let audioCtx; // Contexto de audio

// Elementos del DOM
const avatar = document.getElementById('avatar');
const statusText = document.getElementById('status');
const btnStart = document.getElementById('btnStart');

// --- SECCIÓN DE AUDIO (WEB AUDIO API) ---

function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
    }
}

// Función genérica para crear un sonido (Genera el sonido mediante código)
function playSound(type, frequency, duration, volumeStart = 0.5) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);

    gainNode.gain.setValueAtTime(volumeStart, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration + 0.1);
}

// Configuración de los dos sonidos
const playSuccessSound = () => playSound('sine', 880, 0.15, 0.3); // Agudo y rápido (Ding)
const playErrorSound = () => playSound('sawtooth', 180, 0.25, 0.6);  // Grave y rugoso (Boop)

// --- SECCIÓN DE LÓGICA DE MOVIMIENTO Y FEEDBACK ---

function triggerErrorFeedback(directionClass) {
    playErrorSound();

    avatar.classList.add('error-hit');
    avatar.classList.add(directionClass);

    // Evitamos spamear el texto. Solo lo agregamos si no está ya en el mensaje actual
    if (!statusText.innerText.includes('¡Pared!')) {
        statusText.innerText += "¡Pared!";
    }

    setTimeout(() => {
        avatar.classList.remove('error-hit', directionClass);
    }, 300);
}

function updateAvatarPosition() {
    avatar.style.gridColumn = x;
    avatar.style.gridRow = y;
}

// Forzamos al avatar a ir al centro apenas carga la página
updateAvatarPosition();

// Función principal que procesa la frase completa
async function processCommandSequence(transcript) {
    const comandosValidos = ['arriba', 'abajo', 'izquierda', 'derecha'];

    // 1. Filtramos: Solo nos quedamos con las palabras que coincidan con nuestros comandos
    const words = transcript.trim().toLowerCase().split(/\s+/).filter(word => {
        return comandosValidos.some(cmd => word.includes(cmd));
    });

    // 2. Si el usuario dijo algo pero no era un comando válido, ignoramos silenciosamente
    if (words.length === 0) return;

    // 3. Mostramos exactamente lo que la app entendió y va a ejecutar
    statusText.innerText = `Ejecutando: "${words.join(', ')}"`;

    // 4. Iteramos sobre cada comando válido encontrado
    for (let word of words) {
        let movedInThisStep = false;
        let hitWallInThisStep = false;
        let errorDirection = '';

        if (word.includes('arriba')) {
            if (y > 1) { y--; movedInThisStep = true; }
            else { hitWallInThisStep = true; errorDirection = 'bump-up'; }
        }
        else if (word.includes('abajo')) {
            if (y < 3) { y++; movedInThisStep = true; }
            else { hitWallInThisStep = true; errorDirection = 'bump-down'; }
        }
        else if (word.includes('izquierda')) {
            if (x > 1) { x--; movedInThisStep = true; }
            else { hitWallInThisStep = true; errorDirection = 'bump-left'; }
        }
        else if (word.includes('derecha')) {
            if (x < 3) { x++; movedInThisStep = true; }
            else { hitWallInThisStep = true; errorDirection = 'bump-right'; }
        }

        if (movedInThisStep) {
            updateAvatarPosition();
            playSuccessSound();
        } else if (hitWallInThisStep) {
            triggerErrorFeedback(errorDirection);
        }

        // Pausa entre movimientos de la secuencia para dar tiempo a la animación
        if (words.length > 1) {
            await new Promise(r => setTimeout(r, 400));
        }
    }
}

// --- SECCIÓN DE RECONOCIMIENTO DE VOZ ---

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (!SpeechRecognition) {
    statusText.innerText = "Error: Navegador no soportado. Usa Chrome en Escritorio.";
    statusText.style.color = "red";
    btnStart.disabled = true;
} else {
    const recognition = new SpeechRecognition();
    recognition.lang = 'es-MX';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
        const lastIndex = event.results.length - 1;
        const transcript = event.results[lastIndex][0].transcript;

        processCommandSequence(transcript);
    };

    // Auto-reinicio por si el navegador pausa el micrófono tras silencio
    recognition.onend = () => { recognition.start(); };
    recognition.onerror = (event) => {
        if (event.error === 'no-speech') recognition.start();
    };

    btnStart.addEventListener('click', () => {
        initAudio();
        try {
            recognition.start();
            btnStart.innerText = "Escuchando...";
            btnStart.style.backgroundColor = "#28a745";
            statusText.innerText = "Di comandos (ej. 'arriba derecha')...";
        } catch (e) {
            // Se ignora si ya estaba iniciado
        }
    });
}