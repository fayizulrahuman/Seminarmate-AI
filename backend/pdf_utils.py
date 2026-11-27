"""Read slide text from a PDF safely."""
import fitz

def extract_slides(data):
    try:
        doc = fitz.open(stream=data, filetype='pdf')
        if doc.is_encrypted: raise ValueError('This PDF is locked. Please unlock it first.')
        if not doc.page_count: raise ValueError('This PDF has no pages.')
        if doc.page_count > 150: raise ValueError('Please use a PDF with 150 pages or fewer.')
        slides = [{'number':i+1,'text':page.get_text('text').strip()} for i,page in enumerate(doc)]
        doc.close()
    except ValueError: raise
    except Exception as exc: raise ValueError('We could not read this PDF. Please try another file.') from exc
    if not any(s['text'] for s in slides):
        raise ValueError('This PDF has no readable text. Scanned slides need OCR first.')
    return slides
