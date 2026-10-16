import { TtsSession } from '@mintplex-labs/piper-tts-web'

// Piper runs on the CPU (WASM), so it doesn't fight the 3D scene for the GPU.
// The voice model is downloaded once and kept in the browser's private file storage.
let session: TtsSession | null = null
let loading: Promise<void> | null = null

const WASM = { onnxWasm: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0-dev.20250409-89f8206ba4/dist/', piperData: '/piper/piper_phonemize.data', piperWasm: '/piper/piper_phonemize.wasm' }

async function load(voiceId: string) {
  session = null
  ;(TtsSession as any)._instance = null
  session = await TtsSession.create({
    voiceId,
    wasmPaths: WASM,
    progress: (p) => postMessage({ type: 'progress', loaded: p.loaded, total: p.total }),
  })
  postMessage({ type: 'ready', voiceId })
}

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    loading = load(data.voice).catch((e) => postMessage({ type: 'error', error: String(e) }))
    return
  }
  if (data.type === 'say') {
    try {
      await loading
      if (!session) throw new Error('no voice')
      const wav = await session.predict(data.text)
      const buf = await wav.arrayBuffer()
      postMessage({ type: 'audio', id: data.id, buf }, { transfer: [buf] })
    } catch (e) {
      postMessage({ type: 'audio', id: data.id, error: String(e) })
    }
  }
}
