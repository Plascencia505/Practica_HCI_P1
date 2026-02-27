let x = 2;
let y = 2;
let audioCtx;
let isListening = false;
let silenceTimer;

const avatar = document.getElementById('avatar');
const statusText = document.getElementById('status');
const btnStart = document.getElementById('btnStart');
const btnIcon = document.getElementById('btnIcon');
const btnText = document.getElementById('btnText');
const commandHistory = document.getElementById('commandHistory');

function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
    };
};

function playSound(type, frequency, duration, volumeStart) {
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
};

const playSuccessSound = () => playSound('sine', 880, 0.15, 0.2);
const playErrorSound = () => playSound('sawtooth', 180, 0.25, 0.5);

function updateAvatarPosition() {
    avatar.style.gridColumn = x;
    avatar.style.gridRow = y;
};
updateAvatarPosition();

function triggerErrorFeedback(directionClass) {
    playErrorSound();
    avatar.classList.add('error-hit', directionClass);
    setTimeout(() => {
        avatar.classList.remove('error-hit', directionClass);
    }, 300);
};

function resetSilenceTimer() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
        if (isListening) {
            statusText.innerText = "Te escucho... di una dirección.";
            statusText.style.color = "var(--text-muted)";
        };
    }, 8000);
};

async function processCommandSequence(transcript) {
    const comandosValidos = ['arriba', 'abajo', 'izquierda', 'derecha'];

    // Deshacemos el filtro agresivo. Volvemos a leer crudo lo que dicta el usuario.
    const validWords = transcript.trim().toLowerCase().split(/\s+/).filter(word => {
        return comandosValidos.some(cmd => word.includes(cmd));
    });

    if (validWords.length === 0) return;

    resetSilenceTimer();
    statusText.innerText = "Ejecutando secuencia...";
    statusText.style.color = "var(--accent-purple)";

    const emptyMsg = commandHistory.querySelector('.empty-msg');
    if (emptyMsg) emptyMsg.remove();

    // Crear el bloque visual para esta secuencia
    const sequenceBlock = document.createElement('div');
    sequenceBlock.className = 'order-sequence';

    const tagElements = [];
    for (let word of validWords) {
        const cleanCommand = comandosValidos.find(cmd => word.includes(cmd));
        const span = document.createElement('span');
        span.className = 'cmd-tag processing';
        span.innerText = cleanCommand.charAt(0).toUpperCase() + cleanCommand.slice(1);
        sequenceBlock.appendChild(span);
        tagElements.push({ command: cleanCommand, element: span });
    }

    commandHistory.appendChild(sequenceBlock);

    // --- LÍMITE DE HISTORIAL: Solo dejamos las últimas 3 órdenes ---
    while (commandHistory.querySelectorAll('.order-sequence').length > 3) {
        commandHistory.removeChild(commandHistory.querySelector('.order-sequence'));
    }

    // Auto-scroll hacia abajo
    commandHistory.scrollTop = commandHistory.scrollHeight;

    // Procesamos cada comando ciegamente. Si dice 5 veces arriba en la pared, choca 5 veces.
    for (let item of tagElements) {
        const cmd = item.command;
        const tagSpan = item.element;

        let movedInThisStep = false;
        let hitWallInThisStep = false;
        let errorDirection = '';

        if (cmd === 'arriba') {
            if (y > 1) { y--; movedInThisStep = true; } else { hitWallInThisStep = true; errorDirection = 'bump-up'; }
        } else if (cmd === 'abajo') {
            if (y < 3) { y++; movedInThisStep = true; } else { hitWallInThisStep = true; errorDirection = 'bump-down'; }
        } else if (cmd === 'izquierda') {
            if (x > 1) { x--; movedInThisStep = true; } else { hitWallInThisStep = true; errorDirection = 'bump-left'; }
        } else if (cmd === 'derecha') {
            if (x < 3) { x++; movedInThisStep = true; } else { hitWallInThisStep = true; errorDirection = 'bump-right'; }
        }

        if (movedInThisStep) {
            updateAvatarPosition();
            playSuccessSound();
            tagSpan.classList.remove('processing');
            tagSpan.classList.add('success');
        } else if (hitWallInThisStep) {
            triggerErrorFeedback(errorDirection);
            tagSpan.classList.remove('processing');
            tagSpan.classList.add('failed');
        }

        // Respetamos la pausa para que cada choque y sonido se reproduzca correctamente
        if (tagElements.length > 1) {
            await new Promise(r => setTimeout(r, 450));
        }
    }

    statusText.innerText = "Escuchando comandos...";
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (!SpeechRecognition) {
    statusText.innerText = "Tu navegador no soporta esta función. Usa Chrome.";
    btnStart.disabled = true;
} else {
    const recognition = new SpeechRecognition();
    recognition.lang = 'es-MX';

    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        isListening = true;
        btnStart.classList.add('listening');
        btnIcon.innerText = "graphic_eq";
        btnText.innerText = "Escuchando...";
        statusText.innerText = "¡Listo! Di hacia dónde moverte.";
        resetSilenceTimer();
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        processCommandSequence(transcript);
    };

    recognition.onend = () => {
        if (isListening) {
            try { recognition.start(); } catch (e) { }
        }
    };

    recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
            isListening = false;
            btnStart.classList.remove('listening');
            btnIcon.innerText = "mic";
            btnText.innerText = "Iniciar Micrófono";
            statusText.innerText = "Permiso de micrófono denegado.";
        }
    };

    btnStart.addEventListener('click', () => {
        initAudio();
        try { recognition.start(); } catch (e) { }
    });
};
