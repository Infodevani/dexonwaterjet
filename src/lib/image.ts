/** Resize (and optionally rotate) a photo to a JPEG data URL. */
export async function toJpeg(src: Blob, quarterTurns = 0, max = 2200): Promise<string> {
  const bmp = await createImageBitmap(src);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  const turned = quarterTurns % 2 === 1;
  canvas.width = turned ? h : w;
  canvas.height = turned ? w : h;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
