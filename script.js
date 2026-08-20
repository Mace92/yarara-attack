const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("highScore");
const resetBtn = document.getElementById("resetBtn");

const gameOverScreen = document.getElementById("gameOverScreen");
const finalScoreElement = document.getElementById("finalScore");
const inlineResetBtn = document.getElementById("inlineResetBtn");

const gridSize = 30; 
const tileCount = canvas.width / gridSize;

let snake = [];
let food = { x: 0, y: 0, type: "🐭" }; 
let obstacles = []; 
let foodEatenCount = 0; 
let obstacleTimers = []; 

let dx = gridSize; 
let dy = 0;        
let score = 0;
let highScore = localStorage.getItem("yararaHighScore") || 0; 
let gameInterval;  
let gameStarted = false; 
let currentSpeed = 140; 

let audioCtx = null;

highScoreElement.innerText = highScore;
resetGame();

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSlitherSound() {
    initAudio();
    if (!audioCtx) return;

    let bufferSize = audioCtx.sampleRate * 0.04; 
    let buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    let data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    let noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    let filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 4000; 

    let gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.04, audioCtx.currentTime); 
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start();
}

function playEatSound() {
    initAudio();
    if (!audioCtx) return;

    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.15); 

    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
}

function resetGame() {
    gameOverScreen.classList.add("hidden");

    obstacleTimers.forEach(timer => clearTimeout(timer));
    obstacleTimers = [];

    snake = [
        { x: gridSize * 5, y: gridSize * 5 },
        { x: gridSize * 4, y: gridSize * 5 },
        { x: gridSize * 3, y: gridSize * 5 }
    ];
    
    dx = gridSize; 
    dy = 0;
    score = 0;
    currentSpeed = 140; 
    foodEatenCount = 0;
    obstacles = []; 
    scoreElement.innerText = score;
    
    gameStarted = false; 
    clearInterval(gameInterval);
    
    generateFood();
    clearCanvas();
    drawFood();
    drawSnake();
}

function mainGameLoop() {
    if (checkGameOver()) {
        clearInterval(gameInterval);
        if (score > highScore) {
            highScore = score;
            localStorage.setItem("yararaHighScore", highScore);
            highScoreElement.innerText = highScore;
        }
        showGameOverScreen();
        return;
    }

    clearCanvas();
    drawObstacles(); 
    drawFood();
    moveSnake();
    drawSnake();
}

function showGameOverScreen() {
    finalScoreElement.innerText = score; 
    gameOverScreen.classList.remove("hidden"); 
}

function clearCanvas() {
    ctx.fillStyle = "#1e130c"; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawSnake() {
    snake.forEach((part, index) => {
        if (index === 0) {
            ctx.save(); 
            ctx.translate(part.x + gridSize / 2, part.y + gridSize / 2);
            let angle = Math.atan2(dy, dx);
            ctx.rotate(angle);

            ctx.strokeStyle = "#e74c3c"; 
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(gridSize / 2, 0); ctx.lineTo(gridSize / 2 + 8, 0);
            ctx.lineTo(gridSize / 2 + 12, -4); ctx.moveTo(gridSize / 2 + 8, 0); ctx.lineTo(gridSize / 2 + 12, 4);
            ctx.stroke();

            ctx.fillStyle = "#5a4632"; 
            ctx.beginPath();
            ctx.ellipse(0, 0, gridSize / 2 + 2, gridSize / 2 - 1, 0, 0, 2 * Math.PI);
            ctx.fill();
            
            ctx.strokeStyle = "#2b180a"; ctx.lineWidth = 1.5; ctx.beginPath();
            ctx.moveTo(-3, -3); ctx.lineTo(3, 3); ctx.moveTo(3, -3); ctx.lineTo(-3, 3);
            ctx.stroke();

            ctx.fillStyle = "#f1c40f";
            ctx.beginPath(); ctx.arc(gridSize / 4, - gridSize / 4, 2.5, 0, 2 * Math.PI); ctx.fill();
            ctx.beginPath(); ctx.arc(gridSize / 4, gridSize / 4, 2.5, 0, 2 * Math.PI); ctx.fill();

            ctx.strokeStyle = "#000"; ctx.lineWidth = 1; ctx.beginPath();
            ctx.moveTo(gridSize / 4, - gridSize / 4 - 1.5); ctx.lineTo(gridSize / 4, - gridSize / 4 + 1.5);
            ctx.moveTo(gridSize / 4, gridSize / 4 - 1.5); ctx.lineTo(gridSize / 4, gridSize / 4 + 1.5);
            ctx.stroke();

            ctx.restore(); 
        } else {
            ctx.fillStyle = index % 2 === 0 ? "#3d2e20" : "#80644d"; 
            ctx.fillRect(part.x, part.y, gridSize - 2, gridSize - 2); 
        }
    });
}

function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    snake.unshift(head); 

    playSlitherSound();

    if (head.x === food.x && head.y === food.y) {
        score += 10;
        foodEatenCount++;
        scoreElement.innerText = score;
        
        playEatSound(); 

        if (foodEatenCount % 4 === 0) {
            generateObstacles();
        }
        
        let newSpeed = Math.max(140 - (score * 0.4), 50);
        if (newSpeed !== currentSpeed) {
            currentSpeed = newSpeed;
            clearInterval(gameInterval);
            gameInterval = setInterval(mainGameLoop, currentSpeed);
        }
        generateFood(); 
    } else {
        snake.pop(); 
    }
}

