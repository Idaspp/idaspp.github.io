(function(){
  const USERNAME = 'Idaspp';
  const REPO_NAME = 'Favourite_Songs';
  const BAR_LEN = 12;

  const box = document.createElement('div');
  box.id = 'media-player';
  box.style.cssText = `
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    pointer-events: auto;
    font-family: var(--font-body);
  `;

  const line = document.createElement('div');
  line.id = 'DividerBar';
  line.style.cssText = `
    font-size: 24px;
    letter-spacing: 2px;
    font-family: var(--font-body);
    opacity: 0.6;
    color: hsl(var(--foreground));
  `;
  line.textContent = '─────────────';

  const buttonRow = document.createElement('div');
  buttonRow.className = 'controls-row';
  buttonRow.style.cssText = 'display: flex; justify-content: center; gap: 25px;';

  function makeBtn(id, label, title) {
    const btn = document.createElement('button');
    btn.id = id;
    btn.className = 'control-btn';
    btn.textContent = label;
    btn.title = title;
    btn.style.cssText = `
      background: none;
      border: none;
      color: hsl(var(--foreground));
      font-family: var(--font-body);
      font-size: 28px;
      padding: 0;
      cursor: pointer;
      transition: transform 100ms ease;
    `;
    btn.addEventListener('mouseenter', () => { btn.style.transform = 'scale(0.95)'; });
    btn.addEventListener('mouseleave', () => { btn.style.transform = 'scale(1)'; });
    buttonRow.appendChild(btn);
    return btn;
  }

  const rewindBtn = makeBtn('backBtn', '<<', 'Back 5s');
  const playBtn = makeBtn('playPauseBtn', '[>', 'Play / Pause');
  const skipAheadBtn = makeBtn('forwardBtn', '>>', 'Forward 5s');
  const shuffleBtn = makeBtn('nextBtn', '>>|', 'Next Random Song');

  const bar = document.createElement('div');
  bar.id = 'progressBar';
  bar.style.cssText = `
    font-size: 24px;
    letter-spacing: 2px;
    font-family: var(--font-body);
    color: hsl(var(--foreground));
  `;
  bar.textContent = '─────────────';

  const nowPlaying = document.createElement('div');
  nowPlaying.id = 'status';
  nowPlaying.style.cssText = `
    -webkit-text-stroke: 7px black;
    paint-order: stroke fill;
    font-size: 20px;
    color: hsl(var(--foreground));
    overflow-wrap: break-word;
    max-width: 400px;
    margin: 0 auto;
    font-family: var(--font-body);
  `;
  nowPlaying.textContent = 'No song loaded';

  const audio = document.createElement('audio');
  audio.id = 'audioPlayer';
  audio.style.display = 'none';

  box.append(line, buttonRow, bar, nowPlaying, audio);

  let songs = [];
  let song = '';
  let tellCd = null;
  const heard = new Set();

  function setPlaying(on) {
    playBtn.textContent = on ? 'II' : '[>';
    if (tellCd) tellCd(on);
  }

  function showTitle() {
    if (song) nowPlaying.textContent = song.replace(/_/g, ' ');
  }

  // shuffle, but don't repeat anything until every song has been heard
  function pickSong() {
    let pool = songs.filter(s => !heard.has(s));
    if (!pool.length) {
      heard.clear();
      pool = songs;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function drawBar(fraction) {
    const dot = Math.round(fraction * BAR_LEN);
    let out = '';
    for (let i = 0; i <= BAR_LEN; i++) out += i === dot ? '○' : '─';
    bar.textContent = out;
  }

  async function playSomething() {
    nowPlaying.textContent = 'Loading...';
    shuffleBtn.disabled = true;
    drawBar(0);

    try {
      const base = `https://${USERNAME}.github.io/${REPO_NAME}`;
      const res = await fetch(`${base}/songs.txt`);
      if (!res.ok) throw new Error('songs.txt not found.');

      songs = (await res.text()).split('\n')
        .map(l => l.trim())
        .filter(l => l.toLowerCase().endsWith('.mp3'));
      if (!songs.length) throw new Error('No MP3 files found.');

      song = pickSong();
      heard.add(song);

      audio.src = `${base}/${encodeURIComponent(song)}`;
      audio.load();

      // browsers sometimes block autoplay, still show the title if so
      let started = true;
      await audio.play().catch(() => { started = false; });
      showTitle();
      shuffleBtn.disabled = false;
      setPlaying(started);
    } catch (err) {
      console.error(err);
      nowPlaying.textContent = err.message;
      shuffleBtn.disabled = false;
      if (tellCd) tellCd(false);
    }
  }

  shuffleBtn.addEventListener('click', playSomething);

  playBtn.addEventListener('click', () => {
    if (!audio.src) {
      playSomething();
      return;
    }
    if (audio.paused) audio.play();
    else audio.pause();
    setPlaying(!audio.paused);
    showTitle();
  });

  rewindBtn.addEventListener('click', () => {
    if (!audio.src) return;
    audio.currentTime = Math.max(0, audio.currentTime - 5);
  });

  skipAheadBtn.addEventListener('click', () => {
    if (!audio.src) return;
    audio.currentTime = Math.min(audio.duration || 9999, audio.currentTime + 5);
  });

  audio.addEventListener('timeupdate', () => {
    if (audio.duration) drawBar(audio.currentTime / audio.duration);
  });
  audio.addEventListener('ended', playSomething);

  window.MediaPlayer = {
    getContainer: () => box,
    getAudioElement: () => audio,
    isPlaying: () => !audio.paused,
    getCurrentTime: () => audio.currentTime,
    getDuration: () => audio.duration || 0,
    onPlayStateChange: (cb) => { tellCd = cb; },
    mount: (el) => { el.appendChild(box); }
  };
})();
