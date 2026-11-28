export const PDF_PREVIEW_BYTES=32*1024**2;
export const PDF_MAX_PIXELS=8*1024**2;
export function pdfOptions(data,base){return {data,standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',cMapPacked:true,useWorkerFetch:true,disableFontFace:true,useSystemFonts:true,isEvalSupported:false,useWasm:false,enableXfa:false,maxImageSize:PDF_MAX_PIXELS,canvasMaxAreaInBytes:PDF_MAX_PIXELS*4,stopAtErrors:true};}
export function pdfCanvasSize(viewport,density=1){
 if(!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<=0||viewport.height<=0)throw Error('PDF_PAGE_SIZE_INVALID');
 const ratio=Math.min(2,Math.max(1,density),Math.sqrt((PDF_MAX_PIXELS-16384)/(viewport.width*viewport.height)));
 return {width:Math.max(1,Math.floor(viewport.width*ratio)),height:Math.max(1,Math.floor(viewport.height*ratio)),ratio};
}
let library;
async function loadPdf(){
 const base=new URL('./pdfjs/',import.meta.url).href;
 library||=import(base+'pdf.min.mjs').then(pdf=>{pdf.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';return pdf;}).catch(error=>{library=null;throw error;});
 return {pdf:await library,base};
}

// Only canvas rendering: no PDF scripting, forms, attachments, link/annotation
// layers, iframe, object, remote PDF URL or third-party viewer service.
export function createPdfPreview({blob,root,language='en',isCurrent=()=>true}){
 const doc=root.ownerDocument,t=(pt,en)=>language==='pt'?pt:en;
 let disposed=false,loading,document,rendering,pageNumber=1,zoom=1,ticket=0,observer,lastWidth=0;
 const el=(tag,text,className)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;};
 const toolbar=el('div',undefined,'drive-pdf-toolbar'),pages=el('span',t('A ler PDF…','Reading PDF…'),'drive-pdf-page'),zoomLabel=el('span','100%','drive-pdf-zoom'),status=el('p','', 'drive-pdf-status'),surface=el('div',undefined,'drive-pdf-surface'),scroll=el('div',undefined,'drive-pdf-scroll');status.setAttribute('role','status');surface.tabIndex=0;scroll.tabIndex=0;surface.setAttribute('aria-label',t('Página do PDF','PDF page'));
 function control(label,action){const b=el('button',label);b.type='button';b.onclick=action;b.disabled=true;return b;}
 const previous=control('←',()=>{pageNumber--;void render();}),next=control('→',()=>{pageNumber++;void render();}),minus=control('−',()=>{zoom=Math.max(.5,zoom-.25);void render();}),plus=control('+',()=>{zoom=Math.min(3,zoom+.25);void render();});
 previous.setAttribute('aria-label',t('Página anterior','Previous page'));next.setAttribute('aria-label',t('Página seguinte','Next page'));minus.setAttribute('aria-label',t('Reduzir PDF','Zoom out PDF'));plus.setAttribute('aria-label',t('Ampliar PDF','Zoom in PDF'));
 toolbar.append(previous,pages,next,minus,zoomLabel,plus);surface.append(scroll);root.append(toolbar,status,surface);
 const current=()=>!disposed&&isCurrent();
 function buttons(busy=false){previous.disabled=busy||!document||pageNumber<=1;next.disabled=busy||!document||pageNumber>=document.numPages;minus.disabled=busy||!document||zoom<=.5;plus.disabled=busy||!document||zoom>=3;}
 function fail(error){if(!current()||error.name==='RenderingCancelledException')return;status.textContent=error.name==='PasswordException'?t('PDF protegido por palavra-passe. Descarrega o original para o abrir no teu leitor.','Password-protected PDF. Download the original to open it in your reader.'):t('Não foi possível pré-visualizar este PDF. O original continua disponível para download.','Could not preview this PDF. The original remains available to download.');buttons();}
 async function render(){
  const request=++ticket;buttons(true);const prior=rendering;prior?.cancel();
  try{
   await prior?.promise.catch(()=>{});if(!current()||request!==ticket)return;
   const page=await document.getPage(pageNumber);if(!current()||request!==ticket)return;
   const natural=page.getViewport({scale:1}),width=Math.max(160,Math.min(1000,scroll.clientWidth-12)),viewport=page.getViewport({scale:width/natural.width*zoom}),size=pdfCanvasSize(viewport,doc.defaultView.devicePixelRatio||1),canvas=el('canvas');
   canvas.width=size.width;canvas.height=size.height;canvas.style.width=Math.floor(viewport.width)+'px';canvas.style.height=Math.floor(viewport.height)+'px';canvas.setAttribute('role','img');canvas.setAttribute('aria-label',t('Página ','Page ')+pageNumber+' / '+document.numPages);
   scroll.replaceChildren(canvas);pages.textContent=t('Página ','Page ')+pageNumber+' / '+document.numPages;zoomLabel.textContent=Math.round(zoom*100)+'%';status.textContent=t('A desenhar página…','Rendering page…');
   const task=page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,transform:size.ratio===1?null:[size.ratio,0,0,size.ratio,0,0],annotationMode:0});rendering=task;await task.promise;
   if(current()&&request===ticket){status.textContent=t('PDF verificado · pré-visualização local','Verified PDF · local preview');page.cleanup();buttons();}
  }catch(error){if(request===ticket)fail(error);}
 }
 const ready=(async()=>{
  if(blob.size>PDF_PREVIEW_BYTES){status.textContent=t('Pré-visualização de PDF até 32 MiB. Descarrega o original para abrir este ficheiro.','PDF preview supports up to 32 MiB. Download the original to open this file.');return;}
  try{
   const {pdf,base}=await loadPdf();if(!current())return;
   const data=new Uint8Array(await blob.arrayBuffer());if(!current())return;
   loading=pdf.getDocument(pdfOptions(data,base));document=await loading.promise;if(!current()){await loading.destroy();return;}
   if(document.numPages>1000)throw Error('PDF_PAGE_LIMIT');
   await render();lastWidth=scroll.clientWidth;
   if(current()&&doc.defaultView.ResizeObserver){observer=new doc.defaultView.ResizeObserver(()=>{const width=scroll.clientWidth;if(width>0&&width!==lastWidth){lastWidth=width;void render();}});observer.observe(surface);}
  }catch(error){document=null;void loading?.destroy().catch(()=>{});fail(error);}
 })();
 return {ready,dispose(){disposed=true;ticket++;observer?.disconnect();rendering?.cancel();void loading?.destroy().catch(()=>{});scroll.replaceChildren();}};
}