function generateObstacles() {
    const count = Math.random() < 0.5 ? 1 : 2; 

    for (let i = 0; i < count; i++) {
        let obsX, obsY;
        let validPosition = false;
        let attempts = 0; // Evita bucles infinitos si el mapa está muy lleno

        while (!validPosition && attempts < 100) {
            attempts++;
            obsX = Math.floor(Math.random() * tileCount) * gridSize;
            obsY = Math.floor(Math.random() * tileCount) * gridSize;

            // 1. Verificar si cae encima del cuerpo actual
            const onSnake = snake.some(part => part.x === obsX && part.y === obsY);
            
            // 2. Calcular el próximo paso de la cabeza (Trayectoria inmediata)
            const nextHeadX = snake[0].x + dx;
            const nextHeadY = snake[0].y + dy;
            const inPath = (obsX === nextHeadX && obsY === nextHeadY);

            // 3. Verificar proximidad (No permitir que aparezca pegado a la cabeza)
            const distanceX = Math.abs(obsX - snake[0].x);
            const distanceY = Math.abs(obsY - snake[0].y);
            const tooClose = (distanceX <= gridSize && distanceY <= gridSize);

            // 4. Verificar comida u otras piedras
            const onFood = (food.x === obsX && food.y === obsY);
            const onObstacle = obstacles.some(obs => obs.x === obsX && obs.y === obsY);

            // La posición es válida SOLO si cumple todas las condiciones de seguridad
            if (!onSnake && !inPath && !tooClose && !onFood && !onObstacle) {
                validPosition = true;
            }
        }

        // Si encontramos una posición segura, añadimos la piedra
        if (validPosition) {
            const newObstacle = { id: Date.now() + Math.random(), x: obsX, y: obsY };
            obstacles.push(newObstacle);

            const lifetime = Math.floor(Math.random() * 4001) + 5000;

            const timer = setTimeout(() => {
                obstacles = obstacles.filter(obs => obs.id !== newObstacle.id);
            }, lifetime);

            obstacleTimers.push(timer);
        }
    }
}


function drawObstacles() {
    obstacles.forEach(obs => {
        ctx.fillStyle = "#555555"; 
        ctx.strokeStyle = "#333333";
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.moveTo(obs.x + 4, obs.y + 2);
        ctx.lineTo(obs.x + gridSize - 4, obs.y + 1);
        ctx.lineTo(obs.x + gridSize - 1, obs.y + gridSize - 5);
        ctx.lineTo(obs.x + 3, obs.y + gridSize - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = "#222222";
        ctx.beginPath();
        ctx.moveTo(obs.x + gridSize/2, obs.y + 4);
        ctx.lineTo(obs.x + gridSize/2 - 2, obs.y + gridSize - 6);
        ctx.stroke();
    });
}

function generateFood() {
    food.x = Math.floor(Math.random() * tileCount) * gridSize;
    food.y = Math.floor(Math.random() * tileCount) * gridSize;

    const preyOptions = ["🐭", "🐸", "🐦"];
    food.type = preyOptions[Math.floor(Math.random() * preyOptions.length)];

    const onSnake = snake.some(part => part.x === food.x && part.y === food.y);
    const onObstacle = obstacles.some(obs => obs.x === food.x && obs.y === food.y);

    if (onSnake || onObstacle) {
        generateFood();
    }
}

function drawFood() {
    ctx.font = "24px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(food.type, food.x + gridSize / 2, food.y + gridSize / 2);
}

function checkGameOver() {
    const head = snake[0]; 

    if (head.x < 0 || head.x >= canvas.width || head.y < 0 || head.y >= canvas.height) {
        return true;
    }

    for (let i = 1; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            return true;
        }
    }

    const hitObstacle = obstacles.some(obs => obs.x === head.x && obs.y === head.y);
    if (hitObstacle) {
        return true;
    }

    return false;
}

document.addEventListener("keydown", changeDirection);

function changeDirection(event) {
    const keyPressed = event.key;
    const goingUp = dy === -gridSize;
    const goingDown = dy === gridSize;
    const goingRight = dx === gridSize;
    const goingLeft = dx === -gridSize;

    const validKeys = ["ArrowLeft", "a", "ArrowRight", "d", "ArrowUp", "w", "ArrowDown", "s"];

    if (!gameOverScreen.classList.contains("hidden")) return;

    if (!gameStarted && validKeys.includes(keyPressed)) {
        gameStarted = true;
        gameInterval = setInterval(mainGameLoop, currentSpeed);
    }

    if ((keyPressed === "ArrowLeft" || keyPressed === "a") && !goingRight) {
        dx = -gridSize; dy = 0;
    }
    if ((keyPressed === "ArrowRight" || keyPressed === "d") && !goingLeft) {
        dx = gridSize; dy = 0;
    }
    if ((keyPressed === "ArrowUp" || keyPressed === "w") && !goingDown) {dx = 0; dy = -gridSize;}if ((keyPressed === "ArrowDown" || keyPressed === "s") && !goingUp) {dx = 0; dy = gridSize;}}resetBtn.addEventListener("click", resetGame);inlineResetBtn.addEventListener("click", resetGame);

    // 🕹️ ESCUCHADORES DE EVENTOS PARA PANTALLAS TÁCTILES
const touchButtons = [
    { id: "btnUp", key: "ArrowUp" },
    { id: "btnDown", key: "ArrowDown" },
    { id: "btnLeft", key: "ArrowLeft" },
    { id: "btnRight", key: "ArrowRight" }
];

touchButtons.forEach(btn => {
    const element = document.getElementById(btn.id);
    if (element) {
        // Ejecuta la misma función del teclado simulando el evento
        element.addEventListener("click", () => {
            changeDirection({ key: btn.key });
        });
        
        // Optimización para celulares: Evita el retraso de 300ms del click nativo
        element.addEventListener("touchstart", (e) => {
            e.preventDefault(); // Previene el zoom accidental al tocar rápido
            changeDirection({ key: btn.key });
        });
    }
});