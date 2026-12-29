export async function sendBrowserNotification(
  title: string,
  body: string
): Promise<{ delivered: boolean; reason: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { delivered: false, reason: 'Browser does not support native notifications.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      return { delivered: false, reason: 'Notification permission request blocked.' };
    }
  }

  if (permission !== 'granted') {
    return {
      delivered: false,
      reason: 'Notification permission denied — shown as in-app preview instead.',
    };
  }

  try {
    new Notification(title, {
      body,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="%230A0A0B"/><path d="M18 32h28M24 22v20M40 22v20" stroke="%23C8F558" stroke-width="6" stroke-linecap="round"/></svg>',
    });
    return { delivered: true, reason: 'Native notification sent!' };
  } catch {
    return { delivered: false, reason: 'Displayed as in-app preview.' };
  }
}

export function playRestCompleteChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5 crisp chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.36);
    });
  } catch {
    // Ignore audio errors on restricted autoplay contexts
  }
}
