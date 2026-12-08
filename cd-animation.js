(function(){
  if (window.matchMedia && window.matchMedia('(max-width: 768px)').matches) {
    return;
  }

  const ramp = ' .:-=+08#%@▓';
  const cols = 20;
  const rows = 20;
  const cellSize = 16;
  const stretch = 2;
  const numFrames = 12;
  const cacheKey = 'cd-animation-frames-v1';
  localStorage.removeItem(cacheKey); // TODO: remove, forces frames to regenerate every load

  const drawer = document.createElement('div');
  drawer.id = 'cd-drawer';
  drawer.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: -1000px;
    z-index: 50;
    display: flex;
    flex-direction: column;
    gap: 0;
    align-items: center;
    transition: left 0.5s ease-in-out;
  `;

  const pulseStyle = document.createElement('style');
  pulseStyle.textContent = `
    @keyframes cdToggleIdlePulse {
      0%, 100% {
        color: white;
        filter: brightness(1);
        opacity: 1;
      }
      50% {
        color: rgba(247, 247, 247, 0.9);
        filter: brightness(0.45);
        opacity: 0.9;
      }
    }

    #cd-toggle-arrow.idle-pulse {
      animation: cdToggleIdlePulse 5s ease-in-out infinite;
    }
  `;
  document.head.appendChild(pulseStyle);

  const arrow = document.createElement('button');
  arrow.id = 'cd-toggle-arrow';
  arrow.textContent = '>\n>';
  arrow.classList.add('idle-pulse');
  arrow.style.cssText = `
    -webkit-text-stroke: 7px black;
    paint-order: stroke fill;  
    position: fixed;
    bottom: calc(20px + 160px);
    left: 0px;
    z-index: 51;
    background: transparent;
    border: none;
    color: hsl(var(--foreground));
    font-family: var(--font-body);
    font-size: 2rem;
    line-height: 1;
    width: 40px;
    height: auto;
    padding: 0;
    margin: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: left 0.5s ease-in-out, transform 80ms steps(2, end), color 0.2s ease, filter 0.2s ease;
    user-select: none;
    flex-shrink: 0;
    transform: translateY(50%);
  `;

  const cdBox = document.createElement('div');
  cdBox.id = 'ascii-cd-drawer-content';
  cdBox.style.cssText = `
    flex-shrink: 0;
    pointer-events: auto;
  `;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const pre = document.createElement('pre');

  canvas.width = cols * cellSize;
  canvas.height = rows * cellSize;
  pre.id = 'ascii-cd-raster';
  pre.textContent = '';
  pre.style.cssText = `
    margin: 0;
    padding: 0;
    line-height: 1;
  `;
  cdBox.appendChild(pre);

  const playerSlot = document.createElement('div');
  playerSlot.id = 'media-player-wrapper';
  playerSlot.style.cssText = `
    width: 100%;
    margin-top: 0px;
    padding-top: 0px;
    padding-left: 10px;
    padding-right: 10px;
    box-sizing: border-box;
  `;

  drawer.appendChild(cdBox);
  drawer.appendChild(playerSlot);
  document.body.appendChild(drawer);
  document.body.appendChild(arrow);

  const img = new Image();
  let frames = [];
  let frameNum = 0;
  let isOpen = false;
  let spinTimer = null;
  let musicPlaying = false;

  function pickChar(value){
    const idx = Math.floor((1 - value) * (ramp.length - 1));
    return ramp[idx];
  }

  function renderFrame(angle){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width * 0.5, canvas.height * 0.5);
    ctx.rotate(angle);
    const scale = Math.min(canvas.width, canvas.height) * 0.65 / Math.max(img.width, img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const cellW = cellSize;
    const cellH = cellSize;
    const alphas = [];
    const chars = [];

    for(let y = 0; y < rows; y++){
      alphas[y] = [];
      chars[y] = [];
      for(let x = 0; x < cols; x++){
        let brightness = 0;
        let alphaSum = 0;
        const startX = x * cellW;
        const startY = y * cellH;
        for(let sy = 0; sy < cellH; sy++){
          for(let sx = 0; sx < cellW; sx++){
            const px = startX + sx;
            const py = startY + sy;
            const i = (py * canvas.width + px) * 4;
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            const a = pixels[i + 3] / 255;
            brightness += ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * a;
            alphaSum += a;
          }
        }
        const total = cellW * cellH;
        const alphaAvg = alphaSum / total;
        alphas[y][x] = alphaAvg;
        if(alphaAvg == 0){
          chars[y][x] = ' ';
        } else {
          chars[y][x] = pickChar(brightness / Math.max(alphaSum, 1));
        }
      }
    }

    // flood fill from the edges so we know which blank cells are outside the disc
    const outside = [];
    for(let y = 0; y < rows; y++){
      outside[y] = [];
      for(let x = 0; x < cols; x++){
        outside[y][x] = false;
      }
    }

    const stack = [];
    function markOutside(x, y){
      if(x < 0 || y < 0 || x >= cols || y >= rows) return;
      if(outside[y][x]) return;
      if(alphas[y][x] >= 0.08) return;
      outside[y][x] = true;
      stack.push([x, y]);
    }

    for(let x = 0; x < cols; x++){
      markOutside(x, 0);
      markOutside(x, rows - 1);
    }
    for(let y = 0; y < rows; y++){
      markOutside(0, y);
      markOutside(cols - 1, y);
    }

    while(stack.length){
      const [cx, cy] = stack.pop();
      markOutside(cx - 1, cy);
      markOutside(cx + 1, cy);
      markOutside(cx, cy - 1);
      markOutside(cx, cy + 1);
    }

    function touchesArt(px, py){
      for(let oy = -1; oy <= 1; oy++){
        for(let ox = -1; ox <= 1; ox++){
          if(ox === 0 && oy === 0) continue;
          const nx = px + ox;
          const ny = py + oy;
          if(nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          if(alphas[ny][nx] >= 0.08) return true;
        }
      }
      return false;
    }

    let out = '';
    for(let y = 0; y < rows; y++){
      for(let x = 0; x < cols; x++){
        const isOutside = outside[y][x];
        let ch = chars[y][x];
        if(ch === ' ' && !isOutside){
          out += `<span class="ascii-cd-cell">&nbsp;</span>`.repeat(stretch);
          continue;
        }
        if(ch === ' ' && isOutside && touchesArt(x, y)){
          ch = '#';
        }
        out += ch === ' '
          ? ' '.repeat(stretch)
          : `<span class="ascii-cd-cell">${ch}</span>`.repeat(stretch);
      }
      out += '\n';
    }
    return out;
  }

  function buildFrames(){
    frames = [];
    for(let i = 0; i < numFrames; i++){
      const angle = (i / numFrames) * Math.PI * 2;
      frames.push(renderFrame(angle));
    }
    try {
      localStorage.setItem(cacheKey, JSON.stringify(frames));
    } catch(e) {
      // storage full or disabled, frames just stay in memory
    }
  }

  function showFrame(){
    if(frames.length === 0) return;
    pre.innerHTML = frames[frameNum];
    frameNum = (frameNum + 1) % frames.length;
    fixWidth();
  }

  function startSpin(){
    if(spinTimer) return;
    if(!isOpen || !musicPlaying) return;
    showFrame();
    spinTimer = setInterval(showFrame, 200);
  }

  function stopSpin(){
    if(spinTimer) {
      clearInterval(spinTimer);
      spinTimer = null;
    }
  }

  function syncSpin(){
    if(isOpen && musicPlaying){
      startSpin();
    } else {
      stopSpin();
    }
  }

  function loadCd(){
    if(!img.complete) {
      setTimeout(loadCd, 200);
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey);
      if(cached){
        frames = JSON.parse(cached);
      }
    } catch(e) {}

    if(frames.length === 0){
      buildFrames();
    }

    if(window.MediaPlayer){
      window.MediaPlayer.onPlayStateChange((on) => {
        musicPlaying = on;
        syncSpin();
      });
      window.MediaPlayer.mount(playerSlot);
    }

    syncSpin();
  }

  arrow.addEventListener('click', () => {
    arrow.classList.remove('idle-pulse');
    arrow.style.animation = 'none';
    arrow.style.filter = 'none';
    arrow.style.color = 'hsl(var(--foreground))';

    fixWidth();
    isOpen = !isOpen;
    const drawerLeft = isOpen ? 0 : -cdW;
    drawer.style.left = drawerLeft + 'px';
    
    requestAnimationFrame(() => {
      fixWidth();
      const arrowLeft = Math.max(drawerLeft + cdW, 0);
      arrow.style.left = arrowLeft + 'px';
    });
    
    arrow.textContent = isOpen ? '«' : '»';
    
    if(isOpen) {
      loadCd();
    }
    syncSpin();
  });

  arrow.addEventListener('mousedown', () => {
    arrow.style.transform = 'translateX(20%) translateY(50%)';
  });

  arrow.addEventListener('mouseup', () => {
    arrow.style.transform = 'translateY(50%)';
  });

  arrow.addEventListener('mouseleave', () => {
    arrow.style.transform = 'translateY(50%)';
  });

  let cdW = cols * cellSize * stretch;

  function fixWidth() {
    const measured = pre.offsetWidth;
    if(measured > 0) {
      cdW = measured;
    }
    drawer.style.width = cdW + 'px';
  }

  const waitForWidth = () => {
    if(pre.offsetWidth > 0) {
      fixWidth();
      requestAnimationFrame(() => {
        fixWidth();
        requestAnimationFrame(fixWidth);
      });
    } else {
      requestAnimationFrame(waitForWidth);
    }
  };
  
  waitForWidth();
  drawer.style.left = -cdW + 'px';
  requestAnimationFrame(() => {
    arrow.style.left = '0px';
  });
  arrow.textContent = '»';
  
  img.onload = function() {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        frames = JSON.parse(cached);
      }
    } catch(e) {}

    if (frames.length === 0) {
      buildFrames();
    }

    fixWidth();
    frameNum = 0;
    showFrame();

    if (window.MediaPlayer) {
      window.MediaPlayer.onPlayStateChange((on) => {
        musicPlaying = on;
        syncSpin();
      });
      window.MediaPlayer.mount(playerSlot);
    }
    syncSpin();
  };

  img.src = './images/cd.svg';
})();
