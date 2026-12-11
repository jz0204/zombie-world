import { Raster, type Request } from './raster'
const raster = new Raster()
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const result = raster.background(data)
  self.postMessage(result, { transfer: [result.col.buffer, result.z.buffer, result.map.buffer] })
}
