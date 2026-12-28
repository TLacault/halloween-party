<script lang="ts">
  // The club behind the phone: a mirror ball and the spots it throws, both painted once. They only turn while `live`
  // (lobby, your turn): a phone lies on the table for three hours, the battery matters.
  let { live = false }: { live?: boolean } = $props()

  const TINTS = ['#ffd166', '#ff2e7e', '#2fd6e8', '#9a5cff', '#fff6ea']
  const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

  function ball(c: HTMLCanvasElement) {
    const g = c.getContext('2d')
    if (!g) return
    const R = (c.width = c.height = 480) / 2
    const at = (lat: number, lon: number): [number, number] => [R + Math.sin(lon) * Math.sin(lat) * (R - 2), R - Math.cos(lat) * (R - 2)]
    g.fillStyle = '#160a26'
    g.beginPath()
    g.arc(R, R, R - 2, 0, 7)
    g.fill()
    const rows = 17
    for (let r = 0; r < rows; r++) {
      const a = (r / rows) * Math.PI
      const b = ((r + 0.88) / rows) * Math.PI
      const n = Math.max(3, Math.round(rows * Math.sin((a + b) / 2)))
      for (let k = 0; k < n; k++) {
        const l = (k / n - 0.5) * Math.PI
        const m = ((k + 0.9) / n - 0.5) * Math.PI
        const lit = Math.max(0, Math.sin((a + b) / 2) * Math.sin(l) * -0.35 + Math.cos((a + b) / 2) * 0.75 + 0.3)
        g.globalAlpha = Math.min(1, 0.14 + lit * 0.45 + Math.random() ** 5)
        g.fillStyle = Math.random() < 0.3 ? any(TINTS) : '#d8c8ff'
        g.beginPath()
        for (const [la, lo] of [[a, l], [a, m], [b, m], [b, l]]) g.lineTo(...at(la, lo))
        g.fill()
      }
    }
  }

  function spots(c: HTMLCanvasElement) {
    const g = c.getContext('2d')
    if (!g) return
    const R = (c.width = c.height = 900) / 2
    for (let i = 0; i < 150; i++) {
      const d = 0.16 + Math.sqrt(Math.random()) * 0.84
      const s = 3 + d * 9
      g.save()
      g.translate(R, R)
      g.rotate(Math.random() * 7)
      g.translate(d * R * 0.97, 0)
      g.globalAlpha = 0.12 + Math.random() * 0.4
      g.fillStyle = any(TINTS)
      g.beginPath()
      g.ellipse(0, 0, s * 1.5, s, 0, 0, 7)
      g.fill()
      g.restore()
    }
  }
</script>

<div class="club" class:live aria-hidden="true">
  <canvas class="spots" use:spots></canvas>
  <canvas class="ball" use:ball></canvas>
</div>

<style>
  .club {
    --d: 168px;
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    background:
      radial-gradient(60% 34% at 50% 0%, rgba(255, 209, 102, 0.22), transparent),
      radial-gradient(75% 45% at 0% 30%, rgba(154, 92, 255, 0.42), transparent),
      radial-gradient(75% 45% at 100% 62%, rgba(255, 46, 126, 0.34), transparent),
      radial-gradient(80% 40% at 20% 104%, rgba(47, 214, 232, 0.3), transparent),
      var(--ink);
  }
  .ball,
  .spots {
    position: absolute;
    left: 50%;
    top: calc(env(safe-area-inset-top, 0px) - 10px);
  }
  .ball {
    width: var(--d);
    height: var(--d);
    margin: calc(var(--d) / -2) 0 0 calc(var(--d) / -2);
    border-radius: 50%;
    filter: drop-shadow(0 0 26px rgba(255, 209, 102, 0.35));
  }
  .spots {
    width: max(190vh, 190vw);
    height: max(190vh, 190vw);
    margin: calc(max(190vh, 190vw) / -2) 0 0 calc(max(190vh, 190vw) / -2);
    animation: turn 160s linear infinite paused;
  }
  .live .spots {
    animation-play-state: running;
  }
  @keyframes turn {
    to {
      transform: rotate(1turn);
    }
  }
  /* On its side the title sits where the ball hangs. */
  @media (max-height: 480px) {
    .ball {
      display: none;
    }
  }
  @media (min-width: 820px) and (min-height: 500px) {
    .club {
      --d: 260px;
    }
  }
</style>
