(() => {
  let open = false, playing = null, version = 0;
  const key = item => 'apaz-position:' + item.source + ':' + item.kind + ':' + item.id + ':' + (item.episode || '');

  window.__apazPlayerState = value => {
    open = value;
    if (!value) window.ApazExperience?.refresh();
  };
  window.__apazPlayerProgress = (position, duration, completed) => {
    if (!playing) return;
    localStorage.setItem(key(playing), String(completed ? 0 : position));
    window.ApazExperience?.updateProgress(playing, position, duration, completed);
  };
  window.__apazNextEpisode = () => {
    if (playing?.nextEpisode) window.ApazPlayer.open(playing.nextEpisode);
  };
  window.__apazPlayerEnded = () => window.ApazComfort?.series.ended(playing);

  window.ApazPlayer = {
    async open(input) {
      const task = ++version;
      try {
        const item = await (window.ApazComfort?.series.prepare(input) || input);
        if (task !== version) return;
        playing = item;
        open = true;
        window.webkit?.messageHandlers?.apazPlayer?.postMessage({
          action: 'play',
          payload: { ...item, preferences: window.ApazComfort?.preferences() }
        });
      } catch (error) {
        open = false;
        window.ApazComfort?.playerError(error, input);
      }
    },
    close: () => window.webkit?.messageHandlers?.apazPlayer?.postMessage({ action: 'close' }),
    isOpen: () => open
  };
})();
