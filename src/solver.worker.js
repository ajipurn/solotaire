import { finishPlan } from './solve.js'

self.onmessage = event => self.postMessage(finishPlan(event.data))
