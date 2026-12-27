"""
Convert ApazPlayer multilingual PDF catalogues into crisp WebP page images
and copy normalized PDFs into panel/private/catalogues/<lang>/ for protected
serving via /api/vip/catalogue.
"""
import json
import os
import shutil
from pathlib import Path
import pypdfium2 as pdfium

SCRIPT_DIR = Path(__file__).resolve().parent
PANEL_DIR = SCRIPT_DIR.parent
SRC_DIR = PANEL_DIR.parent / "livraison" / "catalogues"
OUT_DIR = PANEL_DIR / "private" / "catalogues"

# Map language code -> suffix pattern in source filename (case-insensitive)
LANG_FILES = {
    "fr": "Catalogue-ApazPlayer-FR.pdf",
    "en": "Catalog-ApazPlayer-EN.pdf",
    "es": "Catálogo-ApazPlayer-ES.pdf",
    "pt": "Catálogo-ApazPlayer-PT.pdf",
    "ar": "كتالوج-ApazPlayer-AR.pdf",
    "ja": "カタログ-ApazPlayer-JA.pdf",
    "zh": "目录-ApazPlayer-ZH.pdf",
    "ru": "Каталог-ApazPlayer-RU.pdf",
    "de": "Katalog-ApazPlayer-DE.pdf",
    "it": "Catalogo-ApazPlayer-IT.pdf",
    "nl": "Catalogus-ApazPlayer-NL.pdf",
    "pl": "Katalog-ApazPlayer-PL.pdf",
    "tr": "Katalog-ApazPlayer-TR.pdf",
}

TARGET_WIDTH = 1440  # Crisp retina display on desktop & mobile zoom
WEBP_QUALITY = 84


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict] = {}

    for lang, filename in LANG_FILES.items():
        src_pdf = SRC_DIR / filename
        if not src_pdf.exists():
            raise FileNotFoundError(f"Missing catalogue PDF for {lang}: {src_pdf}")

        lang_dir = OUT_DIR / lang
        if lang_dir.exists():
            shutil.rmtree(lang_dir)
        lang_dir.mkdir(parents=True, exist_ok=True)

        # Copy normalized PDF
        dst_pdf = lang_dir / f"catalogue-{lang}.pdf"
        shutil.copy2(src_pdf, dst_pdf)

        doc = pdfium.PdfDocument(str(src_pdf))
        page_count = len(doc)
        pages_meta = []
        total_webp_bytes = 0

        for idx in range(page_count):
            page = doc[idx]
            w_pt, h_pt = page.get_size()
            scale = TARGET_WIDTH / max(w_pt, 1.0)
            bitmap = page.render(scale=scale)
            pil_img = bitmap.to_pil().convert("RGB")
            w_px, h_px = pil_img.size

            out_webp = lang_dir / f"page-{idx + 1}.webp"
            pil_img.save(out_webp, format="WEBP", quality=WEBP_QUALITY, method=5)
            size_bytes = out_webp.stat().st_size
            total_webp_bytes += size_bytes
            pages_meta.append({
                "page": idx + 1,
                "width": w_px,
                "height": h_px,
                "bytes": size_bytes,
            })

        doc.close()

        manifest[lang] = {
            "lang": lang,
            "downloadName": f"ApazPlayer-VIP-Catalogue-{lang.upper()}.pdf",
            "pdfBytes": dst_pdf.stat().st_size,
            "pageCount": page_count,
            "pages": pages_meta,
        }
        print(
            f"[{lang.upper()}] {page_count} pages -> "
            f"WebP total: {total_webp_bytes / 1024:.0f} KB | "
            f"PDF: {dst_pdf.stat().st_size / 1024:.0f} KB"
        )

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Manifest written to {manifest_path}")


if __name__ == "__main__":
    main()
