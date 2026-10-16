import { KokoroTTS } from 'kokoro-js'

let tts: KokoroTTS | null = null
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'

async function load() {
  const gpu = 'gpu' in navigator && (await (navigator as any).gpu.requestAdapter().catch(() => null))
  try {
    if (gpu) tts = await KokoroTTS.from_pretrained(MODEL, { dtype: 'fp32', device: 'webgpu' })
  } catch {}
  tts ??= await KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm' })
  postMessage({ type: 'ready', device: gpu ? 'webgpu' : 'wasm' })
}

self.onmessage = async ({ data }) => {
  if (data.type === 'load') return load().catch((e) => postMessage({ type: 'error', error: String(e) }))
  if (data.type === 'say' && tts) {
    try {
      const out = await tts.generate(data.text, { voice: data.voice, speed: 0.92 })
      const samples = out.audio as Float32Array
      postMessage({ type: 'audio', id: data.id, samples, rate: out.sampling_rate }, { transfer: [samples.buffer] })
    } catch (e) {
      postMessage({ type: 'audio', id: data.id, error: String(e) })
    }
  }
}
