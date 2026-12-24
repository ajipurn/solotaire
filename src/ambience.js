// A small, tileable noise texture gives the green cloth a woven grain.
export function felt() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const ctx = tile.getContext('2d')
  const image = ctx.createImageData(256, 256)
  const pixels = new Uint32Array(image.data.buffer)
  for (let i = 0; i < pixels.length; i++) {
    const n = Math.random() * 80 + Math.random() * 46 + (i + (i >> 8)) % 4 * 6 + 56
    pixels[i] = 0xff000000 | n << 16 | n << 8 | n
  }
  ctx.putImageData(image, 0, 0)
  document.querySelector('.felt').style.setProperty('--weave', 'url(' + tile.toDataURL() + ')')
}

let audio
export function sound(type) {
  if (!window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  const notes = type === 'win' ? [392, 494, 587, 784] : type === 'score' ? [587, 784] : null
  if (notes) {
    notes.forEach((frequency, i) => {
      const t = audio.currentTime + i * .09
      const gain = audio.createGain()
      const tone = audio.createOscillator()
      tone.frequency.value = frequency
      tone.connect(gain).connect(audio.destination)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(.046, t + .01)
      gain.gain.exponentialRampToValueAtTime(.001, t + .36)
      tone.start(t)
      tone.stop(t + .4)
    })
    return
  }
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .11), audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() - .5) * (1 - i / data.length) ** 3
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = type === 'draw' ? 2250 : 1250
  const gain = audio.createGain()
  gain.gain.value = .32
  filter.connect(gain).connect(audio.destination)
  for (let i = 0; i < (type === 'shuffle' ? 8 : 1); i++) {
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(filter)
    source.start(audio.currentTime + i * .045)
  }
}
