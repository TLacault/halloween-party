<script lang="ts">
  // The camera of the phone, through the browser's own file field: no permission to ask, works without https.
  import { onMount } from 'svelte'
  import Camera from '@lucide/svelte/icons/camera'
  import { tx } from '../../lib/settings.svelte'
  import { md } from '../../ui/md'
  import { buzz } from '../link.svelte'
  import type { GameProps } from './board'
  import { colourScore, hsv } from './logic'

  let { q, start, finish }: GameProps = $props()
  const SIZE = 180
  let best = $state<{ src: string; score: number } | null>(null)
  let last = $state<number | null>(null)
  let busy = $state(false)
  const send = () => (best ? finish(`${best.score}|${best.src}`, `${best.score} / 100`) : finish(0, tx('No photo', 'Pas de photo')))
  async function take(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    busy = true
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = SIZE
      const g = c.getContext('2d', { willReadFrequently: true })!
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, SIZE, SIZE)
      // The colour of the middle of the photo.
      const w = Math.round(SIZE * 0.36), px = g.getImageData((SIZE - w) / 2, (SIZE - w) / 2, w, w).data
      const sum = [0, 0, 0]
      for (let i = 0; i < px.length; i += 4) for (const k of [0, 1, 2]) sum[k] += px[i + k]
      const [r, gr, b] = sum.map((v) => v / (px.length / 4))
      last = colourScore(q.data![0], hsv(r, gr, b))
      if (!best || last > best.score) best = { score: last, src: c.toDataURL('image/jpeg', 0.75) }
      buzz([20, 30, 20])
    } catch {
      last = null // not a picture this browser can open
    } finally {
      URL.revokeObjectURL(url)
      input.value = ''
      busy = false
    }
  }
  onMount(() => {
    // Time spent in the camera counts, but a photo taken at the last second still makes it.
    const end = setInterval(() => {
      const late = performance.now() - start - q.duration
      if (late > 3500 || (late > 0 && best && !busy)) clearInterval(end), send()
    }, 200)
    return () => clearInterval(end)
  })
</script>

<p>{@html md(q.text)}</p>
<div class="frame" style="--hue:hsl({q.data![0]} 90% 52%)">
  {#if best}<img src={best.src} alt="" /><b>{best.score} / 100</b>{:else}<i></i>{/if}
</div>
{#if best && last !== null && last < best.score}<span class="how">{tx(`That one: ${last}. You keep the best.`, `Celle-là : ${last}. Tu gardes la meilleure.`)}</span>{/if}
<label class="btn" class:main={!best} class:wait={busy}><Camera size={26} /> {best ? tx('Try another', 'Une autre') : tx('Take the photo', 'Prendre la photo')}<input type="file" accept="image/*" capture="environment" onchange={take} disabled={busy} /></label>
{#if best}<button class="btn main" onclick={send}>{tx('Send this one', 'Envoyer celle-ci')}</button>{/if}

<style>
  p {
    margin: 0;
    font-size: 22px;
    line-height: 1.3;
  }
  .how {
    color: var(--bone-dim);
  }
  .frame {
    flex: 1 1 0;
    min-height: 0;
    width: 100%;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 10px;
  }
  .frame img,
  i {
    width: min(68vw, 38vh);
    aspect-ratio: 1;
    border: 10px solid var(--hue);
    border-radius: var(--r-l);
  }
  i {
    background: var(--hue);
  }
  b {
    font: 800 38px / 1 var(--label);
    color: var(--candy);
  }
  .btn {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 20px;
    font-size: 19px;
  }
  .wait {
    opacity: 0.5;
  }
  input {
    position: absolute;
    inset: 0;
    opacity: 0;
    font-size: 16px;
  }
</style>
