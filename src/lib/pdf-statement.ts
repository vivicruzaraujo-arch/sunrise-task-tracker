// Lê extratos em PDF no próprio navegador.
// - PDF com texto (o mais comum em internet banking): extrai o texto de cada página.
// - PDF escaneado (sem texto): transforma as páginas em imagens, que seguem pelo mesmo
//   caminho dos prints.

export type PdfStatement =
  | { kind: "text"; pages: string[]; numPages: number }
  | { kind: "images"; images: Array<{ mediaType: string; base64: string }>; pages: number; truncated: boolean };

const MAX_IMAGE_PAGES = 6;
const MIN_TEXT_CHARS = 200;

export async function readPdfStatement(file: File): Promise<PdfStatement> {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;

  const pageTexts: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    let text = "";
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5];
      // Uma linha nova quando a posição vertical muda: cada movimentação fica numa linha só.
      text += lastY === null || Math.abs(y - lastY) > 2 ? "\n" : " ";
      text += item.str;
      lastY = y;
    }
    pageTexts.push(text.replace(/\n{3,}/g, "\n\n").trim());
  }

  if (pageTexts.join("").replace(/\s/g, "").length >= MIN_TEXT_CHARS) {
    return { kind: "text", pages: pageTexts.filter((t) => t.length > 0), numPages: doc.numPages };
  }

  // PDF escaneado: desenha cada página num canvas.
  const count = Math.min(doc.numPages, MAX_IMAGE_PAGES);
  const images: Array<{ mediaType: string; base64: string }> = [];
  for (let p = 1; p <= count; p++) {
    const page = await doc.getPage(p);
    const base = page.getViewport({ scale: 1 });
    // Lado maior perto de 1800px, igual aos prints, para as letras ficarem legíveis.
    const scale = 1800 / Math.max(base.width, base.height);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não consegui preparar a página do PDF para leitura.");
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const url = canvas.toDataURL("image/jpeg", 0.85);
    images.push({ mediaType: "image/jpeg", base64: url.slice(url.indexOf(",") + 1) });
  }
  return { kind: "images", images, pages: doc.numPages, truncated: doc.numPages > MAX_IMAGE_PAGES };
}
