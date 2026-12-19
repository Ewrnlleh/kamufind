from functools import lru_cache

@lru_cache(maxsize=1)
def engine():
    from rapidocr import RapidOCR
    return RapidOCR(params={'EngineConfig.onnxruntime.intra_op_num_threads':2})

def pdf_text(raw):
    import pypdfium2 as pdfium
    import numpy as np
    parts=[]
    with pdfium.PdfDocument(raw) as doc:
        for page in doc:
            textpage=page.get_textpage()
            try:
                text=textpage.get_text_bounded()
            finally:textpage.close()
            if len(text.strip())<35:
                bitmap=page.render(scale=min(2.5,2200/max(page.get_size())))
                try:
                    result=engine()(np.array(bitmap.to_numpy()))
                    text=' '.join(result.txts or ()) or text
                finally:bitmap.close()
            parts.append(text)
            page.close()
    return ' '.join(parts)

