// Two-page, unfunded, generated test document with a dormant PDF JavaScript
// action. The canvas viewer must never request or execute document actions.
export function pdfFixture(){
 const stream=text=>{const body='BT /F1 24 Tf 50 760 Td ('+text+') Tj ET';return '<< /Length '+body.length+' >>\nstream\n'+body+'\nendstream';};
 const objects=['<< /Type /Catalog /Pages 2 0 R /OpenAction 8 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',stream('CellCloud - PDF preview - Page 1'),'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',stream('Page 2 - Verified original bytes'),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /S /JavaScript /JS (globalThis.CELLCLOUD_PDF_SCRIPT_EXECUTED=true;) >>'];
 let text='%PDF-1.4\n',offsets=[0];for(const [i,object] of objects.entries()){offsets.push(text.length);text+=(i+1)+' 0 obj\n'+object+'\nendobj\n';}const offset=text.length;text+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n';return new TextEncoder().encode(text);
}
